using System.Net;
using System.Net.Sockets;
using System.Text;

static class PilotTests{
 public static async Task Edge(){
  using var done=new CancellationTokenSource(TimeSpan.FromSeconds(20));
  var blocked=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
  var relay=new Relay(new Access("",[]),null,host=>{if(host=="lumi-probe.invalid")blocked.TrySetResult();});
  var listening=relay.Run(done.Token);
  var edge=new[]{Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.ProgramFiles}
   .Select(dir=>Path.Combine(Environment.GetFolderPath(dir),@"Microsoft\Edge\Application\msedge.exe")).First(File.Exists);
  var info=new System.Diagnostics.ProcessStartInfo(edge){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true};
  var dir=Path.Combine(Path.GetTempPath(),"LumiEdgeCheck-"+Guid.NewGuid().ToString("N"));
  foreach(var opt in new[]{"--headless","--disable-gpu","--inprivate","--disable-quic","--no-first-run","--user-data-dir="+dir,
    "--proxy-server=http://127.0.0.1:"+relay.Port,"--proxy-bypass-list=<-loopback>;127.0.0.1:3000","--dump-dom","https://lumi-probe.invalid/"})info.ArgumentList.Add(opt);
  using var process=System.Diagnostics.Process.Start(info)!;
  try{
   var output=process.StandardOutput.ReadToEndAsync(done.Token);
   await process.WaitForExitAsync(done.Token);
   await output;
   await blocked.Task.WaitAsync(TimeSpan.FromSeconds(8));
   Console.WriteLine("OK: Edge attempted CONNECT through Lumi; probe denied.");
  }finally{
   if(!process.HasExited)process.Kill();
   done.Cancel();await listening;
  }
 }
 public static async Task Run(){
  using var quit=new CancellationTokenSource(TimeSpan.FromSeconds(10));
  using var upstream=new TcpListener(IPAddress.Loopback,0);
  upstream.Start();
  var portals=new Access("",["poki.com","www.crazygames.com"],true);
  const string frame="games.poki.com";
  if(portals.Permit(frame,out _))throw new Exception("Frame opened without ticket");
  portals.Apply(new("poki.com",5000),Environment.TickCount64);
  if(!portals.Permit(frame,out var lease)||portals.Permit(frame+".example",out _))throw new Exception("Frame scope");
  var asset=Guid.NewGuid().ToString("D")+".gdn.poki.com";
  if(!portals.Permit(asset,out _)||portals.Permit("other.gdn.poki.com",out _)||portals.Permit(asset+".example",out _))throw new Exception("Poki CDN scope");
  portals.Apply(new("www.crazygames.com",5000),Environment.TickCount64);
  if(portals.Permit(asset,out _)||!lease.IsCancellationRequested||portals.Permit(frame,out _))throw new Exception("Frame not revoked");
  var policy=new Access("school.example",["game.example"]);
  var relay=new Relay(policy,async (_,ct)=>{
   var c=new TcpClient();
   await c.ConnectAsync(IPAddress.Loopback,((IPEndPoint)upstream.LocalEndpoint).Port,ct);
   return c;
  });
  var listening=relay.Run(quit.Token);
  async Task<TcpClient> Open(string name,int expected){
   var c=new TcpClient();
   await c.ConnectAsync(IPAddress.Loopback,relay.Port,quit.Token);
   var stream=c.GetStream();
   await stream.WriteAsync(Encoding.ASCII.GetBytes($"CONNECT {name}:443 HTTP/1.1\r\n\r\n"),quit.Token);
   var line=await new StreamReader(stream).ReadLineAsync(quit.Token);
   if(line?.StartsWith("HTTP/1.1 "+expected)!=true)throw new Exception(name+" "+line);
   return c;
  }
  async Task Closed(TcpClient c){
   try{if(await c.GetStream().ReadAsync(new byte[1],quit.Token)!=0)throw new Exception("Unexpected data");}
   catch(IOException){}
  }
  using var lumi=await Open("school.example",200);
  using var denied=await Open("game.example",403);
  policy.Apply(new("other.example",12000),Environment.TickCount64);
  using var unapproved=await Open("other.example",403);
  policy.Apply(new("game.example",5000),Environment.TickCount64);
  using var allowed=await Open("game.example",200);
  using var suffix=await Open("game.example.other",403);
  policy.Close();await Closed(allowed);
  policy.Apply(new("game.example",500),Environment.TickCount64);
  using var expiring=await Open("game.example",200);
  await Closed(expiring);
  using var expired=await Open("game.example",403);
  using var still=await Open("school.example",200);
  quit.Cancel();await listening;
  Console.WriteLine("OK: loopback only, exact domains, denied, allowed, revoked, expired, LMS retained.");
 }
}
