using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;

record Rule(string? Host,int Ttl);
sealed class Access(string lumi,HashSet<string> approved,bool portals=false){
 readonly object gate=new();
 string? host;
 long end;
 CancellationTokenSource lease=new();
 public string? Current{get{lock(gate)return end>Environment.TickCount64?host:null;}}
 public void Close()=>Apply(new Rule(null,0),0);
 public void Apply(Rule rule,long start){
  lock(gate){
   var t=Environment.TickCount64;
   var until=start+Math.Clamp(rule.Ttl,0,12000);
   var next=rule.Host!=null&&approved.Contains(rule.Host)&&until>t?rule.Host:null;
   if(next!=host||end<=t||lease.IsCancellationRequested){
    lease.Cancel();lease.Dispose();lease=new();
   }
   host=next;end=until;
   if(next!=null)lease.CancelAfter(TimeSpan.FromMilliseconds(until-t));
  }
 }
 static bool Resource(string? site,string name)=>site switch{
  "poki.com"=>name is "www.poki.com" or "games.poki.com" or "img.poki-cdn.com" or "a.poki-cdn.com" or "gdn.poki.com" or "api.poki.com" or "game-cdn.poki.com" || (name.EndsWith(".gdn.poki.com",StringComparison.Ordinal) && name.Length==49 && Guid.TryParseExact(name.AsSpan(0,36),"D",out _)),
  "www.crazygames.com"=>name is "crazygames.com" or "images.crazygames.com" or "files.crazygames.com" or "games.crazygames.com" or "api.crazygames.com" or "static.crazygames.com",
  _=>false
 };
 public bool Candidate(string name)=>approved.Contains(name);

 public bool Permit(string name,out CancellationToken stop){
  lock(gate){
   stop=default;
   if(name.Length>0&&name==lumi)return true;
   stop=lease.Token;
   return (host==name||portals&&Resource(host,name))&&end>Environment.TickCount64&&!stop.IsCancellationRequested;
  }
 }
}
sealed class Relay(Access access,Func<string,CancellationToken,Task<TcpClient>>? testDial=null,Action<string>? onDenied=null,int port=0){
 readonly TcpListener server=new(IPAddress.Loopback,port){ExclusiveAddressUse=true};
 readonly SemaphoreSlim slots=new(100);
 public int Port=>((IPEndPoint)server.LocalEndpoint).Port;
 public async Task Run(CancellationToken quit){
  server.Start();
  try{
   while(!quit.IsCancellationRequested){
    var socket=await server.AcceptTcpClientAsync(quit);
    if(slots.Wait(0))_ = Handle(socket,quit);else socket.Dispose();
   }
  }catch(OperationCanceledException){}finally{server.Stop();}
 }
 static async Task<TcpClient> Dial(string name,CancellationToken cancel){
  var ips=await Dns.GetHostAddressesAsync(name,AddressFamily.InterNetwork,cancel);
  var ip=ips.FirstOrDefault(ip=>{
   var b=ip.GetAddressBytes();
   return b[0] is >0 and <224 and not (10 or 127)
    &&!(b[0]==192&&b[1]==168||b[0]==172&&b[1]>=16&&b[1]<=31||b[0]==169&&b[1]==254||b[0]==100&&b[1]>=64&&b[1]<=127);
  })??throw new IOException();
  var client=new TcpClient();
  try{await client.ConnectAsync(ip,443,cancel);return client;}catch{client.Dispose();throw;}
 }
 async Task Handle(TcpClient socket,CancellationToken quit){
  try{
   using var stream=socket.GetStream();
   using var setup=CancellationTokenSource.CreateLinkedTokenSource(quit);
   setup.CancelAfter(8000);
   var buf=new byte[8192];
   int n=0,cut=-1;
   while(n<buf.Length){
    int size=await stream.ReadAsync(buf.AsMemory(n),setup.Token);
    if(size==0)return;
    n+=size;cut=buf.AsSpan(0,n).IndexOf("\r\n\r\n"u8);
    if(cut>=0)break;
   }
   if(cut<0)return;
   var first=Encoding.ASCII.GetString(buf,0,cut).Split("\r\n")[0];
   var match=Regex.Match(first,@"^CONNECT ([a-zA-Z0-9.-]{1,253}):443 HTTP/1\.[01]$");
   var name=match.Groups[1].Value.ToLowerInvariant();
   // The browser may initiate CONNECT just before the first poll after a purchase.
   if(testDial==null&&match.Success&&access.Candidate(name)){
    for(var i=0;i<22&&!access.Permit(name,out _);i++)await Task.Delay(250,setup.Token);
   }
   if(!match.Success||!access.Permit(name,out var stop)){
    onDenied?.Invoke(name);
    await stream.WriteAsync("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n"u8.ToArray(),setup.Token);
    return;
   }
   using var upstream=await (testDial??Dial)(name,setup.Token);
   using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(stop,quit);
   using var close=lifetime.Token.Register(()=>{socket.Dispose();upstream.Dispose();});
   using var target=upstream.GetStream();
   await stream.WriteAsync("HTTP/1.1 200 Connection Established\r\n\r\n"u8.ToArray(),lifetime.Token);
   if(n>cut+4)await target.WriteAsync(buf.AsMemory(cut+4,n-cut-4),lifetime.Token);
   var a=stream.CopyToAsync(target,lifetime.Token);
   var b=target.CopyToAsync(stream,lifetime.Token);
   await Task.WhenAny(a,b);lifetime.Cancel();await Task.WhenAll(a,b);
  }catch(Exception ex) when(ex is IOException or SocketException or OperationCanceledException or ObjectDisposedException){}
  finally{socket.Dispose();slots.Release();}
 }
}
