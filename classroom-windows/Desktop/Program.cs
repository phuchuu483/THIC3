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
record Policy(string? Host,int Ttl,int Remaining,string? Ticket,string Station,string Proof);
internal static class Program {
 [STAThread]
 static void Main(string[] args){
  ApplicationConfiguration.Initialize();
  Application.Run(new Desktop());
 }
}
sealed partial class Desktop:Form {
 static readonly Color Ink=Color.FromArgb(15,42,83),Blue=Color.FromArgb(24,91,208);
 static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Lumi Classroom");
 static readonly string FileName=Path.Combine(Root,"station.dat");
 static readonly string[] Sites=["poki.com","www.crazygames.com"];
 static readonly bool LocalPilot=Environment.GetCommandLineArgs().Contains("--local-pilot");
 readonly CancellationTokenSource lifetime=new();
 readonly Access localAccess=new("",[..Sites],true);
 Task? relayTask;
 static readonly bool Managed=LocalPilot||Environment.GetCommandLineArgs().Contains("--classroom");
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
  FormClosed+=(_,_)=>{lifetime.Cancel();localAccess.Close();ticker.Stop();http.Dispose();};
  ticker.Tick+=async (_,_)=>{
   long now=Environment.TickCount64;
   if(game!=null){
    long left=expires-now;
    if(now>=lease||left<=0)StopGame();
    else{
     count.Text=(left<=30000?"Sắp hết giờ  ":left<=120000?"Còn  ":"")+TimeSpan.FromSeconds(Math.Ceiling(left/1000d)).ToString(@"mm\:ss");
     count.ForeColor=left<=120000?Color.OrangeRed:Blue;
    }
   }
   if(connected&&!polling&&now>=nextPoll)await Poll();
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
  Shown+=(_,_)=>Setup();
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
    station=r.Station;proof=r.Proof;
    school=await Browser(null);
    if(remember.Checked){
     Directory.CreateDirectory(Root);File.WriteAllBytes(FileName,ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(new Login(site.AbsoluteUri,secret)),null,DataProtectionScope.CurrentUser));
    }else File.Delete(FileName);
    key.Clear();AcceptButton=null;box.Dispose();reset.Visible=true;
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
  var rule=await http.GetFromJsonAsync<Policy>(new Uri(site,"/api/station/policy"));
  if(rule==null||string.IsNullOrEmpty(rule.Proof))throw new InvalidDataException("Máy chủ chưa hỗ trợ Lumi Agent Desktop.");
  if(LocalPilot){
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
   if(r.Ticket==null||r.Ticket!=requested||r.Host==null||!Sites.Contains(r.Host)||r.Ttl<=0||r.Remaining<=0){
    StopGame();status.Text="Lumi    /    "+station+"    •    Học tập";return;
   }
   if(current!=r.Host){
    StopGame();current=r.Host;
    if(LocalPilot)localAccess.Apply(new(r.Host,r.Ttl),start);
    lease=start+Math.Min(12000,r.Ttl);expires=start+r.Remaining;
    game=await Browser(r.Host);
    if(IsDisposed||Environment.TickCount64>=lease){StopGame();return;}
    ShowGame(true);
    game.CoreWebView2.Navigate("https://"+r.Host+"/");
   }
   if(LocalPilot)localAccess.Apply(new(r.Host,r.Ttl),start);
   expires=start+r.Remaining;lease=start+Math.Min(12000,r.Ttl);
  }catch{proof=null;StopGame();status.Text="Lumi    /    Đang kết nối lại…";}
  finally{nextPoll=Environment.TickCount64+3000;polling=false;}
 }
 void ShowGame(bool visible){
  if(game==null||school==null)return;
  game.Visible=visible;school.Visible=!visible;
  (visible?game:school).BringToFront();
  back.Visible=end.Visible=true;reset.Visible=false;back.Text=visible?"Về Lumi":"Vào game";
  status.Text="Lumi Play    /    "+station+"    •    "+current;
 }
 void StopGame(){
  if(current==null&&game==null)return;
  if(LocalPilot)localAccess.Close();
  game?.Dispose();game=null;current=null;
  if(school!=null)school.Visible=true;
  back.Visible=end.Visible=false;reset.Visible=true;count.Text="";
  status.Text="Lumi    /    "+station+"    •    Học tập";
 }
 async Task<WebView2> Browser(string? host){
  var view=new WebView2{Dock=DockStyle.Fill,Visible=false};
  page.Controls.Add(view);
  try{
   var folder=Path.Combine(Root,LocalPilot?"LocalPilot":Managed?"Classroom":"Profiles",host??"school");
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
   core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
   core.Settings.AreBrowserAcceleratorKeysEnabled=false;core.Settings.IsWebMessageEnabled=host==null;
   core.Settings.IsPasswordAutosaveEnabled=false;core.Settings.IsGeneralAutofillEnabled=false;
   core.NewWindowRequested+=(_,e)=>e.Handled=true;
   core.DownloadStarting+=(_,e)=>e.Cancel=true;
   core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
   core.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
   bool Same(Uri u)=>u.GetLeftPart(UriPartial.Authority)==site.GetLeftPart(UriPartial.Authority);
   bool Portal(Uri u)=>u.Scheme=="https"&&u.Port==443&&(host=="poki.com"?u.Host is "poki.com" or "www.poki.com":u.Host is "crazygames.com" or "www.crazygames.com");
   core.NavigationStarting+=(_,e)=>{if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out var u)||!(host==null?Same(u):Portal(u)))e.Cancel=true;};
   if(host==null){
    core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
    core.WebResourceRequested+=(_,e)=>{
     var u=new Uri(e.Request.Uri);
     if(Same(u)&&u.AbsolutePath=="/api/play"&&proof!=null)e.Request.Headers.SetHeader("X-Lumi-Pilot",proof);
    };
    core.WebMessageReceived+=(_,e)=>{
     if(!Uri.TryCreate(e.Source,UriKind.Absolute,out var u)||!Same(u))return;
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
