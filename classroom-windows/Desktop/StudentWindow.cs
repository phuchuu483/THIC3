using System.Net.Http.Json;
namespace LumiDesktop;

sealed partial class Desktop {
 static readonly bool StudentShell=!HostOnly&&Environment.GetCommandLineArgs().Contains("--student-shell");
 readonly Button leave=ActionButton("Thoát Lumi");
 bool exitAllowed;
 bool restarting,checkingRestart;
 string? preparing,continuation=AgentUpdate.Continuation;
 const string PreparePath="/api/station/prepare-restart";
 async Task<string?> PrepareContinuation(){
  var core=school!.CoreWebView2;
  var ready=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
  void Observe(object? sender,Microsoft.Web.WebView2.Core.CoreWebView2WebResourceResponseReceivedEventArgs e){
   if(e.Request.Uri==new Uri(site,PreparePath).AbsoluteUri&&e.Request.Method=="POST")
    ready.TrySetResult(e.Response.StatusCode==200);
  }
  preparing=Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
  core.WebResourceResponseReceived+=Observe;
  try{
   await core.ExecuteScriptAsync("void fetch('/api/station/prepare-restart',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).catch(()=>{})");
   return await ready.Task.WaitAsync(TimeSpan.FromSeconds(6))?preparing:null;
  }catch(TimeoutException){return null;}
  finally{preparing=null;core.WebResourceResponseReceived-=Observe;}
 }
 bool CanRestart()=>StudentShell&&!online&&!checkingLink&&!IsDisposed&&!lifetime.IsCancellationRequested&&connected&&proof!=null&&
  !examActive&&presentationDeadline==0&&coverUntil==0&&viewKey==null&&game==null&&
  departures.Count==0&&!sendingDeparture&&!restarting&&school?.CoreWebView2!=null;
 async Task RestartWhenSafe(){
  if(checkingRestart||AgentUpdate.Pending is not string release)return;
  checkingRestart=true;
  try{
   const string check="window.lumiRestartSafe?.() === true";
   if(await school!.CoreWebView2.ExecuteScriptAsync(check)!="true"||!CanRestart())return;
   if(!await Task.Run(()=>AgentUpdate.Verified(release))||!CanRestart())return;
   var ticket=await PrepareContinuation();
   if(ticket==null||!CanRestart())return;
   var ready=await school!.CoreWebView2.ExecuteScriptAsync(check);
   if(ready!="true"||!CanRestart()||release!=AgentUpdate.Pending)return;
   if(!AgentUpdate.Launch(release,ticket))return;
   restarting=true;
   Close();
  }catch(InvalidOperationException){}catch(System.Runtime.InteropServices.COMException){}
  finally{checkingRestart=false;}
 }
 long presentationDeadline;
 bool resumeGame,restoreNotice;
 void SetPresentation(bool active){
  if(active){
   if(presentationDeadline==0){
    resumeGame=game?.Visible==true;
    restoreNotice=notice.Visible;
    notice.Visible=false;
    if(viewKey is string key){
     SetViewRequest(null);
     _=SendView(key,"stopped",null);
    }
    if(resumeGame)ShowGame(false);
   }
   presentationDeadline=Environment.TickCount64+7000;
  }else if(presentationDeadline!=0){
   presentationDeadline=0;
   notice.Visible=restoreNotice;
   if(resumeGame&&!examActive)ShowGame(true);
  }
  RefreshStudentWindow();
 }
 readonly Label cover=new(){Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,Visible=false,
  Font=new Font("Segoe UI",22,FontStyle.Bold),ForeColor=Color.White};
 long coverUntil;
 void SetScreen(string? mode){
  bool paused=mode is "pause" or "blank";
  coverUntil=paused?Environment.TickCount64+15000:0;
  if(paused){
   cover.BackColor=mode=="blank"?Color.Black:Ink;
   cover.Text=mode=="blank"?"":"Giáo viên đã tạm khóa Lumi\nVui lòng chờ hướng dẫn.";
  }
  if(page.Enabled==paused){
   page.Enabled=!paused;
   page.Visible=!paused;
   cover.Visible=paused;
   if(!paused)(game??school)?.Focus();
  }
 }
 string? lastInstruction;
 readonly FlowLayoutPanel notice=new(){Dock=DockStyle.Top,AutoSize=true,Visible=false,Padding=new Padding(8),BackColor=Color.LightCyan};
 readonly Label noticeText=new(){AutoSize=true,ForeColor=Ink,UseMnemonic=false,Margin=new Padding(10,10,10,6)};
 void ApplyInstruction(Instruction? item){
  if(item==null||item.Key==lastInstruction)return;
  lastInstruction=item.Key;
  if(item.Action=="return"){
   requested=null;
   StopGame();
   school?.Focus();
  }else if(item.Action!="notice"||string.IsNullOrWhiteSpace(item.Text)||item.Text.Length>240)return;
  noticeText.MaximumSize=new Size(Math.Max(200,ClientSize.Width-220),0);
  noticeText.Text="Giáo viên • "+(item.Action=="return"?"Hãy trở lại Lumi để tiếp tục học.":item.Text);
  if(presentationDeadline!=0)restoreNotice=true;
  else notice.Visible=true;
 }
 bool CanLeave=>!connected||(!examActive&&exitAllowed);

