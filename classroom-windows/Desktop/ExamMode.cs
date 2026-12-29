namespace LumiDesktop;

sealed partial class Desktop {
 bool examActive;
 long examDeadline;
 Rectangle previousBounds;
 FormWindowState previousState;
 FormBorderStyle previousBorder;
 Size previousMinimum;

 void UpdateExam(int remainingMs){
  if(remainingMs==0){EndExam();return;}
  // Refresh on each room poll, including extensions. Never wait indefinitely
  // for a release message if the network disappears.
  examDeadline=Environment.TickCount64+Math.Min(remainingMs,180*60*1000);
  if(examActive)return;
  examActive=true;
  requested=null;
  StopGame();
  var screen=Screen.FromControl(this).Bounds;
  previousState=WindowState;
  previousBounds=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
  previousBorder=FormBorderStyle;
  previousMinimum=MinimumSize;
  SuspendLayout();
  header.Visible=false;
  WindowState=FormWindowState.Normal;
  MinimumSize=Size.Empty;
  FormBorderStyle=FormBorderStyle.None;
  Bounds=screen;
  ResumeLayout(true);
  Activate();
  school?.Focus();
 }

 void EndExam(){
  if(!examActive)return;
  examActive=false;
  SuspendLayout();
  WindowState=FormWindowState.Normal;
  FormBorderStyle=previousBorder;
  MinimumSize=previousMinimum;
  Bounds=previousBounds;
  if(StudentShell)RefreshStudentWindow();
  else header.Visible=true;
  if(previousState==FormWindowState.Maximized)WindowState=previousState;
  ResumeLayout(true);
  school?.Focus();
 }
}
