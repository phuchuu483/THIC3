using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LumiDesktop;
record Login(string Address,string Key);
record Instruction(string Key,string Action,string Text);
record Policy(string? Host,int Ttl,int Remaining,string? Ticket,string Station,string Proof,string? StationId=null,bool? ExitAllowed=null,string? ViewRequest=null,Instruction? Instruction=null,string? Screen=null,string? AgentRelease=null,bool RestartAgent=false);
record Enrollment(bool Approved,bool Retrying=false,bool Prepared=false);
internal static class Program {
 [STAThread]
 static void Main(string[] args){
  if(args is ["--verify-update",var directory]){
   Environment.ExitCode=AgentUpdate.VerifyFeed(directory)?0:1;
   return;
  }
  if(args is ["--student-shell","--room"]&&(!AgentUpdate.WaitForPrevious()||AgentUpdate.StartInstalled()))return;
#if DEBUG
  if(args is ["--test-handoff","--student-shell"]){
   var parent=Environment.GetEnvironmentVariable("LUMI_UPDATE_PARENT");
   if(!AgentUpdate.WaitForPid(parent))return;
   AgentUpdate.ReadContinuation();
  }
  if(args is ["--test-kiosk-transfer"]){
   Environment.ExitCode=Desktop.TestKioskTransfer().GetAwaiter().GetResult();
   return;
  }
#endif
  if(args is ["--prepare-kiosk"]){
   Environment.ExitCode=Desktop.PrepareKiosk().GetAwaiter().GetResult();
   return;
  }
  if(args.Contains("--manual")&&args.Contains("--startup")&&
    (!Environment.UserName.Equals("HocSinh",StringComparison.OrdinalIgnoreCase)||
     !Environment.UserDomainName.Equals(Environment.MachineName,StringComparison.OrdinalIgnoreCase))){
   MessageBox.Show("Hãy đăng nhập tài khoản Windows HocSinh để mở Lumi Agent. Nếu vừa cài đặt, hãy lưu công việc và khởi động lại máy.","Lumi Agent");
   return;
  }
  if(args.Contains("--login")){
   string expected=args.Contains("--room-host")?"GiaoVien":"HocSinh";
   if(!Environment.UserName.Equals(expected,StringComparison.OrdinalIgnoreCase))return;
   if(args.Contains("--startup")&&!Environment.UserDomainName.Equals(Environment.MachineName,StringComparison.OrdinalIgnoreCase))return;
  }
  using var single=new Mutex(false,@"Local\LumiStudentLAN",out var first);
  if(!first&&args.Any(a=>a.StartsWith("--room")||a=="--student-shell"))return;
  ApplicationConfiguration.Initialize();
  using var agent=new Desktop();
  bool signingOut=false;
  agent.FormClosed+=(_,e)=>signingOut=e.CloseReason==CloseReason.WindowsShutDown;
  Application.Run(agent);
  if(!signingOut&&args.Contains("--kiosk")&&args.Contains("--student-shell")){
   using var finished=new Form{Text="Lumi • Kết thúc phiên",StartPosition=FormStartPosition.CenterScreen,
    Size=new Size(520,220),FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false};
   var text=new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,
    Text="Lumi đã đóng. Hãy đăng xuất Windows để kết thúc phiên.\nEm cũng có thể nhấn Ctrl + Alt + Delete rồi chọn Đăng xuất."};
   var logout=new Button{Dock=DockStyle.Bottom,Height=48,Text="Đăng xuất Windows"};
   logout.Click+=(_,_)=>{
    if(!ExitWindowsEx(0,0))text.Text="Nhấn Ctrl + Alt + Delete rồi chọn Đăng xuất.";
   };
   finished.Controls.Add(text);finished.Controls.Add(logout);
   Application.Run(finished);
  }
 }
 [System.Runtime.InteropServices.DllImport("user32.dll")]
 static extern bool ExitWindowsEx(uint flags,uint reason);
}
sealed partial class Desktop:Form {
 static readonly Color Ink=Color.FromArgb(15,42,83),Blue=Color.FromArgb(24,91,208);
 static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Lumi Classroom");
 static readonly string FileName=Path.Combine(Root,"station.dat");
 static readonly string[] Sites=["poki.com","www.crazygames.com"];
 static readonly bool LocalPilot=Environment.GetCommandLineArgs().Contains("--local-pilot");
 static readonly bool HostOnly=Environment.GetCommandLineArgs().Contains("--room-host");
 static readonly bool StudentOnly=Environment.GetCommandLineArgs().Contains("--room-student");
 static readonly bool Room=HostOnly||StudentOnly||Environment.GetCommandLineArgs().Contains("--room");
 System.Diagnostics.Process? bridge;
 string? stationId;
 readonly CancellationTokenSource lifetime=new();
 readonly Access localAccess=new(Failover?Production.Host:"",[..Sites],true);
 Task? relayTask;
 static readonly bool Managed=Room||LocalPilot||Environment.GetCommandLineArgs().Contains("--classroom");
 const string Gateway="http://127.0.0.1:18765";
 readonly HttpClient http=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,UseProxy=Managed,Proxy=Managed?new System.Net.WebProxy(Gateway,false, [@"^http://127\.0\.0\.1:[0-9]+"]):null}){Timeout=TimeSpan.FromSeconds(5)};
 readonly Panel page=new(){Dock=DockStyle.Fill},header=new(){Dock=DockStyle.Top,Height=72,BackColor=Color.White};
 readonly Label status=TextLabel("Lumi   /   Phòng máy",13,true),count=TextLabel("",15,true);
 readonly Button back=ActionButton("Về Lumi"),end=ActionButton("Kết thúc"),reset=ActionButton("Đổi máy");
 readonly System.Windows.Forms.Timer ticker=new(){Interval=250};

 
 WebView2? school,game;
 Uri site=new("http://127.0.0.1:3000");
 long expires,lease,nextPoll;
 string? proof,current,requested,station;
 bool polling,connected;
 static Label TextLabel(string text,float size,bool bold=false)=>new(){Text=text,Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=Ink,TextAlign=ContentAlignment.MiddleLeft,AutoEllipsis=true};
 static Button ActionButton(string text)=>new(){Text=text,Font=new Font("Segoe UI",10,FontStyle.Bold),BackColor=Blue,ForeColor=Color.White,FlatStyle=FlatStyle.Flat,Size=new(118,42),Cursor=Cursors.Hand};
 public Desktop(){
  Text="Lumi Agent  •  Phòng máy"+(Managed?"  •  Qua cổng nội bộ":"");StartPosition=FormStartPosition.CenterScreen;Size=new(1240,820);MinimumSize=new(860,640);
  AutoScaleMode=AutoScaleMode.Dpi;BackColor=Color.FromArgb(233,243,255);Font=new Font("Segoe UI",11);
  Controls.Add(page);Controls.Add(header);
  header.Controls.AddRange([status,count,back,end,reset]);
  if(StudentShell)ConfigureStudentWindow();
  void Arrange(){
   int w=header.ClientSize.Width;
   status.SetBounds(20,0,w-510,72);count.SetBounds(w-480,0,210,72);
   back.SetBounds(w-260,15,116,42);end.SetBounds(w-135,15,116,42);reset.SetBounds(w-135,15,116,42);
  }
  header.Resize+=(_,_)=>Arrange();Arrange();
  back.Click+=(_,_)=>ShowGame(!game!.Visible);
  end.Click+=async (_,_)=>{
   ShowGame(false);
   if(school?.CoreWebView2 is {} core)await core.ExecuteScriptAsync("document.querySelector('[data-lumi-end]')?.click()");
  };
  reset.Click+=(_,_)=>{
   if(MessageBox.Show("Xóa mã đã lưu trên máy này và đóng ứng dụng?","Lumi",MessageBoxButtons.YesNo)==DialogResult.Yes){File.Delete(FileName);Close();}
  };
  FormClosed+=(_,_)=>{
   lifetime.Cancel();localAccess.Close();ticker.Stop();http.Dispose();
   if(bridge is {HasExited:false}){
    try{bridge.StandardInput.Close();if(restarting)bridge.WaitForExit(4000);}
    catch(InvalidOperationException){}catch(IOException){}
   }
  };
  ticker.Tick+=async (_,_)=>{
   long now=Environment.TickCount64;
   if(Failover&&!checkingLink&&now>=nextLink)_=CheckLink();
   if(examActive&&now>=examDeadline)EndExam();
   if(StudentShell)RefreshStudentWindow();
   if(connected&&departures.Count>0)_=SendDeparture(now);
   if(game!=null){
    long left=expires-now;
    if(now>=lease||left<=0)StopGame();
    else{
     count.Text=(left<=30000?"Sắp hết giờ  ":left<=120000?"Còn  ":"")+TimeSpan.FromSeconds(Math.Ceiling(left/1000d)).ToString(@"mm\:ss");
     count.ForeColor=left<=120000?Color.OrangeRed:Blue;
    }
   }
   if(connected&&!polling&&now>=nextPoll){
    await Poll();
    if((AgentUpdate.Pending!=null||restartRequested)&&CanRestart())await RestartWhenSafe();
   }
  };
  back.Visible=end.Visible=reset.Visible=false;
#if DEBUG
  if(Environment.GetCommandLineArgs().Contains("--test-poki")){Shown+=async (_,_)=>await ProbePoki();return;}
  if(Environment.GetCommandLineArgs().Contains("--test-sites")){Shown+=async (_,_)=>await Probe();return;}
  if(Environment.GetEnvironmentVariable("LUMI_LOCAL_TEST")=="1"){
   Shown+=async (_,_)=>await IntegrationCheck();
   return;
  }
#endif
  if(Room)Shown+=async (_,_)=>await StartRoom();
  else Shown+=(_,_)=>Setup();
 }
 static string? TransferTicket(){
  try{
   var dir=new DirectoryInfo(AppContext.BaseDirectory);
   var expected=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Lumi Student Kiosk");
   if(!string.Equals(dir.Parent?.FullName,expected,StringComparison.OrdinalIgnoreCase))return null;
   var file=new FileInfo(Path.Combine(dir.FullName,"handoff.dat"));
   if(!file.Exists||file.LastWriteTimeUtc<DateTime.UtcNow.AddHours(-2))return null;
   var bytes=ProtectedData.Unprotect(File.ReadAllBytes(file.FullName),null,DataProtectionScope.LocalMachine);
   return bytes.Length==32?Convert.ToHexString(bytes).ToLowerInvariant():null;
  }catch(Exception){return null;}
 }
 static string RoomKey(string file)=>Convert.ToHexString(ProtectedData.Unprotect(
  File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser)).ToLowerInvariant();
 internal static async Task<int> PrepareKiosk(){
  try{
   var ticket=TransferTicket();
   if(ticket==null)return 1;
   var file=Path.Combine(Root,"room.dat");
   if(!File.Exists(file))return 2;
   var dir=AppContext.BaseDirectory;
   var addresses=File.ReadAllLines(Path.Combine(dir,"laptop.txt")).ToList();
   var cache=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LumiStudent","last-server.txt");
   if(File.Exists(cache))addresses.Insert(0,File.ReadAllText(cache).Trim());
   using var cert=System.Security.Cryptography.X509Certificates.X509Certificate2.CreateFromPem(File.ReadAllText(Path.Combine(dir,"server.crt")));
   var hosts=addresses.Distinct().Take(4).Where(address=>System.Net.IPAddress.TryParse(address,out var ip)&&
    ip.ToString()==address&&address.StartsWith("192.168.1.",StringComparison.Ordinal));
   return await AuthorizeKiosk(hosts,3443,cert,RoomKey(file),Environment.MachineName,ticket);
  }catch(Exception){ /* Leave the current registration intact. */ }
  return 1;
 }
 static async Task<int> AuthorizeKiosk(IEnumerable<string> hosts,int port,System.Security.Cryptography.X509Certificates.X509Certificate2 cert,string key,string name,string ticket){
   // The installer may run before the LAN bridge starts. Pin the same
   // classroom certificate, never follow a redirect or use a system proxy.
   using var client=new HttpClient(new HttpClientHandler{
    AllowAutoRedirect=false,UseProxy=false,
    ServerCertificateCustomValidationCallback=(_,peer,_,_)=>peer!=null&&
     peer.RawData.AsSpan().SequenceEqual(cert.RawData)&&DateTime.Now>=cert.NotBefore&&DateTime.Now<=cert.NotAfter
   }){Timeout=TimeSpan.FromSeconds(3)};
   client.DefaultRequestHeaders.Host="127.0.0.1:3000";
   client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",key);
   foreach(var address in hosts){
    try{
     using var res=await client.PostAsJsonAsync($"https://{address}:{port}/api/station/enroll",
      new {name,prepareKiosk=true,kioskTransfer=ticket});
     if(res.IsSuccessStatusCode&&(await res.Content.ReadFromJsonAsync<Enrollment>())?.Prepared==true)return 0;
    }catch(Exception e)when(e is HttpRequestException or TaskCanceledException){}
   }
  return 1;
 }
 async Task StartRoom(){
  var label=TextLabel("Đang tìm máy chủ Lumi trong mạng LAN…\nỨng dụng sẽ tự thử lại khi có mạng.",16,true);
  label.Dock=DockStyle.Fill;label.TextAlign=ContentAlignment.MiddleCenter;page.Controls.Add(label);
  var token=lifetime.Token;
  try{
   if(!StudentOnly){
   var dir=AppContext.BaseDirectory;
   var launch=new System.Diagnostics.ProcessStartInfo(Path.Combine(dir,"node.exe"),HostOnly?"room.mjs --relay":Failover?"room.mjs --failover":"room.mjs"){
    WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true
   };
   launch.StandardOutputEncoding=System.Text.Encoding.UTF8;
   launch.Environment.Remove("NODE_OPTIONS");launch.Environment.Remove("NODE_PATH");
   bridge=System.Diagnostics.Process.Start(launch)!;
   bridge.EnableRaisingEvents=true;
   bridge.Exited+=(_,_)=>{if(!token.IsCancellationRequested&&IsHandleCreated)BeginInvoke((Action)(()=>{
    connected=false;ticker.Stop();StopGame();school?.Dispose();school=null;
    MessageBox.Show("Mất cầu nối LAN. Kiểm tra mạng và cổng 3000 rồi mở lại Lumi Học sinh.","Lumi");Close();
   }));};
   while(await bridge.StandardOutput.ReadLineAsync(token) is string line){
    if(line=="READY")break;
    if(line.StartsWith("STATUS "))label.Text=line[7..]+"\nLumi đang tự thử lại…";
   }
   if(bridge.HasExited)return;
   if(HostOnly){
    Text="Lumi Gateway · Giáo viên";
    status.Text="Lumi Gateway · "+Environment.MachineName;
    relayTask=new Relay(localAccess,port:18765).Run(token);
    if(relayTask.IsCompleted)throw new InvalidOperationException("Gateway");
    label.Text="Đã kết nối máy chủ. Giữ cửa sổ này mở và chuyển sang tài khoản học sinh.";
    while(await bridge.StandardOutput.ReadLineAsync(token) is string line){
     if(!line.StartsWith("RULE "))continue;
     var grant=JsonSerializer.Deserialize<Rule>(line[5..]);
     if(grant!=null&&grant.Host!=null&&Sites.Contains(grant.Host))localAccess.Apply(grant,Environment.TickCount64);
     else localAccess.Close();
    }
    localAccess.Close();return;
   }
   }
   if(!StudentOnly)_=bridge!.StandardOutput.BaseStream.CopyToAsync(Stream.Null,token);
   Directory.CreateDirectory(Root);
   var file=Path.Combine(Root,"room.dat");
   if(!File.Exists(file)){
    using var output=new FileStream(file,FileMode.CreateNew,FileAccess.Write);
    output.Write(ProtectedData.Protect(RandomNumberGenerator.GetBytes(32),null,DataProtectionScope.CurrentUser));
   }
   var key=RoomKey(file);
   var kioskTransfer=Environment.GetCommandLineArgs().Any(a=>a is "--kiosk" or "--startup")?TransferTicket():null;
   var code=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes("pair:"+key)))[..8];
   http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",key);
   if(Failover){
    relayTask=new Relay(localAccess,port:18765).Run(token);
    if(relayTask.IsCompleted)throw new IOException("Gateway");
   }
   while(!token.IsCancellationRequested){
    try{
     using var res=await http.PostAsJsonAsync(new Uri(site,"/api/station/enroll"),new {name=Environment.MachineName,kioskTransfer,autoJoin=StudentShell&&kioskTransfer==null},token);
     var result=res.IsSuccessStatusCode?await res.Content.ReadFromJsonAsync<Enrollment>(token):null;
     if(result?.Approved==true)break;
     if(Failover&&(int)res.StatusCode>=500&&await StartOnline(label))return;
     label.Text=result?.Retrying==true?"Đang chờ phiên cũ kết thúc. Lumi sẽ tự ghép lại máy…":
      res.IsSuccessStatusCode?$"{Environment.MachineName}   ·   {code}\nThông tin máy trùng hoặc chưa khớp. Giáo viên kiểm tra Phòng máy → Chờ duyệt.":$"Chưa thể đăng ký máy (HTTP {(int)res.StatusCode}). Kiểm tra danh sách IP phòng máy.";
    }catch(Exception e)when(e is HttpRequestException or TaskCanceledException){
     if(Failover&&await StartOnline(label))return;
     label.Text="Đang kết nối lại máy chủ Lumi…";
    }
    await Task.Delay(5000+Random.Shared.Next(1500),token);
   }
   token.ThrowIfCancellationRequested();
   var r=await Fetch();stationId=r.StationId;station=r.Station;proof=r.Proof;
   school=await Browser(null);label.Dispose();school.Visible=true;
   school.CoreWebView2.Navigate(site.AbsoluteUri);connected=true;ticker.Start();
   if(StudentShell&&Environment.GetCommandLineArgs() is [_, "--student-shell","--room"])
    _=Task.Run(()=>AgentUpdate.Watch(token),token);
   status.Text="Lumi    /    "+station+"    •    Học tập";
  }catch(Exception e){if(!IsDisposed)label.Text="Không mở được Lumi. Kiểm tra gói cài, máy chủ và WebView2.\n"+e.GetType().Name;}
 }
 void Setup(){
  var box=new Panel{Size=new(590,476),BackColor=Color.White};
  page.Controls.Add(box);
  void CenterBox(){box.Location=new((page.Width-box.Width)/2,(page.Height-box.Height)/2);}
  page.Resize+=(_,_)=>CenterBox();CenterBox();
  void Add(Control c,int y,int height=34){c.SetBounds(36,y,518,height);box.Controls.Add(c);}
  Add(TextLabel(LocalPilot?"Lumi · Thử trên máy này":Managed?"Lumi · Qua cổng phòng máy":"Kết nối với Lumi",21,true),22,48);
  Add(TextLabel("Đăng ký máy học sinh bằng mã do giáo viên cung cấp.",10),74);
  Add(TextLabel("Địa chỉ máy chủ",10,true),119);
  var address=new TextBox{ReadOnly=LocalPilot,Text=site.GetLeftPart(UriPartial.Authority)};Add(address,155);
  Add(TextLabel("Mã máy  ·  Admin → Lumi Play → Phòng máy",10,true),192);
  var key=new TextBox{UseSystemPasswordChar=true,MaxLength=256};Add(key,233);
  var remember=new CheckBox{Text="Ghi nhớ trên tài khoản Windows này",Checked=true};Add(remember,275);
  var go=ActionButton("Kết nối và mở Lumi");Add(go,326,48);AcceptButton=go;
  var error=TextLabel("",10);error.ForeColor=Color.Firebrick;Add(error,380,80);
  async Task Connect(string url,string secret){
   go.Enabled=false;error.Text="Đang kiểm tra mã máy…";
   try{
    url=url.Trim();
    if(url.TrimEnd('/')=="127.0.0.1:3000")url="http://127.0.0.1:3000";
    if(LocalPilot&&url!="http://127.0.0.1:3000"&&url!="http://127.0.0.1:3000/")throw new InvalidDataException("Chế độ này chỉ dùng server trên máy này.");
    if(!Uri.TryCreate(url,UriKind.Absolute,out var uri)||uri.PathAndQuery!="/"||uri.UserInfo!=""||uri.Fragment!=""||
      !(uri.AbsoluteUri=="http://127.0.0.1:3000/"||uri.Scheme=="https"&&uri.Port==443&&uri.HostNameType==UriHostNameType.Dns))throw new InvalidDataException("Dùng địa chỉ HTTPS của trường hoặc http://127.0.0.1:3000.");
    secret=Regex.Replace(secret,@"\s","").ToLowerInvariant();
    if(!Regex.IsMatch(secret,"^[a-f0-9]{64}$"))throw new InvalidDataException($"Mã máy cần 64 ký tự 0–9, a–f. Đã nhập {secret.Length} ký tự. Hãy sao chép toàn bộ mã.");
    site=uri;http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",secret);
    var r=await Fetch();
    station=r.Station;proof=r.Proof;stationId=r.StationId;
    school=await Browser(null);
    if(remember.Checked){
     Directory.CreateDirectory(Root);File.WriteAllBytes(FileName,ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(new Login(site.AbsoluteUri,secret)),null,DataProtectionScope.CurrentUser));
    }else File.Delete(FileName);
    key.Clear();AcceptButton=null;box.Dispose();reset.Visible=!StudentShell;
    status.Text="Lumi    /    "+station+"    •    Học tập";
    school.Visible=true;school.CoreWebView2.Navigate(site.AbsoluteUri);
    connected=true;ticker.Start();
   }catch(Exception e){
    school?.Dispose();school=null;
    error.Text=e switch{
     InvalidDataException=>e.Message,
     WebView2RuntimeNotFoundException=>"Cần cài Microsoft Edge WebView2 Runtime.",
     HttpRequestException {StatusCode:System.Net.HttpStatusCode.Forbidden}=>"Server từ chối mã (403). Dùng mã cấp tại Admin → Lumi Play → Phòng máy trên chính server này.",
     HttpRequestException {StatusCode:{} code}=>$"API phòng máy trả HTTP {(int)code}. Kiểm tra phiên bản server Lumi.",
     HttpRequestException or TaskCanceledException=>site.IsLoopback?"Không kết nối được cổng 3000. Mở server Lumi trên máy này rồi thử lại.":"Kiểm tra địa chỉ HTTPS, mạng và Gateway.",
     JsonException=>"Cổng này không trả dữ liệu phòng máy Lumi.",
     UnauthorizedAccessException=>"Không ghi được hồ sơ Windows. Kiểm tra quyền thư mục Lumi Classroom.",
     _=>$"Lỗi khởi tạo ứng dụng ({e.GetType().Name}, 0x{e.HResult:X8})."
    };
    go.Enabled=true;
   }
  }
  go.Click+=async (_,_)=>await Connect(address.Text,key.Text.Trim());
  if(File.Exists(FileName)){
   try{
    var saved=JsonSerializer.Deserialize<Login>(ProtectedData.Unprotect(File.ReadAllBytes(FileName),null,DataProtectionScope.CurrentUser))!;
    if(LocalPilot&&saved.Address!="http://127.0.0.1:3000/")return;
    address.Text=saved.Address;_ = Connect(saved.Address,saved.Key);
   }catch{error.Text="Không đọc được mã đã lưu. Hãy nhập lại.";}
  }
 }
 async Task<Policy> Fetch(){
  using var req=new HttpRequestMessage(HttpMethod.Get,new Uri(site,"/api/station/policy"));
  if(StudentShell&&Room){
   AgentUpdate.Report(req);
   req.Headers.Add("X-Lumi-Restart-State",RestartBlock()??restartState);
  }
  using var response=await http.SendAsync(req,lifetime.Token);
  response.EnsureSuccessStatusCode();
  var rule=await response.Content.ReadFromJsonAsync<Policy>(lifetime.Token);
  if(rule==null||string.IsNullOrEmpty(rule.Proof))throw new InvalidDataException("Máy chủ chưa hỗ trợ Lumi Agent Desktop.");
  lastLan=Environment.TickCount64;
  stationId=rule.StationId;station=rule.Station;
  if(StudentShell&&!IsDisposed){
   if(!rule.ExitAllowed.HasValue)throw new InvalidDataException("Cần cập nhật máy chủ Lumi để quản lý quyền thoát Agent.");
   exitAllowed=rule.ExitAllowed.Value;
   SetViewRequest(presentationDeadline==0?rule.ViewRequest:null);
   ApplyInstruction(rule.Instruction);
   SetScreen(rule.Screen);
   if(Room){
    AgentUpdate.Notify(rule.AgentRelease);
    restartRequested=rule.RestartAgent;
    if(!restartRequested&&AgentUpdate.Pending==null)restartState="idle";
   }
   RefreshStudentWindow();
  }
  if(LocalPilot||Room&&!StudentOnly){
   relayTask??=new Relay(localAccess,port:18765).Run(lifetime.Token);
   if(relayTask.IsCompleted){
    relayTask=null;
    throw new InvalidDataException("Mã hợp lệ. Cổng 18765 đang bận. Đóng Gateway hoặc bản thử khác rồi kết nối lại.");
   }
  }
  return rule;
 }
 async Task Poll(){
  polling=true;
  var start=Environment.TickCount64;
  try{
   var r=await Fetch();if(IsDisposed)return;
   proof=r.Proof;
   if(examActive||r.Ticket==null||r.Ticket!=requested||r.Host==null||!Sites.Contains(r.Host)||r.Ttl<=0||r.Remaining<=0){
    StopGame();status.Text="Lumi    /    "+station+"    •    Học tập";return;
   }
   if(current!=r.Host){
    StopGame();current=r.Host;
    if(LocalPilot||Room)localAccess.Apply(new(r.Host,r.Ttl),start);
    lease=start+Math.Min(12000,r.Ttl);expires=start+r.Remaining;
    game=await Browser(r.Host);
    if(IsDisposed||examActive||current!=r.Host||Environment.TickCount64>=lease){StopGame();return;}
    ShowGame(true);
    game.CoreWebView2.Navigate("https://"+r.Host+"/");
   }
   if(LocalPilot||Room)localAccess.Apply(new(r.Host,r.Ttl),start);
   expires=start+r.Remaining;lease=start+Math.Min(12000,r.Ttl);
  }catch(HttpRequestException error)when(error.StatusCode is System.Net.HttpStatusCode.Forbidden or System.Net.HttpStatusCode.Unauthorized){
   lastLan=Environment.TickCount64;proof=null;StopGame();status.Text="Lumi    /    Kiểm tra đăng ký máy";
  }catch{proof=null;StopGame();status.Text="Lumi    /    Đang kết nối lại…";}
  finally{nextPoll=Environment.TickCount64+(requested!=null&&game==null&&requested!=lastRequest?0:StudentShell?2200+Random.Shared.Next(500):game!=null?3000:7000+Random.Shared.Next(1000));lastRequest=requested;polling=false;}
 }
 string? lastRequest;
 void ShowGame(bool visible){
  if(game==null||school==null)return;
  if(visible&&presentationDeadline!=0){resumeGame=true;visible=false;}
  game.Visible=visible;school.Visible=!visible;
  (visible?game:school).BringToFront();
  back.Visible=end.Visible=true;reset.Visible=false;back.Text=visible?"Về Lumi":"Vào game";
  status.Text="Lumi Play    /    "+station+"    •    "+current;
 }
 void StopGame(){
  if(current==null&&game==null)return;
  if(LocalPilot||Room)localAccess.Close();
  game?.Dispose();game=null;current=null;
  if(school!=null)school.Visible=true;
  back.Visible=end.Visible=false;reset.Visible=!Room&&!StudentShell;count.Text="";
  status.Text="Lumi    /    "+station+"    •    Học tập";
 }
 async Task<WebView2> Browser(string? host){
  var view=new WebView2{Dock=DockStyle.Fill,Visible=false};
  page.Controls.Add(view);
  try{
   var folder=Path.Combine(Root,Room?"Room":LocalPilot?"LocalPilot":Managed?"Classroom":"Profiles",host??"school");
   var options=Managed?new CoreWebView2EnvironmentOptions("--proxy-server="+Gateway+" --disable-quic"):null;
#if DEBUG
   if(probePort>0){
    folder=Path.Combine(AppContext.BaseDirectory,"poki-test-profile");
    options=new CoreWebView2EnvironmentOptions("--proxy-server=http://127.0.0.1:"+probePort+" --disable-quic");
   }
#endif
   var env=await CoreWebView2Environment.CreateAsync(null,folder,options);
   var settings=env.CreateCoreWebView2ControllerOptions();
   settings.IsInPrivateModeEnabled=true;
   await view.EnsureCoreWebView2Async(env,settings);
   var core=view.CoreWebView2;
   if(host==null&&StudentShell)await core.AddScriptToExecuteOnDocumentCreatedAsync("if(window===top)window.lumiDrafts=true");
   core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
   core.Settings.AreBrowserAcceleratorKeysEnabled=false;core.Settings.IsWebMessageEnabled=host==null;
   if(StudentShell){
    core.Settings.IsSwipeNavigationEnabled=false;
    view.KeyDown+=(_,e)=>{if(BlocksShortcut(e.KeyData))e.SuppressKeyPress=true;};
   }
   core.Settings.IsPasswordAutosaveEnabled=false;core.Settings.IsGeneralAutofillEnabled=false;
   core.NewWindowRequested+=(_,e)=>e.Handled=true;
   core.DownloadStarting+=(_,e)=>e.Cancel=true;
   core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
   core.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
   bool Same(Uri u)=>u.GetLeftPart(UriPartial.Authority)==site.GetLeftPart(UriPartial.Authority);
   bool Portal(Uri u)=>u.Scheme=="https"&&u.Port==443&&(host=="poki.com"?u.Host is "poki.com" or "www.poki.com":u.Host is "crazygames.com" or "www.crazygames.com");
   core.NavigationStarting+=(_,e)=>{if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out var u)||!(host==null?(Failover?Selected(u):Same(u)):Portal(u)))e.Cancel=true;};
   if(host==null){
    core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
    core.WebResourceRequested+=(_,e)=>{
     var u=new Uri(e.Request.Uri);
     if(DraftSite!=null&&Selected(u)&&u.AbsolutePath=="/api/agent-pass")e.Request.Headers.SetHeader("X-Lumi-Device",device);
     if(Failover&&Selected(u)&&u.AbsolutePath is "/api/logout" or "/api/login"){grant=null;ResetDraftSession();}
     if(!Same(u)||proof==null)return;
     if(StudentShell&&stationId!=null&&
        ((u.AbsolutePath==PreparePath&&preparing!=null&&e.Request.Method=="POST")||
         (u.AbsolutePath=="/api/session"&&continuation!=null&&e.Request.Method=="GET"))){
      e.Request.Headers.SetHeader("X-Lumi-Handoff",u.AbsolutePath==PreparePath?preparing!:continuation!);
      e.Request.Headers.SetHeader("X-Lumi-Instance",http.DefaultRequestHeaders.GetValues("X-Lumi-Instance").Single());
      e.Request.Headers.SetHeader("X-Lumi-Pilot",proof);
      e.Request.Headers.SetHeader("X-Lumi-Station",stationId);
      if(u.AbsolutePath=="/api/session")continuation=null;
     }
     if(u.AbsolutePath=="/api/play"){
      e.Request.Headers.SetHeader("X-Lumi-Pilot",proof);
      if(stationId!=null)e.Request.Headers.SetHeader("X-Lumi-Station",stationId);
     }
    };
    core.WebMessageReceived+=(_,e)=>{
     if(!Uri.TryCreate(e.Source,UriKind.Absolute,out var u))return;
     if(view==school&&StudentShell&&Selected(u)&&e.WebMessageAsJson.StartsWith("{")){
      _=DraftMessage(core,e.WebMessageAsJson);
      return;
     }
     if(DraftSite!=null&&view==school&&Selected(u))AcceptGrant(e.WebMessageAsJson);
     if(!Same(u))return;
     if(view!=school||HostOnly)return;
     if(StudentShell&&e.WebMessageAsJson is "\"presentation:on\"" or "\"presentation:off\""){
      SetPresentation(e.WebMessageAsJson=="\"presentation:on\"");
      return;
     }
     var exam=Regex.Match(e.WebMessageAsJson,"^\"exam:([0-9]{1,8})\"$");
     if(exam.Success){
      UpdateExam(int.Parse(exam.Groups[1].Value));
      return;
     }
     if(examActive)return;
     var m=Regex.Match(e.WebMessageAsJson,"^\"play:([a-f0-9-]{36}):[a-f0-9-]{36}\"$");
     if(m.Success){requested=m.Groups[1].Value;nextPoll=0;}
    };
   }else{
    core.NavigationCompleted+=(_,e)=>{if(!e.IsSuccess&&e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)status.Text="Không tải được "+host+" · "+e.WebErrorStatus;};
   }
   return view;
  }catch{view.Dispose();throw;}
 }