 // Only handle shortcuts delivered to this window. Windows sign-out and
 // administrator recovery remain available outside the application.
 bool BlocksShortcut(Keys key){
  if(!StudentShell||CanLeave)return false;
  var code=key&Keys.KeyCode;
  if(code is Keys.F11 or Keys.F12 or Keys.BrowserBack or Keys.BrowserForward)return true;
  if(code==Keys.Escape)return true;
  if((key&Keys.Alt)!=0&&code is Keys.F4 or Keys.Space or Keys.Left or Keys.Right or Keys.Enter)return true;
  return (key&(Keys.Control|Keys.Alt))==Keys.Control&&code is Keys.W or Keys.F4 or Keys.N or Keys.T or Keys.L or Keys.Tab;
 }
 protected override bool ProcessCmdKey(ref Message msg,Keys keyData)=>
  BlocksShortcut(keyData)||base.ProcessCmdKey(ref msg,keyData);

 // A focused child control can turn a shortcut into a window command directly.
 const int WM_SYSCOMMAND=0x0112, SC_SIZE=0xF000, SC_MOVE=0xF010, SC_MINIMIZE=0xF020,
  SC_MAXIMIZE=0xF030, SC_CLOSE=0xF060, SC_RESTORE=0xF120;
 protected override void WndProc(ref Message msg){
  const int WM_ACTIVATEAPP=0x001C;
  if(msg.Msg==WM_ACTIVATEAPP&&StudentShell&&Room&&connected&&!lifetime.IsCancellationRequested)
   TrackActivation(msg.WParam!=IntPtr.Zero);
  if(msg.Msg==WM_SYSCOMMAND&&StudentShell&&!CanLeave){
   var command=msg.WParam.ToInt64()&0xfff0;
   if(command is SC_SIZE or SC_MOVE or SC_MINIMIZE or SC_MAXIMIZE or SC_CLOSE or SC_RESTORE)return;
  }
  base.WndProc(ref msg);
 }

 readonly Queue<(string Id,long Tick)> departures=new();
 bool away,sendingDeparture;
 long retryDeparture;
 void TrackActivation(bool active){
  if(active){away=false;return;}
  if(away)return;
  away=true;
  if(departures.Count<500)departures.Enqueue((Guid.NewGuid().ToString("N"),Environment.TickCount64));
 }
 async Task SendDeparture(long tick){
  if(sendingDeparture||tick<retryDeparture||departures.Count==0)return;
  sendingDeparture=true;
  var item=departures.Peek();
  try{
   long ageMs=Math.Max(0,tick-item.Tick);
   if(ageMs>86400000){departures.Dequeue();return;}
   using var res=await http.PostAsJsonAsync(new Uri(site,"/api/station/departure"),new {eventId=item.Id,ageMs},lifetime.Token);
   if(res.IsSuccessStatusCode)departures.Dequeue();
   else retryDeparture=tick+5000;
  }catch(Exception ex)when(ex is HttpRequestException or OperationCanceledException or ObjectDisposedException){
   retryDeparture=tick+5000;
  }finally{sendingDeparture=false;}
 }

 void ConfigureStudentWindow(){
  http.DefaultRequestHeaders.Add("X-Lumi-Instance",Guid.NewGuid().ToString("N"));
  ConfigureSharing();
  var dismiss=ActionButton("Đã đọc");
  dismiss.Click+=(_,_)=>notice.Visible=false;
  notice.Controls.AddRange([noticeText,dismiss]);
  Controls.Add(notice);
  Controls.Add(cover);
  cover.BringToFront();
  FormBorderStyle=FormBorderStyle.None;
  ControlBox=MinimizeBox=MaximizeBox=false;
  MinimumSize=Size.Empty;
  StartPosition=FormStartPosition.Manual;
  Bounds=Screen.FromPoint(Cursor.Position).Bounds;
  header.Visible=false;
  header.Controls.Add(leave);
  leave.SetBounds(header.Width-136,15,120,42);
  leave.Anchor=AnchorStyles.Top|AnchorStyles.Right;
  leave.Click+=(_,_)=>{if(CanLeave)Close();};
  FormClosing+=(_,e)=>{
   // Only the app's ordinary close request. Windows sign-out and shutdown remain available.
   if(e.CloseReason==CloseReason.UserClosing&&!CanLeave&&!restarting)e.Cancel=true;
  };
 }

 void RefreshStudentWindow(){
  if(presentationDeadline!=0&&Environment.TickCount64>=presentationDeadline){SetPresentation(false);return;}
  if(coverUntil!=0&&Environment.TickCount64>=coverUntil)SetScreen(null);
  bool allowed=connected&&CanLeave&&!examActive;
  leave.Visible=allowed;
  header.Visible=presentationDeadline==0&&!examActive&&(allowed||game!=null);
 }
}
