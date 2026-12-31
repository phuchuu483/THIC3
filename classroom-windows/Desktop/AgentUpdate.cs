using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;

namespace LumiDesktop;

// The original per-user installation remains the launcher and recovery copy.
static class AgentUpdate {
 record Envelope(string data,string signature);
 record Manifest(string release,Dictionary<string,string> files);
 static readonly string[] Files=["LumiAgent.exe","LumiAgent.dll","LumiAgent.deps.json","LumiAgent.runtimeconfig.json",
  "Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll",
  "Lumi.ico","client.mjs","room.mjs","discovery.mjs","laptop.txt","server.crt","node.exe","Node-LICENSE.txt"];
 static string Meta(string key)=>typeof(AgentUpdate).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().FirstOrDefault(a=>a.Key==key)?.Value??"";
 static readonly string Release=Meta("AgentRelease");
 static readonly SemaphoreSlim wake=new(0,1);
 static volatile string? staged;
 static volatile bool failed;
 static string? announced;
 const string ParentVariable="LUMI_UPDATE_PARENT";
 internal static string? Continuation {get;private set;}
 internal static void ReadContinuation(){
  try{
   using var input=new StreamReader(Console.OpenStandardInput());
   var value=input.ReadLine();
   if(value?.Length==64&&value.All(char.IsAsciiHexDigitLower))Continuation=value;
  }catch(IOException){}
 }
 public static string? Pending=>Installed&&!failed&&staged==announced?staged:null;
 public static bool WaitForPrevious(){
  var parent=Environment.GetEnvironmentVariable(ParentVariable);
  if(parent==null)return true;
  Environment.SetEnvironmentVariable(ParentVariable,null);
  if(!Installed||(Here.Name!="release-"+Release&&!Here.Name.StartsWith("app-",StringComparison.OrdinalIgnoreCase))||!WaitForPid(parent))return false;
  ReadContinuation();
  return true;
 }
 internal static bool WaitForPid(string? parent){
  if(!int.TryParse(parent,out var pid)||pid==Environment.ProcessId)return false;
  try{
   using var previous=Process.GetProcessById(pid);
   using var current=Process.GetCurrentProcess();
   return previous.SessionId==current.SessionId&&previous.WaitForExit(20000);
  }catch(ArgumentException){return true;}
  catch(Exception ex){Log(ex);return false;}
 }
 public static bool Verified(string version){
  try{
   if(version!=Pending)return false;
   if(File.Exists(Attempt(version))||!Valid(Path.Combine(Root,"release-"+version),version))throw new InvalidDataException();
   return true;
  }catch(Exception ex){failed=true;staged=null;Log(ex);return false;}
 }
 static Process StartChild(string dir,string args,string ticket){
  var start=new ProcessStartInfo(Path.Combine(dir,"LumiAgent.exe"),args){UseShellExecute=false,WorkingDirectory=dir,RedirectStandardInput=true};
  start.Environment[ParentVariable]=Environment.ProcessId.ToString();
  start.Environment.Remove("LUMI_TEST_COOKIE");
  var child=Process.Start(start)??throw new InvalidOperationException();
  using(var output=child.StandardInput)output.WriteLine(ticket);
  return child;
 }
#if DEBUG
 internal static void CheckHandoff(string ticket){
  using var child=StartChild(Here.FullName,"--test-handoff --student-shell",ticket);
 }
#endif
 public static bool Launch(string version,string ticket){
  if(version!=Pending)return false;
  var dir=Path.Combine(Root,"release-"+version);
  try{
   using(var file=new FileStream(Attempt(version),FileMode.CreateNew,FileAccess.Write))
   using(var writer=new StreamWriter(file))writer.Write("testing");
   using var child=StartChild(dir,"--student-shell --room",ticket);
   return true;
  }catch(Exception ex){failed=true;staged=null;Log(ex);return false;}
 }
 public static bool RestartCurrent(string ticket){
  if(!Installed||Pending!=null||failed)return false;
  try{
   using var child=StartChild(Here.FullName,"--student-shell --room",ticket);
   return true;
  }catch(Exception ex){Log(ex);return false;}
 }
 public static bool WaitingForUpdate=>announced!=null&&Pending==null;
 public static void Report(HttpRequestMessage request){
  if(!Installed)return;
  request.Headers.Add("X-Lumi-Running",Release);
  request.Headers.Add("X-Lumi-Auto-Restart","1");
  if(staged is string id)request.Headers.Add("X-Lumi-Staged",id);
  if(failed)request.Headers.Add("X-Lumi-Update-Error","1");
 }
 public static void Notify(string? id){
  if(!Installed||id==null||id.Length!=10||!id.All(char.IsAsciiDigit)||string.CompareOrdinal(id,Release)<=0||id==announced)return;
  announced=id;
  if(wake.CurrentCount==0)wake.Release();
 }
 static readonly string PublicKey=Meta("AgentModulus");
 static readonly DirectoryInfo Here=new(AppContext.BaseDirectory);
 static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","LumiStudent");
 static bool Installed=>PublicKey.Length>=512&&Release.Length==10&&string.Equals(Here.Parent?.FullName,Root,StringComparison.OrdinalIgnoreCase);
 static string Digest(string path){
  using var file=File.OpenRead(path);
  return Convert.ToHexString(SHA256.HashData(file));
 }
 static Manifest Read(byte[] bytes){
  var env=JsonSerializer.Deserialize<Envelope>(bytes)!;
  var data=Convert.FromBase64String(env.data);
  using var rsa=RSA.Create();
  rsa.ImportParameters(new RSAParameters{Modulus=Convert.FromHexString(PublicKey),Exponent=[1,0,1]});
  if(!rsa.VerifyData(data,Convert.FromBase64String(env.signature),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1))
   throw new InvalidDataException("Invalid update signature");
  var m=JsonSerializer.Deserialize<Manifest>(data)!;
  if(m.release.Length!=10||!m.release.All(char.IsAsciiDigit)||m.files.Count!=Files.Length||
    Files.Any(f=>!m.files.TryGetValue(f,out var hash)||hash.Length!=64||!hash.All(char.IsAsciiHexDigitUpper)))
   throw new InvalidDataException("Invalid file list");
  return m;
 }
 sealed class SampleFeed(string dir):HttpMessageHandler {
  public int Damage,Downloads;
  protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token){
   var name=request.RequestUri!.Segments.Last();
   var data=File.ReadAllBytes(Path.Combine(dir,name));
   if(name=="latest.json"){
    if(Damage==1){
     var env=JsonSerializer.Deserialize<Envelope>(data)!;
     var sig=Convert.FromBase64String(env.signature);
     sig[0]^=1;
     data=JsonSerializer.SerializeToUtf8Bytes(env with {signature=Convert.ToBase64String(sig)});
    }
   }else{
    Downloads++;
    if(Damage==2)data[0]^=1;
    if(Damage==3)throw new HttpRequestException("Interrupted");
   }
   return Task.FromResult(new HttpResponseMessage{Content=new ByteArrayContent(data)});
  }
 }
 internal static bool VerifyFeed(string dir){
  try{
   var m=Read(File.ReadAllBytes(Path.Combine(dir,"latest.json")));
   if(m.release!=Release||!m.files.Values.All(hash=>Digest(Path.Combine(dir,hash))==hash))return false;
   var root=Directory.CreateDirectory(Path.Combine(dir,"verify-"+Guid.NewGuid().ToString("N"))).FullName;
   var sample=new SampleFeed(dir);
   using var http=new HttpClient(sample){BaseAddress=new Uri("http://localhost/")};
   // An installed copy already has every payload file. Force the download path
   // for the corruption and interrupted-transfer tests, even on that copy.
   void TryUpdate(string version)=>Check(http,CancellationToken.None,root,version,sample.Damage==0).GetAwaiter().GetResult();
   TryUpdate(Release);
   TryUpdate("9999999999");
   if(sample.Downloads!=0||Directory.EnumerateFileSystemEntries(root).Any())return false;
   for(int i=1;i<=3;i++){
    sample.Damage=i;
    try{TryUpdate("0000000000");return false;}
    catch(InvalidDataException)when(i<3){}
    catch(HttpRequestException)when(i==3){}
    if(Directory.EnumerateFileSystemEntries(root).Any())return false;
   }
   sample.Damage=0;
   TryUpdate("0000000000");
   return Valid(Path.Combine(root,"release-"+Release),Release);
  }catch{return false;}
 }
 static bool Plain(string path)=>(File.GetAttributes(path)&FileAttributes.ReparsePoint)==0;
 static bool Valid(string dir,string version){
  if(!Plain(dir)||Directory.EnumerateFileSystemEntries(dir).Count()!=Files.Length+1)return false;
  var m=Read(File.ReadAllBytes(Path.Combine(dir,"latest.json")));
  return m.release==version&&Files.All(f=>Plain(Path.Combine(dir,f))&&Digest(Path.Combine(dir,f))==m.files[f]);
 }
 static string Attempt(string version)=>Path.Combine(Root,"trial-"+version);
 public static bool StartInstalled(){
  if(!Installed||Here.Name.StartsWith("release-"))return false;
  try{
   using var single=new Mutex(false,@"Local\LumiStudentLAN",out var available);
   if(!available)return true;
   StudentCleanup.Sweep(Root,Here.FullName,Release,true);
   single.Dispose();
   foreach(var dir in Directory.GetDirectories(Root,"release-*").OrderDescending(StringComparer.Ordinal)){
    var version=Path.GetFileName(dir)[8..];
    if(version.Length!=10||string.CompareOrdinal(version,Release)<=0)continue;
    try{
     var marker=Attempt(version);
     if(File.Exists(marker)&&File.ReadAllText(marker)!="ready")continue;
     if(!Valid(dir,version))continue;
     if(!File.Exists(marker))File.WriteAllText(marker,"testing");
     using var child=Process.Start(new ProcessStartInfo(Path.Combine(dir,"LumiAgent.exe"),"--student-shell --room"){
      WorkingDirectory=dir,UseShellExecute=false
     });
     if(child!=null)return true;
    }catch(Exception ex){Log(ex);}
   }
  }catch(Exception ex){Log(ex);}
  return false;
 }
 static void Log(Exception ex){
  try{File.WriteAllText(Path.Combine(Root,"update-status.txt"),DateTimeOffset.Now+" "+ex.GetType().Name);}catch{}
 }
 static async Task Check(HttpClient http,CancellationToken token,string root,string currentRelease,bool reuse=true){
  using var reply=await http.GetAsync("latest.json",HttpCompletionOption.ResponseHeadersRead,token);
  if(reply.StatusCode==System.Net.HttpStatusCode.NotFound)return;
  reply.EnsureSuccessStatusCode();
  await using var input=await reply.Content.ReadAsStreamAsync(token);
  var raw=new byte[32769];
  int n=await input.ReadAtLeastAsync(raw,raw.Length,false,token);
  if(n==raw.Length)throw new InvalidDataException();
  var bytes=raw[..n];
  var m=Read(bytes);
  var dest=Path.Combine(root,"release-"+m.release);
  if(string.CompareOrdinal(m.release,currentRelease)<=0)return;
  if(Directory.Exists(dest)){
   if(!Valid(dest,m.release)||File.Exists(Attempt(m.release)))throw new InvalidDataException();
   staged=m.release;
   return;
  }
  var stage=Directory.CreateDirectory(Path.Combine(root,"pending-"+Guid.NewGuid().ToString("N")));
  try{
   foreach(var name in Files){
    token.ThrowIfCancellationRequested();
    var hash=m.files[name];
    var current=Path.Combine(Here.FullName,name);
    var file=Path.Combine(stage.FullName,name);
    if(reuse&&File.Exists(current)&&Digest(current)==hash)File.Copy(current,file);
    else{
     using var response=await http.GetAsync(hash,HttpCompletionOption.ResponseHeadersRead,token);
     response.EnsureSuccessStatusCode();
     await using var src=await response.Content.ReadAsStreamAsync(token);
     await using var output=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None);
     var buffer=new byte[65536];
     int size;
     while((size=await src.ReadAsync(buffer,token))>0){
      if(output.Length+size>150_000_000)throw new InvalidDataException();
      await output.WriteAsync(buffer.AsMemory(0,size),token);
     }
    }
    if(Digest(file)!=hash)throw new InvalidDataException();
   }
   await File.WriteAllBytesAsync(Path.Combine(stage.FullName,"latest.json"),bytes,token);
   if(!Valid(stage.FullName,m.release))throw new InvalidDataException();
   Directory.Move(stage.FullName,dest);
   staged=m.release;
  }finally{
   if(Directory.Exists(stage.FullName)&&stage.Parent?.FullName==root&&Plain(stage.FullName)){
    foreach(var name in Files.Append("latest.json"))File.Delete(Path.Combine(stage.FullName,name));
    Directory.Delete(stage.FullName);
   }
  }
 }
 public static async Task Watch(CancellationToken token){
  if(!Installed)return;
  try{
   if(Here.Name=="release-"+Release){
    File.WriteAllText(Attempt(Release),"ready");
    StudentCleanup.Sweep(Root,Here.FullName,Release,false);
   }
   wake.Wait(0);
   using var http=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseProxy=false,UseCookies=false}){
    BaseAddress=new Uri("http://127.0.0.1:3000/agent-release/"),Timeout=TimeSpan.FromSeconds(15)};
   while(!token.IsCancellationRequested){
    try{
     using var limit=CancellationTokenSource.CreateLinkedTokenSource(token);
     limit.CancelAfter(TimeSpan.FromMinutes(5));
     await Check(http,limit.Token,Root,Release);
     failed=false;
    }catch(Exception ex)when(!token.IsCancellationRequested){failed=true;Log(ex);}
    await wake.WaitAsync(TimeSpan.FromSeconds((failed?60:900)+Random.Shared.Next(15)),token);
   }
  }catch(OperationCanceledException){}catch(Exception ex){Log(ex);}
 }
}
