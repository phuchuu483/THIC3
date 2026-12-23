#if DEBUG
namespace LumiDesktop;
sealed partial class Desktop {
 int probePort;
 async Task ProbePoki(){
  var denied=new System.Collections.Concurrent.ConcurrentDictionary<string,bool>();
  var report=new List<string>();
  var relay=new Relay(localAccess,onDenied:name=>denied.TryAdd(name,true));
  var task=relay.Run(lifetime.Token);
  probePort=relay.Port;
  bool loaded=false;
  try{
   localAccess.Apply(new("poki.com",12000),Environment.TickCount64);
   using var view=await Browser("poki.com");
   view.Visible=true;
   var core=view.CoreWebView2;
   var frames=new List<Microsoft.Web.WebView2.Core.CoreWebView2Frame>();
   core.FrameCreated+=(_,e)=>{frames.Add(e.Frame);e.Frame.FrameCreated+=(_,child)=>frames.Add(child.Frame);};
   core.Navigate("https://poki.com/en/g/blocky-blast-puzzle");
   for(int i=0;i<24&&!loaded;i++){
    await Task.Delay(1000);
    localAccess.Apply(new("poki.com",12000),Environment.TickCount64);
    foreach(var f in frames.ToArray()){
     try{
      var info=await f.ExecuteScriptAsync("location.hostname.endsWith('.gdn.poki.com') ? [document.readyState,document.querySelectorAll('canvas').length,performance.getEntriesByType('resource').length,Array.from(document.querySelectorAll('iframe'),x=>new URL(x.src||'about:blank').hostname),[...new Set(performance.getEntriesByType('resource').map(x=>new URL(x.name).hostname))]] : null");
      if(info!="null"){
       report.Add(info);
       if(info.StartsWith("[\"complete\",1,")&&i>=10)loaded=true;
      }
     }catch(InvalidOperationException){}
    }
   }
   using(var output=File.Create(Path.Combine(AppContext.BaseDirectory,"poki-preview.jpg")))
    await core.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Jpeg,output);
   report.Add(await core.ExecuteScriptAsync("[document.title,...Array.from(document.querySelectorAll('iframe'),f=>new URL(f.src||'about:blank').hostname)]"));
  }catch(Exception e){report.Add(e.GetType().Name);}
  finally{
   localAccess.Close();lifetime.Cancel();await task;
   report.Add("Denied: "+string.Join(", ",denied.Keys));
   File.WriteAllLines(Path.Combine(AppContext.BaseDirectory,"poki-test.txt"),report);
   Environment.ExitCode=loaded?0:1;
   Close();
  }
 }
}
#endif
