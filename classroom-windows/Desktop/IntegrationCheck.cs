#if DEBUG
using System.Net.Http.Headers;
using System.Text.Json;
namespace LumiDesktop;
sealed partial class Desktop {
 async Task IntegrationCheck(){
  var messages=new List<string>();
  try{
   string Read(string key)=>Environment.GetEnvironmentVariable("LUMI_TEST_"+key)!;
   site=new Uri("http://127.0.0.1:"+int.Parse(Read("PORT")));
   http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",Read("KEY"));
   var result=await Fetch();proof=result.Proof;station=result.Station;
   school=await Browser(null);school.Visible=true;connected=true;ticker.Start();
   var core=school.CoreWebView2;
   var jar=core.CookieManager;
   jar.AddOrUpdateCookie(jar.CreateCookie("study_session",Read("COOKIE"),"127.0.0.1","/"));
   var ready=new TaskCompletionSource();
   core.NavigationCompleted+=(_,_)=>ready.TrySetResult();
   core.Navigate(site.AbsoluteUri);
   await ready.Task.WaitAsync(TimeSpan.FromSeconds(12));
   async Task Wait(Func<Task<bool>> ok,string label){
    for(int i=0;i<90;i++){
     if(await ok()){messages.Add(label);return;}
     await Task.Delay(200);
    }
    throw new Exception("Timeout "+label+" "+status.Text+" "+await core.ExecuteScriptAsync("document.body.innerText.slice(-250)"));
   }
   async Task Click(string selector){
    await Wait(async ()=>await core.ExecuteScriptAsync($"!!document.querySelector('{selector}')")=="true",selector);
    await core.ExecuteScriptAsync($"document.querySelector('{selector}').click()");
   }
   await Task.Delay(800);
   await core.ExecuteScriptAsync($"history.replaceState({{study:{{user:{int.Parse(Read("USER"))},course:{int.Parse(Read("COURSE"))},page:'shop'}}}},'','/study')");
   core.Reload();
   await Click(".lplay-banner .lplay-go");
   await Wait(async()=>await core.ExecuteScriptAsync("document.querySelector('dialog.lplay')?.innerText.includes('Poki')")=="true","LMS paired");
   await core.ExecuteScriptAsync("[...document.querySelectorAll('dialog.lplay button')].find(b=>b.innerText.includes('Poki')).click();window.confirm=()=>true");
   await Click("dialog.lplay .lplay-go");
   await Wait(async()=>game!=null&&game.Visible&&await game.CoreWebView2.ExecuteScriptAsync("document.links.length>5")=="true","Poki with ticket");
   back.PerformClick();
   await Click("dialog.lplay header button:first-of-type");
   await Task.Delay(300);
   await core.ExecuteScriptAsync("[...document.querySelectorAll('dialog.lplay button')].find(b=>b.innerText.includes('CrazyGames')).click()");
   await Wait(async()=>current=="www.crazygames.com"&&game!=null&&game.Visible&&await game.CoreWebView2.ExecuteScriptAsync("document.links.length>5")=="true","CrazyGames same ticket");
   using var stop=await http.PostAsync(new Uri(site,"/test/stop"),null);
   stop.EnsureSuccessStatusCode();
   if(Read("MODE")=="Expiry")await Wait(()=>Task.FromResult(count.Text.Contains("Sắp hết giờ")),"Timer warning");
   await Wait(()=>Task.FromResult(game==null&&school.Visible),Read("MODE"));
  }catch(Exception ex){messages.Add(ex.Message);Environment.ExitCode=1;}
  File.WriteAllLines(Path.Combine(AppContext.BaseDirectory,"integration.txt"),messages);Close();
 }
}
#endif