#if DEBUG
 async Task Probe(){
  var report=new List<string>();
  try{
   foreach(var h in Sites){
    using var browser=await Browser(h);browser.Visible=true;
    var core=browser.CoreWebView2;
    var done=new TaskCompletionSource<bool>();
    core.NavigationCompleted+=(_,e)=>done.TrySetResult(e.IsSuccess);
    core.Navigate("https://"+h+"/");
    var ok=await done.Task.WaitAsync(TimeSpan.FromSeconds(35));
    await Task.Delay(4000);
    var info=await core.ExecuteScriptAsync("({title:document.title,links:document.links.length,images:[...document.images].filter(i=>i.naturalWidth>0).length,chars:document.body.innerText.length})");
    report.Add(h+" "+ok+" "+info);
    var blocked=new TaskCompletionSource<bool>();
    core.NavigationStarting+=(_,e)=>{if(e.Uri.Contains("lumi-probe.invalid"))blocked.TrySetResult(e.Cancel);};
    core.Navigate("https://lumi-probe.invalid/");
    report.Add("Blocked "+await blocked.Task.WaitAsync(TimeSpan.FromSeconds(3)));
   }
  }catch(Exception e){report.Add(e.ToString());}
  File.WriteAllLines(Path.Combine(AppContext.BaseDirectory,"probe.txt"),report);Close();
 }
#endif
}
