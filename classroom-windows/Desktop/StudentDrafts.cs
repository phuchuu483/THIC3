using Microsoft.Web.WebView2.Core;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LumiDesktop;
sealed partial class Desktop {
 int draftOwner;
 string? draftCookie;
 long draftGeneration;
#if DEBUG
 Uri? testCloud;
 string draftDiagnostic="";
 Uri? DraftSite=>testCloud??(Failover?Production:null);
#else
 Uri? DraftSite=>Failover?Production:null;
#endif
 void ResetDraftSession(){draftGeneration++;draftOwner=0;draftCookie=null;}
 static readonly HttpClient draftTransport=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){
  Timeout=TimeSpan.FromSeconds(10),MaxResponseContentBufferSize=8*1024*1024
 };
 // WebView2 runs in private mode. Only progress, never login tokens or question text,
 // is saved to disk. The key includes the learner and the immutable attempt identity.
 static string DraftStore(string action,string key,string value){
  if(key.Length>2048||value.Length>128000)throw new InvalidDataException();
  var entropy=SHA256.HashData(Encoding.UTF8.GetBytes(key));
  var folder=Path.Combine(Root,"Drafts");
  Directory.CreateDirectory(folder);
  var path=Path.Combine(folder,Convert.ToHexString(entropy)+".bin");
  if(action=="load"){
   foreach(var file in Directory.EnumerateFiles(folder,"*.bin"))
    if(File.GetLastWriteTimeUtc(file)<DateTime.UtcNow.AddDays(-7))File.Delete(file);
   if(!File.Exists(path))return "";
   return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(path),entropy,DataProtectionScope.CurrentUser));
  }
  if(action=="clear"){File.Delete(path);return "";}
  var encrypted=ProtectedData.Protect(Encoding.UTF8.GetBytes(value),entropy,DataProtectionScope.CurrentUser);
  File.WriteAllBytes(path+".tmp",encrypted);
  File.Move(path+".tmp",path,true);
  return "";
 }
 async Task DraftMessage(CoreWebView2 core,string message){
  int seq=0;
  string origin=core.Source;
  var generation=draftGeneration;
  void Reply(int status,object? data=null){
   if(!IsDisposed&&core.Source==origin&&generation==draftGeneration)
    core.PostWebMessageAsJson(JsonSerializer.Serialize(new {draftReply=seq,status,data}));
  }
  try{
   if(message.Length>270000)return;
   using var doc=JsonDocument.Parse(message);
   var m=doc.RootElement;
   if(!m.TryGetProperty("draft",out var token))return;
   seq=token.GetInt32();
   var action=m.GetProperty("action").GetString()!;
   if(action is "save" or "load" or "clear"){
    Reply(200,DraftStore(action,m.GetProperty("key").GetString()!,m.GetProperty("value").GetString()!));
    return;
   }
   var owner=m.GetProperty("owner").GetInt32();
   var id=m.GetProperty("id").GetInt64();
   var destination=DraftSite;
   if(destination==null||online||examActive||id<=0||owner<=0||action is not ("read" or "patch" or "submit")){Reply(403);return;}
   if(draftCookie==null){
    if(action!="read"||grantOwner!=owner||grant==null||Environment.TickCount64>=grantUntil){Reply(403);return;}
    using var enter=new HttpRequestMessage(HttpMethod.Get,new Uri(destination,"api/agent-enter"));
    enter.Headers.Add("X-Lumi-Device",device);
    enter.Headers.Add("X-Lumi-Transfer",grant);
    using var result=await draftTransport.SendAsync(enter,lifetime.Token);
#if DEBUG
    draftDiagnostic+=" enter="+(int)result.StatusCode+" cookies="+(result.Headers.TryGetValues("Set-Cookie",out var values)?string.Join(',',values.Select(v=>v.Split('=')[0]+"-"+v.Split(';')[0].Length)):"none");
#endif
    if(generation!=draftGeneration||grantOwner!=owner||online||examActive)return;
    if(result.StatusCode!=HttpStatusCode.SeeOther||!result.Headers.TryGetValues("Set-Cookie",out var cookies)){Reply(403);return;}
    var match=Regex.Match(cookies.FirstOrDefault(c=>c.StartsWith("study_session=",StringComparison.Ordinal))??"","^study_session=([0-9a-f]{64});");
    if(!match.Success){Reply(403);return;}
    draftOwner=owner;draftCookie=match.Groups[1].Value;grant=null;nextGrant=0;
   }
   if(owner!=draftOwner){Reply(403);return;}
   var method=action=="read"?HttpMethod.Get:action=="patch"?HttpMethod.Patch:HttpMethod.Post;
   using var request=new HttpRequestMessage(method,new Uri(destination,"api/attempts/"+id+(action=="submit"?"/submit":"")));
   request.Headers.Add("Cookie","study_session="+draftCookie);
   request.Headers.Add("Origin",destination.GetLeftPart(UriPartial.Authority));
   if(action!="read")request.Content=JsonContent.Create(m.GetProperty("body"));
   using var response=await draftTransport.SendAsync(request,lifetime.Token);
#if DEBUG
   draftDiagnostic+=" "+action+"="+(int)response.StatusCode;
#endif
   if(!response.IsSuccessStatusCode){Reply((int)response.StatusCode);return;}
   Reply(200,await response.Content.ReadFromJsonAsync<JsonElement>(lifetime.Token));
  }catch(Exception error){
#if DEBUG
   draftDiagnostic+=" "+error.GetType().Name+" "+error.InnerException?.GetType().Name;
#else
   _=error;
#endif
   try{Reply(503);}catch(Exception){/* View closed during request. */}
  }
 }
}
