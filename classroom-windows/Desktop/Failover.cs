using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LumiDesktop;
sealed partial class Desktop {
 static bool Failover=>StudentShell&&Room&&!StudentOnly&&!HostOnly;
 static readonly Uri Production=new("https://learning-6os.pages.dev/");
 // No station authorization, LAN certificates or authentication cookies on this transport.
 static readonly HttpClient health=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(4)};
 readonly string device=Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
 bool online,checkingLink,enrollPending;
 long lastLan=Environment.TickCount64,nextLink,nextGrant,grantUntil,firstSync,nextHealth;
 bool cloudHealthy;
 string? grant;
 int grantOwner;
 bool Selected(Uri url)=>url.UserInfo.Length==0&&url.GetLeftPart(UriPartial.Authority)==(online?Production:site).GetLeftPart(UriPartial.Authority);
 async Task<bool> Internet(){
  try{
   using var result=await health.GetAsync(new Uri(Production,"/api/session"),lifetime.Token);
   if(!result.IsSuccessStatusCode)return false;
   var json=await result.Content.ReadFromJsonAsync<JsonElement>(lifetime.Token);
   return json.TryGetProperty("user",out var user)&&user.ValueKind==JsonValueKind.Null;
  }catch{return false;}
 }
 async Task<bool> StartOnline(Label label){
  if(!await Internet()||IsDisposed)return false;
  online=true;enrollPending=true;lastLan=0;
  school=await Browser(null);label.Dispose();school.Visible=true;
  school.CoreWebView2.Navigate(Production.AbsoluteUri);
  ticker.Start();
  return true;
 }
 void AcceptGrant(string json){
  var m=Regex.Match(json,"^\\\"switch:([0-9]+):([a-f0-9]{64})\\\"$");
  if(!m.Success||!int.TryParse(m.Groups[1].Value,out grantOwner))return;
  grant=m.Groups[2].Value;grantUntil=Environment.TickCount64+105000;
 }
 async Task<bool> Ready(){
  using var req=new HttpRequestMessage(HttpMethod.Get,new Uri(site,"/api/agent-ready"));
  req.Headers.Add("X-Lumi-Device",device);
  using var result=await http.SendAsync(req,lifetime.Token);
  if(!result.IsSuccessStatusCode)return false;
  var json=await result.Content.ReadFromJsonAsync<JsonElement>(lifetime.Token);
  long sync=json.GetProperty("checked").GetInt64();
  if(sync<=0||firstSync==0){firstSync=sync;return false;}
  return sync>firstSync;
 }
 async Task CheckLink(){
  checkingLink=true;
  var now=Environment.TickCount64;
  nextLink=now+2000;
  try{
   if(school?.CoreWebView2 is not {} core||IsDisposed||restarting||checkingRestart)return;
   if(enrollPending){
    nextLink=now+10000;
    try{
     using var response=await http.PostAsJsonAsync(new Uri(site,"/api/station/enroll"),new {name=Environment.MachineName,autoJoin=true},lifetime.Token);
     if(response.IsSuccessStatusCode&&(await response.Content.ReadFromJsonAsync<Enrollment>(lifetime.Token))?.Approved==true){
      var policy=await Fetch();proof=policy.Proof;enrollPending=false;connected=true;
      _=Task.Run(()=>AgentUpdate.Watch(lifetime.Token),lifetime.Token);
     }
    }catch(HttpRequestException){}catch(TaskCanceledException){}
   }
   bool lan=!enrollPending&&proof!=null&&now-lastLan<10000;
   if(!lan)firstSync=0;
   bool moving=online?lan:!lan&&now-lastLan>=12000;
   if((online||moving)&&now>=nextHealth){
    cloudHealthy=await Internet();nextHealth=now+10000;
   }
   bool cloud=(online||moving)&&cloudHealthy;
   string state=online?(cloud?(lan?"Đang đồng bộ":"Học trực tuyến"):"Mất kết nối"):
    lan?"Đã kết nối phòng máy":moving&&!cloud?"Mất kết nối":"Đang kết nối lại";
   if(!Uri.TryCreate(core.Source,UriKind.Absolute,out var source)||!Selected(source))return;
   string info=await core.ExecuteScriptAsync("window.lumiLink?.("+JsonSerializer.Serialize(state)+")");
   if(info=="null")return;
   var data=JsonSerializer.Deserialize<JsonElement>(info);
   int owner=data.GetProperty("owner").GetInt32();
   bool safe=data.GetProperty("safe").GetBoolean();
   if(draftOwner!=0&&draftOwner!=owner)ResetDraftSession();
   if(!online&&moving&&cloud&&!examActive&&!safe&&owner>0&&proof==null)
    await core.ExecuteScriptAsync("void window.lumiOutage?.()");
   if(owner!=grantOwner||now>=grantUntil)grant=null;
   if(owner==0)nextGrant=0;
   if(owner>0&&(online?cloud:lan)&&now>=nextGrant){
    nextGrant=now+(grant==null?5000:40000);
    await core.ExecuteScriptAsync("void window.lumiPrepare?.()");
   }
   if(!moving||!safe||!cloud||examActive||presentationDeadline!=0||game!=null||coverUntil!=0||viewKey!=null){firstSync=0;return;}
   if(online&&(!await Ready()||proof==null))return;
   if(!online&&owner>0&&owner==draftOwner&&draftCookie!=null&&proof==null){
    if(await core.ExecuteScriptAsync("window.lumiCanMove?.("+owner+")===true")!="true"||examActive||draftCookie==null)return;
    var jar=core.CookieManager;
    var cookie=jar.CreateCookie("study_session",draftCookie,Production.Host,"/");
    cookie.IsSecure=true;cookie.IsHttpOnly=true;cookie.SameSite=Microsoft.Web.WebView2.Core.CoreWebView2CookieSameSiteKind.Lax;
    jar.AddOrUpdateCookie(cookie);
    online=true;grant=null;nextGrant=0;ResetDraftSession();core.Navigate(Production.AbsoluteUri);return;
   }
   if(owner>0&&grant==null&&online)return;
   if(!online&&proof!=null)return;
   // Recheck after asynchronous network probes. A student may have started a test.
   if(await core.ExecuteScriptAsync("window.lumiCanMove?.("+owner+")===true")!="true"||examActive||IsDisposed)return;
   var target=online?site:Production;
   var headers="X-Lumi-Device: "+device+"\r\nX-Lumi-Transfer: "+(owner>0?grant??"guest":"guest")+"\r\n";
   var request=core.Environment.CreateWebResourceRequest(new Uri(target,"/api/agent-enter").AbsoluteUri,"GET",null,headers);
   online=!online;grant=null;nextGrant=0;firstSync=0;nextLink=Environment.TickCount64+4000;
   core.NavigateWithWebResourceRequest(request);
  }catch(Exception e)when(e is HttpRequestException or OperationCanceledException or InvalidOperationException or JsonException or System.Runtime.InteropServices.COMException){}
  finally{checkingLink=false;}
 }
}
