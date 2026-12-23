using System.Net.Http.Json;
using System.Net.Http.Headers;
using System.Text;
using System.Text.RegularExpressions;

Console.OutputEncoding=Encoding.UTF8;
Console.WriteLine("Lumi Gateway • Cổng thử nghiệm cho một máy. Không thay đổi tường lửa. Ctrl+C để dừng.");
string? address,secret;
#if DEBUG
if(args.Contains("--test-dialog")){
 if(KeyDialog.Read("test.invalid")!=new string('a',32)+new string('b',32))throw new InvalidDataException();
 Console.WriteLine("Dialog tests passed");return;
}
if(Environment.GetEnvironmentVariable("LUMI_GATEWAY_TEST")=="1"){
 address="http://127.0.0.1:"+int.Parse(Environment.GetEnvironmentVariable("LUMI_TEST_PORT")!);
 secret=Environment.GetEnvironmentVariable("LUMI_TEST_KEY");
}else
#endif
{
 if(!args.Contains("--lan"))Console.Write("Địa chỉ HTTPS của Lumi [http://127.0.0.1:3000] > ");
 address=args.Contains("--lan")?"http://127.0.0.1:3000":Console.ReadLine()?.Trim();
 if(string.IsNullOrEmpty(address))address="http://127.0.0.1:3000";
 if(!Uri.TryCreate(address,UriKind.Absolute,out var u)||u.UserInfo!=""||u.PathAndQuery!="/"||u.Fragment!=""||
    !(u.AbsoluteUri=="http://127.0.0.1:3000/"||u.Scheme=="https"&&u.Port==443&&u.HostNameType==UriHostNameType.Dns)){
   Console.WriteLine("Địa chỉ không hợp lệ.");return;
 }
 secret=KeyDialog.Read(u.Authority);
 if(secret==null)return;
}
if(!Regex.IsMatch(secret??"","^[a-f0-9]{64}$")){Console.WriteLine("Mã máy không hợp lệ.");return;}
var site=new Uri(address);
using var http=new HttpClient(new HttpClientHandler{UseProxy=false,UseCookies=false,AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(4)};
http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",secret);
using var stop=new CancellationTokenSource();
Console.CancelKeyPress+=(_,e)=>{e.Cancel=true;stop.Cancel();};
var access=new Access(site.Scheme=="https"?site.IdnHost:"",["poki.com","www.crazygames.com"],true);
var relay=new Relay(access,port:18765);
Task? running=null;
string last="";
while(!stop.IsCancellationRequested){
 string status;
 long start=Environment.TickCount64;
 try{
  var answer=await http.GetFromJsonAsync<Grant>(new Uri(site,"/api/station/policy"),stop.Token);
  if(answer?.Station==null)throw new InvalidDataException();
  if(answer.Ticket!=null)access.Apply(new(answer.Host,answer.Ttl),start);else access.Close();
  status=answer.Station+" • "+(access.Current??"Chỉ Lumi");
  if(running==null){
   running=relay.Run(stop.Token);
   if(running.IsCompleted){Console.WriteLine("Không mở được cổng 18765. Kiểm tra xung đột trước khi tiếp tục.");return;}
   Console.WriteLine("Sẵn sàng • 127.0.0.1:18765");
  }
 }catch(Exception ex)when(ex is HttpRequestException or InvalidDataException or TaskCanceledException or System.Text.Json.JsonException){
  access.Close();
  status=ex switch{
   HttpRequestException { StatusCode:System.Net.HttpStatusCode.Forbidden }=>"Máy chủ từ chối mã (403). Kiểm tra mã máy trên đúng laptop.",
   HttpRequestException { StatusCode:System.Net.HttpStatusCode.BadGateway }=>"Không tới được laptop (502). Kiểm tra Ket-noi-Lumi.cmd và Wi-Fi.",
   HttpRequestException { StatusCode:{} code }=>$"Lỗi máy chủ HTTP {(int)code}.",
   HttpRequestException or TaskCanceledException=>"Không kết nối được. Kiểm tra Ket-noi-Lumi.cmd và địa chỉ máy chủ.",
   _=>"Phản hồi không đúng định dạng Lumi. Kiểm tra cổng 3000."
  };
  if(running==null&&ex is HttpRequestException { StatusCode:System.Net.HttpStatusCode.Forbidden }){
   Console.WriteLine(status);
   secret=KeyDialog.Read(site.Authority);
   if(secret==null)return;
   http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",secret);
   continue;
  }
 }
 if(status!=last){Console.WriteLine(DateTime.Now.ToShortTimeString()+" • "+status);last=status;}
 try{await Task.Delay(2000,stop.Token);}catch(OperationCanceledException){break;}
}
access.Close();if(running!=null)await running;
record Grant(string? Station,string? Host,string? Ticket,int Ttl);
