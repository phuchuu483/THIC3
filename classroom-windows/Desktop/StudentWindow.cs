namespace LumiDesktop;

sealed partial class Desktop {
 static readonly bool StudentShell=!HostOnly&&Environment.GetCommandLineArgs().Contains("--student-shell");
 readonly Button leave=ActionButton("Thoát Lumi");
 bool exitAllowed;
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
  notice.Visible=true;
 }
 bool CanLeave=>!connected||(!examActive&&exitAllowed);

 // Only handle shortcuts delivered to this window. Windows sign-out and
 // administrator recovery remain available outside the application.
 bool BlocksShortcut(Keys key){
  if(!StudentShell||CanLeave)return false;
  return key is Keys.F11 or Keys.F12 or Keys.BrowserBack or Keys.BrowserForward
   or (Keys.Alt|Keys.F4) or (Keys.Alt|Keys.Space) or (Keys.Alt|Keys.Left) or (Keys.Alt|Keys.Right)
   or (Keys.Control|Keys.W) or (Keys.Control|Keys.F4) or (Keys.Control|Keys.N)
   or (Keys.Control|Keys.T) or (Keys.Control|Keys.Shift|Keys.W) or (Keys.Control|Keys.Shift|Keys.N)
   or (Keys.Control|Keys.L) or (Keys.Control|Keys.Tab) or (Keys.Control|Keys.Shift|Keys.Tab)
   || (examActive&&key==Keys.Escape);
 }
 protected override bool ProcessCmdKey(ref Message msg,Keys keyData)=>
  BlocksShortcut(keyData)||base.ProcessCmdKey(ref msg,keyData);

 void ConfigureStudentWindow(){
  http.DefaultRequestHeaders.Add("X-Lumi-Instance",Guid.NewGuid().ToString("N"));
  ConfigureSharing();
  var dismiss=ActionButton("Đã đọc");
  dismiss.Click+=(_,_)=>notice.Visible=false;
  notice.Controls.AddRange([noticeText,dismiss]);
  Controls.Add(notice);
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
   if(e.CloseReason==CloseReason.UserClosing&&!CanLeave)e.Cancel=true;
  };
 }

 void RefreshStudentWindow(){
  bool allowed=connected&&CanLeave&&!examActive;
  leave.Visible=allowed;
  header.Visible=!examActive&&(allowed||game!=null);
 }
}
