#if DEBUG
using System.Net.Http.Headers;
using System.Text.Json;
namespace LumiDesktop;
sealed partial class Desktop {
 internal static async Task<int> TestKioskTransfer(){
  string Get(string key)=>Environment.GetEnvironmentVariable("LUMI_TEST_"+key)!;
  using var cert=System.Security.Cryptography.X509Certificates.X509Certificate2.CreateFromPem(Get("CERT"));
  return await AuthorizeKiosk(["127.0.0.1"],int.Parse(Get("PORT")),cert,Get("KEY"),"LAB01",Get("TICKET"));
 }
 async Task IntegrationCheck(){
  var messages=new List<string>();
  try{
   string Read(string key)=>Environment.GetEnvironmentVariable("LUMI_TEST_"+key)!;
   site=new Uri("http://127.0.0.1:"+int.Parse(Read("PORT")));
   if(Read("CLOUD")=="1")testCloud=new Uri(site,"test/cloud/");
   if(Read("LIVE_DRAFT")=="1")testCloud=Production;
   http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("LumiDesktop",Read("KEY"));
   var result=await Fetch();proof=result.Proof;station=result.Station;stationId=result.StationId;
   school=await Browser(null);school.Visible=true;connected=true;ticker.Start();
   var core=school.CoreWebView2;
   var jar=core.CookieManager;
   bool resumed=Environment.GetCommandLineArgs().Contains("--test-handoff");
   if(!resumed)jar.AddOrUpdateCookie(jar.CreateCookie("study_session",Read("COOKIE"),"127.0.0.1","/"));
   else if(continuation==null||(await jar.GetCookiesAsync(site.AbsoluteUri)).Any(c=>c.Name=="study_session"))
    throw new Exception("Expected a fresh private browser and restart ticket");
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
   if(resumed){
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('[data-study-page=home]')")=="true","Restored student home");
    if(!(await jar.GetCookiesAsync(site.AbsoluteUri)).Any(c=>c.Name=="study_session"&&c.IsHttpOnly&&c.IsSession))
     throw new Exception("Missing private session cookie");
    File.WriteAllText(Path.Combine(AppContext.BaseDirectory,"handoff-test.txt"),Environment.GetEnvironmentVariable("LUMI_UPDATE_PARENT"));
   }else if(Read("OUTAGE") is string savedAttempt){
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('[data-study-page=home]')")=="true","home");
    await core.ExecuteScriptAsync("history.replaceState("+savedAttempt+",'','/study')");
    core.Reload();
    if(testCloud!=null)await Wait(()=>Task.FromResult(grant!=null),"Prepared transfer");
    await Click(".choice[data-index=\"0\"]");
    if(testCloud==Production)await Task.Delay(1200);
    await Click("[data-action=position][data-index=\"1\"]");
    await Click(".choice[data-index=\"1\"]");
    if(Read("RELOAD")=="1"){
     await Task.Delay(700);
     school.Dispose();
     school=await Browser(null);
     school.Visible=true;
     core=school.CoreWebView2;
     jar=core.CookieManager;
     jar.AddOrUpdateCookie(jar.CreateCookie("study_session",Read("COOKIE"),"127.0.0.1","/"));
     var reloaded=new TaskCompletionSource();
     core.NavigationCompleted+=(_,_)=>reloaded.TrySetResult();
     core.Navigate(site.AbsoluteUri);
     await reloaded.Task.WaitAsync(TimeSpan.FromSeconds(10));
     await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('[data-study-page=home]')")=="true","Fresh private WebView");
     await core.ExecuteScriptAsync("history.replaceState("+savedAttempt+",'','/study')");
     reloaded=new TaskCompletionSource();
     core.Reload();
     await reloaded.Task.WaitAsync(TimeSpan.FromSeconds(10));
     await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('.choice[aria-pressed=true][data-index=\"1\"]')")=="true","Draft recovered after full reload");
    }
    if(testCloud!=null)try{await Wait(()=>Task.FromResult(draftCookie!=null),"Cloud session accepted");}
    finally{messages.Add(draftDiagnostic);}
    await Task.Delay(testCloud!=null||Read("RELOAD")=="1"?2000:12500);
    messages.Add(await core.ExecuteScriptAsync("[window.lumiLink?.('Đang kết nối lại')?.safe,window.lumiCanMove?.(history.state.study.user),document.querySelector('.choice[aria-pressed=true]')?.dataset.index,document.querySelector('.exercise header')?.innerText]"));
    if(await core.ExecuteScriptAsync("!window.lumiLink('Đang kết nối lại').safe && !window.lumiCanMove(history.state.study.user) && !!document.querySelector('.choice[aria-pressed=true][data-index=\"1\"]')")!="true")
     throw new Exception("Active attempt not protected");
    messages.Add("Navigation blocked and choice retained");
    if(Read("MISMATCH")=="1")await Task.Delay(15000);
    if(testCloud==null&&Read("RELOAD")!="1")await Task.Delay(5000);
    if(await core.ExecuteScriptAsync("!!document.querySelector('.choice[aria-pressed=true][data-index=\"1\"]')")!="true")
     throw new Exception("Lost selection after recovery");
    if(testCloud==Production){
     await Wait(async()=>await core.ExecuteScriptAsync("window.lumiLink('Đang kết nối lại');document.body.innerText.includes('Đang làm bài trên Production')")=="true","Production active");
     await Task.Delay(2500);
    }else if(testCloud!=null&&Read("MISMATCH")!="1"){
     await Click("[data-action=position][data-index=\"19\"]");
     await Click("[data-action=submit]");
     await Click("[data-action=confirm-submit]");
     await Wait(async()=>await core.ExecuteScriptAsync("!document.querySelector('.exercise')")=="true","Submitted to cloud");
    }
   }else if(Read("MOTION")=="1"){
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('[data-study-page=home]')")=="true","home");
    if(Read("RESTART")!="1"&&Read("PRESENTATION")!="1"){
    messages.Add(await core.ExecuteScriptAsync("JSON.stringify({hidden:document.hidden,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,dialog:!!document.querySelector('dialog[open]')})"));
    await core.ExecuteScriptAsync($"localStorage.setItem('lumi.fighters.{int.Parse(Read("USER"))}',JSON.stringify(['pet-goku','pet-vegeta']))");
    core.Reload();
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('.home-duo canvas,.kurama-grip:not([hidden])')")=="true","sprites loaded");
    const string frame="(()=>{const c=document.querySelector('.home-duo canvas,.kurama-pet');if(!c)return '';const s=document.createElement('canvas');s.width=240;s.height=135;s.getContext('2d').drawImage(c,0,0,240,135);return c.style.cssText+s.toDataURL()})()";
    var initial=await core.ExecuteScriptAsync(frame);
    await Wait(async()=>await core.ExecuteScriptAsync(frame)!=initial,"animated pixels");
    school.Visible=false;
    await Task.Delay(400);
    school.Visible=true;school.Focus();
    await Task.Delay(400);
    initial=await core.ExecuteScriptAsync(frame);
    await Wait(async()=>await core.ExecuteScriptAsync(frame)!=initial,"animated after visibility restored");
    await core.CallDevToolsProtocolMethodAsync("Emulation.setEmulatedMedia","{\"features\":[{\"name\":\"prefers-reduced-motion\",\"value\":\"reduce\"}]}");
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('.kurama-pet')")=="true","reduced motion detected");
    await Click(".wh-settings button");
    await Click(".prefs-pets .pet-motion");
    await Click(".settings-dialog header button");
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('.home-duo canvas')")=="true","duo restored");
    initial=await core.ExecuteScriptAsync(frame);
    await Wait(async()=>await core.ExecuteScriptAsync(frame)!=initial,"motion override OK");
    }
    foreach(var key in new[]{Keys.Alt|Keys.F4,Keys.F11,Keys.Shift|Keys.F11,Keys.Control|Keys.W,Keys.Escape,Keys.Alt|Keys.Enter,Keys.Alt|Keys.Space,Keys.Control|Keys.Shift|Keys.F4})
     if(!BlocksShortcut(key))throw new Exception("Shortcut not handled: "+key);
    foreach(var key in new[]{Keys.Left,Keys.Right,Keys.A,Keys.Enter,Keys.Tab,Keys.Control|Keys.C,Keys.Control|Keys.Alt|Keys.W})
     if(BlocksShortcut(key))throw new Exception("Unexpected block: "+key);
    var original=Bounds;
    var minimize=Message.Create(Handle,WM_SYSCOMMAND,SC_MINIMIZE|1,0);
    WndProc(ref minimize);
    if(WindowState==FormWindowState.Minimized||Bounds!=original)throw new Exception("Window minimized");
    exitAllowed=true;
    if(BlocksShortcut(Keys.Alt|Keys.F4))throw new Exception("Teacher exit permission ignored");
    exitAllowed=false;
    messages.Add("shortcut rules OK");
    foreach(var mode in new[]{"pause","blank"}){
     SetScreen(mode);
     if(CanRestart())throw new Exception("Restart during teacher lock");
     if(page.Visible||page.Enabled||!cover.Visible||(cover.Text=="")!=(mode=="blank"))throw new Exception("Invalid cover");
     coverUntil=Environment.TickCount64-1;
     RefreshStudentWindow();
     if(!page.Visible||!page.Enabled||cover.Visible)throw new Exception("Cover timeout");
    }
    SetScreen("pause");SetScreen("open");
    if(!page.Enabled||cover.Visible)throw new Exception("Unlock");
    messages.Add("Screen pause, blank, unlock and timeout OK");
    if(StudentShell){
     using var cast=await http.PostAsync(new Uri(site,"/test/present"),null);
     cast.EnsureSuccessStatusCode();
     await Wait(async()=>await core.ExecuteScriptAsync("document.querySelector('.lp-lesson-screen img')?.naturalWidth>0")=="true","Teacher frame received");
     await Wait(async()=>presentationDeadline!=0&&!header.Visible&&!notice.Visible&&page.ClientSize==ClientSize&&
      await core.ExecuteScriptAsync("(()=>{const p=document.querySelector('.lp-lesson-screen');return !!p&&!p.querySelector('button')&&p.clientWidth===innerWidth&&p.clientHeight===innerHeight})()")=="true","Full-screen presentation without toolbar");
     if(CanRestart())throw new Exception("Restart during presentation");
     await core.ExecuteScriptAsync("(()=>{const script=document.createElement('script');script.src='/test/video.js';document.head.append(script)})()");
     try{await Wait(async()=>await core.ExecuteScriptAsync("!!window.sample && sample.count>=180")=="true","VP8 decoded 180 frames");}
     finally{messages.Add(await core.ExecuteScriptAsync("window.trialStats?.()"));}
     messages.Add("Student VP8 fps "+await core.ExecuteScriptAsync("Math.round((sample.count-1)*10000/(sample.last-sample.first))/10"));
     messages.Add(await core.ExecuteScriptAsync("document.querySelector('.lp-lesson-screen canvas').width+'x'+document.querySelector('.lp-lesson-screen canvas').height"));
     await core.ExecuteScriptAsync("window.endTrial()");
     using var endcast=await http.PostAsync(new Uri(site,"/test/endcast"),null);
     endcast.EnsureSuccessStatusCode();
     await Wait(async()=>presentationDeadline==0&&await core.ExecuteScriptAsync("!document.querySelector('.lp-lesson-screen')")=="true","Teacher presentation stopped");
    }
    TrackActivation(true);TrackActivation(false);TrackActivation(false);
    TrackActivation(true);TrackActivation(false);TrackActivation(true);
    if(departures.Count!=2)throw new Exception("Duplicate activation events");
    departures.Clear();
    messages.Add("two departures counted once each");
    if(StudentShell){
     await Wait(async()=>CanRestart()&&await core.ExecuteScriptAsync("window.lumiRestartSafe?.() === true")=="true","Idle home allows automatic update");
     await core.ExecuteScriptAsync("document.body.dispatchEvent(new Event('input',{bubbles:true}))");
     if(await core.ExecuteScriptAsync("window.lumiRestartSafe()")!="false")throw new Exception("Restart while typing");
     examActive=true;
     if(CanRestart())throw new Exception("Restart during exam");
     examActive=false;
     messages.Add("Restart deferred during input, exam, presentation and teacher lock");
     if(Read("RESTART")=="1")AgentUpdate.CheckHandoff(await PrepareContinuation()??throw new Exception("Session preparation failed"));
    }
   }else if(Read("EXAM")=="1"){
    async Task Command(string action){
     using var res=await http.PostAsync(new Uri(site,"/test/"+action),null);
     res.EnsureSuccessStatusCode();
    }
    await Wait(async()=>await core.ExecuteScriptAsync("!!document.querySelector('.er-wait')")=="true","waiting");
    var before=Bounds;
    if(examActive||header.Visible==StudentShell)throw new Exception("Entered too early");
    if(StudentShell){
     if(before!=Screen.FromControl(this).Bounds||ControlBox||CanLeave)throw new Exception("Student shell");
     var attempt=new FormClosingEventArgs(CloseReason.UserClosing,false);
     OnFormClosing(attempt);
     if(!attempt.Cancel)throw new Exception("Close not gated");
     messages.Add("student fullscreen + close gated");
    }
    await Command("start");
    bool Full()=>examActive&&!header.Visible&&FormBorderStyle==FormBorderStyle.None&&Bounds==Screen.FromControl(this).Bounds;
    await Wait(()=>Task.FromResult(Full()),"native fullscreen");
    if(StudentShell){
     await Command("view");
     await Wait(()=>Task.FromResult(allowView.Visible&&!sharing),"view consent requested");
     allowView.PerformClick();
     await Task.Delay(2700);
     await Command("frame");
     stopView.PerformClick();
     await Task.Delay(500);
     await Command("stopped");
     messages.Add("WebView preview shared and stopped");
     await Command("notice");
     await Wait(()=>Task.FromResult(notice.Visible&&noticeText.Text.Contains("Test notice")),"teacher notice");
     await Command("return");
     await Wait(()=>Task.FromResult(noticeText.Text.Contains("trở lại Lumi")&&school.Visible&&Full()),"return to Lumi");
    }
    async Task Key(string key,int code){
     foreach(var type in new[]{"keyDown","keyUp"})
      await core.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",JsonSerializer.Serialize(new {type,key,code=key,windowsVirtualKeyCode=code}));
    }
    async Task<bool> At(int n)=>await core.ExecuteScriptAsync($"!!document.querySelector('.er-nav [aria-current=step]:nth-child({n})')")=="true";
    await Key("ArrowRight",39);
    await Wait(()=>At(2),"next");
    await Key("ArrowLeft",37);
    await Wait(()=>At(1),"previous");
    await Key("ArrowDown",40);
    await Key("Tab",9);
    if(!await At(1)||await core.ExecuteScriptAsync("document.activeElement.matches('.exercise h2')")!="true")throw new Exception("Unexpected keyboard navigation");
    await Click(".er-paper .er-primary");
    await Click(".er-check .er-primary");
    await Wait(async()=>Full()&&await core.ExecuteScriptAsync("!!document.querySelector('.er-wait [role=status]')")=="true","submitted and held");
    core.Reload();
    await Task.Delay(800);
    await Wait(async()=>Full()&&await core.ExecuteScriptAsync("!!document.querySelector('.er-wait [role=status]')")=="true","held after reload");
    await Command("collect");
    await Wait(()=>Task.FromResult(!examActive&&header.Visible!=StudentShell&&Bounds==before),"restored after collection");
    UpdateExam(300);
    await Wait(()=>Task.FromResult(!examActive&&header.Visible!=StudentShell&&Bounds==before),"offline deadline");
    if(StudentShell){
     await Command("allowExit");
     await Wait(()=>Task.FromResult(CanLeave&&leave.Visible),"teacher permits exit");
     await Command("denyExit");
     await Wait(()=>Task.FromResult(!CanLeave&&!leave.Visible),"teacher revokes exit");
    }
   }else{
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
   }
  }catch(Exception ex){messages.Add(ex.Message);Environment.ExitCode=1;}
  File.WriteAllLines(Path.Combine(AppContext.BaseDirectory,"integration.txt"),messages);connected=false;Close();
 }
}
#endif
