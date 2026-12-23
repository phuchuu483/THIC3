using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;

Console.OutputEncoding = Encoding.UTF8;
if (args.SequenceEqual(new[]{"--edge-check"})) { await PilotTests.Edge(); return; }
if (args.SequenceEqual(new[]{"--self-test"})) { await PilotTests.Run(); return; }
Console.WriteLine("Lumi Agent | Bản thử Windows · Chỉ cửa sổ Edge riêng. Ctrl+C để dừng.");
Console.Write("Địa chỉ Lumi [http://127.0.0.1:3000] > ");
var input = Console.ReadLine()?.Trim();
if (!Uri.TryCreate(string.IsNullOrEmpty(input)?"http://127.0.0.1:3000":input,UriKind.Absolute,out var site)
 || site.PathAndQuery!="/" || site.UserInfo!="" || site.Fragment!="" ||
 !(site.AbsoluteUri=="http://127.0.0.1:3000/" || site.Scheme=="https" && site.Port==443 && site.HostNameType==UriHostNameType.Dns))
{ Console.WriteLine("Chỉ chấp nhận địa chỉ HTTPS chuẩn hoặc máy thử cục bộ."); return; }
Console.Write("Tên miền game được IT cho phép, cách nhau bởi dấu phẩy (bỏ trống để chỉ dùng Lumi) > ");
var approved = (Console.ReadLine()??"").ToLowerInvariant().Split(',',StringSplitOptions.TrimEntries|StringSplitOptions.RemoveEmptyEntries).ToHashSet();
if(approved.Any(h=>!Regex.IsMatch(h,@"^([a-z0-9-]+\.)+[a-z]{2,63}$") || h.EndsWith(".local") || h.EndsWith(".localhost")))
{Console.WriteLine("Hãy nhập tên miền cụ thể, không có https:// hoặc ký tự đại diện.");return;}
Console.Write($"Nhập mã máy dành cho {site.Authority} (ẩn) > ");
var token = new StringBuilder();
while(true){
 var k=Console.ReadKey(true);
 if(k.Key==ConsoleKey.Enter)break;
 if(k.Key==ConsoleKey.Backspace){if(token.Length>0)token.Length--;continue;}
 if(Uri.IsHexDigit(k.KeyChar)&&token.Length<65)token.Append(k.KeyChar);
}
Console.WriteLine();
if(token.Length!=64){Console.WriteLine("Mã máy không hợp lệ.");return;}
using var client = new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseProxy=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(4)};
client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",token.ToString());
token.Clear();
var policy = new Access(site.Scheme=="https"?site.IdnHost:"",approved);
using var quit = new CancellationTokenSource();
Console.CancelKeyPress+=(_,e)=>{e.Cancel=true;quit.Cancel();};
var proxy = new Relay(policy);
var listening=proxy.Run(quit.Token);
Console.WriteLine($"Proxy thử nghiệm 127.0.0.1:{proxy.Port} · Chỉ Lumi");
var edge=new[]{Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.ProgramFiles}
 .Select(dir=>Path.Combine(Environment.GetFolderPath(dir),@"Microsoft\Edge\Application\msedge.exe")).FirstOrDefault(File.Exists);
if(edge==null){Console.WriteLine("Không tìm thấy Microsoft Edge.");return;}
var profile=Path.Combine(Path.GetTempPath(),"LumiPilot-"+Guid.NewGuid().ToString("N"));
var launch=new ProcessStartInfo(edge){UseShellExecute=false};
foreach(var option in new[]{"--user-data-dir="+profile,"--inprivate","--no-first-run","--disable-quic",
 "--proxy-server=http://127.0.0.1:"+proxy.Port,"--proxy-bypass-list=<-loopback>"+(site.Scheme=="http"?";127.0.0.1:3000":""),site.AbsoluteUri})launch.ArgumentList.Add(option);
string status="";
bool launched=false;
while(!quit.IsCancellationRequested){
 var start=Environment.TickCount64;
 string text;
 try{
  var rule=await client.GetFromJsonAsync<Rule>(new Uri(site,"/api/station/policy"),quit.Token)??throw new InvalidDataException();
  policy.Apply(rule,start);
  text=policy.Current==null?"Chỉ Lumi":"Lumi + "+policy.Current;
  if(rule.Host!=null&&policy.Current==null)text+=" · IT chưa duyệt tên miền hoặc vé đã hết hạn";
 }catch(Exception ex) when(ex is HttpRequestException or OperationCanceledException or System.Text.Json.JsonException or InvalidDataException){
  policy.Close();text="Chỉ Lumi · Không xác thực được. Kiểm tra mã và kết nối.";
 }
 if(status!=text){Console.WriteLine(DateTime.Now.ToLongTimeString()+" | "+text);status=text;}
 if(!launched && !quit.IsCancellationRequested){
  Process.Start(launch);launched=true;
  Console.WriteLine("Kiểm tra thử trang ngoài danh sách. Nếu vẫn mở được, dừng thử và kiểm tra chính sách Edge của trường.");
 }
 try{await Task.Delay(4000,quit.Token);}catch(OperationCanceledException){break;}
}
policy.Close();
await listening;
Console.WriteLine("Đã dừng. Hãy đóng cửa sổ Edge thử nghiệm.");

