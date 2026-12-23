using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Text;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;
using System.DirectoryServices.AccountManagement;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Security.Cryptography;
using System.Threading.Tasks;
using Microsoft.Win32;

internal sealed class Setup : Form {
 const string NameOfApp="Lumi Classroom Pilot";
 static string Folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),NameOfApp);
 static string MenuDir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms),NameOfApp);
 static string Shortcut=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory),"Lumi - Hoc sinh.lnk");
 static string[] Names={"GiaoVien","HocSinh"};
 static string[] Groups={"S-1-5-32-544","S-1-5-32-545"};
 readonly string[] passwords={Password(),Password()};
 readonly bool[] missing=new bool[2];
 readonly TextBox[] fields=new TextBox[2];
 readonly CheckBox show=new CheckBox(),saved=new CheckBox();
 readonly Label message=new Label();
 readonly Button run=new Button();
 readonly ProgressBar progress=new ProgressBar();
 bool busy;
 static Color Ink=Color.FromArgb(19,44,85);
 static string Password(){
  // 24 independently random characters, including each required class.
  const string alphabet="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%+-";
  using(var rng=RandomNumberGenerator.Create()){
   var b=new byte[24];
   while(true){
    rng.GetBytes(b);
    var value=new string(b.Select(n=>alphabet[n%alphabet.Length]).ToArray());
    if(value.Any(char.IsUpper)&&value.Any(char.IsLower)&&value.Any(char.IsDigit)&&value.Any(c=>!char.IsLetterOrDigit(c)))return value;
   }
  }
 }
 static string Sha(Stream s){using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(s)).Replace("-","");}
 static Stream Payload(){
  var s=typeof(Setup).Assembly.GetManifestResourceStream("pilot.zip");
  if(s==null||Sha(s)!=BuildInfo.Hash)throw new InvalidDataException("Gói cài đặt không toàn vẹn.");
  s.Position=0;return s;
 }
 static void Unpack(string dir){
  using(var s=Payload())using(var zip=new ZipArchive(s,ZipArchiveMode.Read)){
   foreach(var e in zip.Entries){
    var path=Path.GetFullPath(Path.Combine(dir,e.FullName));
    if(!path.StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||e.FullName.Contains(":"))throw new InvalidDataException();
    Directory.CreateDirectory(Path.GetDirectoryName(path));
    using(var input=e.Open())using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write))input.CopyTo(output);
   }
  }
 }
 static bool WebView(){
  var v=Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}","pv",null) as string;
  Version ver;
  return Version.TryParse(v,out ver)&&ver.Major>=120;
 }
 static bool DesktopRuntime(){
  var root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"dotnet\shared");
  return new[]{"Microsoft.NETCore.App","Microsoft.WindowsDesktop.App"}.All(x=>{
   var dir=Path.Combine(root,x);
   return Directory.Exists(dir)&&Directory.GetDirectories(dir,"8.0.*").Any(p=>{Version v;return Version.TryParse(Path.GetFileName(p),out v)&&v.Build>=34;});
  });
 }
 static int Execute(string file,string args){
  using(var p=Process.Start(new ProcessStartInfo(file,args){UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(file)})){
   p.WaitForExit();
   if(p.ExitCode!=0&&p.ExitCode!=3010)throw new Exception(Path.GetFileName(file)+" • Mã lỗi "+p.ExitCode);
   return p.ExitCode;
  }
 }
 static void Link(string path,string target,string args){
  dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  dynamic item=shell.CreateShortcut(path);
  item.TargetPath=target;item.Arguments=args;item.WorkingDirectory=Path.GetDirectoryName(target);item.Save();
 }
 static PrincipalContext Machine(){return new PrincipalContext(ContextType.Machine,Environment.MachineName);}
 static UserPrincipal Lookup(PrincipalContext ctx,int i){return UserPrincipal.FindByIdentity(ctx,IdentityType.SamAccountName,Names[i]);}
 static GroupPrincipal Group(PrincipalContext ctx,int id){
  var g=GroupPrincipal.FindByIdentity(ctx,IdentityType.Sid,Groups[id]);
  if(g==null)throw new Exception("Thiếu nhóm quyền Windows.");
  return g;
 }
 static void ValidateExisting(PrincipalContext ctx,UserPrincipal u,int i){
  using(var admin=Group(ctx,0))using(var users=Group(ctx,1)){
   if(u.Enabled!=true||admin.Members.Contains(u)!=(i==0)||(i==1&&!users.Members.Contains(u)))
    throw new Exception("Tài khoản "+Names[i]+" đang bị khóa hoặc có quyền khác dự kiến. Bộ cài đã dừng để giữ nguyên tài khoản.");
  }
 }
 static DirectorySecurity PrivateDirectory(){
  var acl=new DirectorySecurity();
  acl.SetAccessRuleProtection(true,false);
  foreach(var sid in new[]{"S-1-5-18",Groups[0]})Grant(acl,new SecurityIdentifier(sid),FileSystemRights.FullControl);
  return acl;
 }
 static void Grant(DirectorySecurity acl,SecurityIdentifier who,FileSystemRights rights){
  acl.AddAccessRule(new FileSystemAccessRule(who,rights,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
 }
 static void CheckTarget(){
  if(Directory.Exists(Folder)||File.Exists(Folder)||Directory.Exists(MenuDir)||File.Exists(Shortcut))throw new Exception("Đã có thư mục hoặc lối tắt Lumi. Không ghi đè. Kiểm tra "+Folder);
 }
 void Report(string text,int value){Invoke((Action)(()=>{message.Text=text;progress.Value=value;}));}
 void Install(){
  CheckTarget();
  string stage=Folder+"-"+Guid.NewGuid().ToString("N");
  bool moved=false,menuCreated=false,shortcutCreated=false,restart=false;
  var created=new List<UserPrincipal>();
  using(var ctx=Machine()){
   try{
    Report("Đang kiểm tra và giải nén…",8);
    Directory.CreateDirectory(stage);
    string teacher=Path.Combine(stage,"Teacher"),prereq=Path.Combine(stage,"Prerequisites");
    Directory.CreateDirectory(teacher,PrivateDirectory());Directory.CreateDirectory(prereq,PrivateDirectory());
    Unpack(stage);
    Report("Kiểm tra .NET Desktop 8…",30);
    if(!DesktopRuntime())restart=Execute(Path.Combine(prereq,"desktop.exe"),"/install /quiet /norestart")==3010;
    if(!DesktopRuntime()&&!restart)throw new Exception("Không xác nhận được .NET Desktop 8.");
    Report("Kiểm tra WebView2…",48);
    if(!WebView())restart|=Execute(Path.Combine(prereq,"webview.exe"),"/silent /install")==3010;
    if(!WebView()&&!restart)throw new Exception("Không xác nhận được WebView2 Runtime.");
    Directory.Delete(prereq,true);
    CheckTarget();
    for(int i=0;i<2;i++){
     Report("Đang kiểm tra tài khoản "+Names[i]+"…",65+i*8);
     var u=Lookup(ctx,i);
     if((u==null)!=missing[i])throw new Exception("Danh sách tài khoản đã thay đổi. Mở lại bộ cài.");
     if(u!=null){ValidateExisting(ctx,u,i);continue;}
     u=new UserPrincipal(ctx,Names[i],passwords[i],true);
     u.Description="Lumi Classroom - "+(i==0?"Giáo viên quản trị":"Học sinh tiêu chuẩn");
     u.Save();created.Add(u);
     using(var g=Group(ctx,i)){
      if(!g.Members.Contains(u)){g.Members.Add(u);g.Save();}
     }
     using(var verified=Lookup(ctx,i))ValidateExisting(ctx,verified,i);
    }
    using(var account=Lookup(ctx,0)){
     var acl=PrivateDirectory();Grant(acl,account.Sid,FileSystemRights.ReadAndExecute);
     Directory.SetAccessControl(teacher,acl);
    }
    Report("Tạo lối tắt trên Windows…",90);
    Directory.Move(stage,Folder);moved=true;
    Directory.CreateDirectory(MenuDir);menuCreated=true;
    string agent=Path.Combine(Folder,"LumiAgent.exe");
    Link(Path.Combine(MenuDir,"Lumi - Hoc sinh.lnk"),agent,"--classroom");
    Link(Path.Combine(MenuDir,"Lumi - May chu thu.lnk"),Path.Combine(Folder,@"Teacher\Server\Start-Server.cmd"),"");
    Link(Path.Combine(MenuDir,"Lumi - Gateway.lnk"),Path.Combine(Folder,@"Teacher\Gateway\LumiGateway.exe"),"");
    Link(Path.Combine(MenuDir,"Lumi - Huong dan.lnk"),Path.Combine(Folder,"Guide.txt"),"");
    if(File.Exists(Shortcut))throw new Exception("Đã tồn tại lối tắt học sinh.");
    Link(Shortcut,agent,"--classroom");shortcutCreated=true;
    Report((restart?"Cần khởi động lại máy. ":"Đã cài xong. ")+"Đăng nhập GiaoVien, mở Start → Lumi - May chu thu. Xem Lumi - Huong dan để gán máy.",100);
   }catch(Exception e){
    var failures=new List<string>();
    foreach(var u in created.AsEnumerable().Reverse()){try{u.Delete();}catch{failures.Add(u.SamAccountName);}}
    try{if(shortcutCreated)File.Delete(Shortcut);if(menuCreated)Directory.Delete(MenuDir,true);}catch{failures.Add(MenuDir);}
    var path=moved?Folder:stage;
    try{if(Directory.Exists(path))Directory.Delete(path,true);}catch{failures.Add(path);}
    throw new Exception(e.GetBaseException().Message+(failures.Count>0?"\nCần kiểm tra thủ công: "+string.Join(", ",failures):""));
   }finally{foreach(var u in created)u.Dispose();}
  }
 }
 void Place(Control c,int x,int y,int w,int h){c.SetBounds(x,y,w,h);Controls.Add(c);}
 void Line(string text,int x,int y,int w,int h,float size,bool bold){
  Place(new Label{Text=text,Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=Ink,TextAlign=ContentAlignment.MiddleLeft},x,y,w,h);
 }
 Setup(){
  Text="Lumi Classroom  |  Cài đặt Windows x64";Font=new Font("Segoe UI",10);ForeColor=Ink;BackColor=Color.White;
  AutoScaleMode=AutoScaleMode.Dpi;StartPosition=FormStartPosition.CenterScreen;ClientSize=new Size(710,574);
  FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
  Line("Lumi Classroom",30,14,650,52,23,true);
  Line("Máy học sinh   /   "+Environment.MachineName,32,67,650,30,11,true);
  Line("Cài Lumi Agent, Gateway và máy chủ thử vào Program Files. Tự bổ sung .NET 8 và WebView2 nếu cần. Không thay đổi tường lửa hoặc NetSupport.",32,100,650,58,10,false);
  using(var ctx=Machine()){
   for(int i=0;i<2;i++){
    using(var u=Lookup(ctx,i)){missing[i]=u==null;if(!missing[i])ValidateExisting(ctx,u,i);}
    Line(Names[i]+(i==0?"   ·   Quản trị viên":"   ·   Tiêu chuẩn"),32,164+i*53,275,40,10,true);
    fields[i]=new TextBox{ReadOnly=true,Text=missing[i]?passwords[i]:"Đã có • Giữ nguyên",UseSystemPasswordChar=missing[i],Font=new Font("Consolas",12)};
    Place(fields[i],310,171+i*53,360,36);
   }
  }
  show.Text="Hiện mật khẩu mới để lưu riêng cho máy này";Place(show,32,277,650,32);
  show.CheckedChanged+=delegate{for(int i=0;i<2;i++)fields[i].UseSystemPasswordChar=missing[i]&&!show.Checked;};
  saved.Text=missing.Any(x=>x)?"Tôi đã lưu mật khẩu và đồng ý tạo các tài khoản mới với quyền nêu trên.":"Tôi xác nhận sử dụng hai tài khoản Windows hiện có.";
  Place(saved,32,314,650,50);
  saved.CheckedChanged+=delegate{run.Enabled=saved.Checked;};
  Place(progress,32,378,640,12);Place(message,32,400,640,76);
  message.Text="Mật khẩu ngẫu nhiên chỉ hiện trong lần cài đặt này. Đóng cửa sổ để hủy.";
  run.Text="Cài đặt Lumi";run.Enabled=false;run.BackColor=Color.FromArgb(21,85,194);run.ForeColor=Color.White;run.FlatStyle=FlatStyle.Flat;
  Place(run,446,492,226,52);
  run.Click+=async delegate{
   if(progress.Value==100){Close();return;}
   if(busy)return;
   busy=true;run.Enabled=saved.Enabled=false;show.Checked=false;
   try{await Task.Run((Action)Install);run.Text="Hoàn tất";run.Enabled=true;}
   catch(Exception e){message.Text="Cài đặt dừng. Đóng cửa sổ và kiểm tra thông báo.";MessageBox.Show(e.Message,"Lumi Classroom");}
   finally{busy=false;}
  };
  FormClosing+=(s,e)=>{if(busy)e.Cancel=true;};
 }
 [STAThread]static int Main(string[] args){
  try{
   if(args.SequenceEqual(new[]{"--verify"})){
    using(var s=Payload())using(var zip=new ZipArchive(s,ZipArchiveMode.Read)){
     foreach(var path in new[]{"LumiAgent.exe","Teacher/Gateway/LumiGateway.exe","Teacher/Server/node.exe","Teacher/Server/start.mjs","Prerequisites/webview.exe","Prerequisites/desktop.exe","Guide.txt"})
      if(zip.GetEntry(path)==null)return 2;
    }
    return Enumerable.Range(0,100).Select(x=>Password()).Distinct().Count()==100?0:3;
   }
   Application.EnableVisualStyles();
   var who=new WindowsPrincipal(WindowsIdentity.GetCurrent());
   if(!who.IsInRole(WindowsBuiltInRole.Administrator)){
    var proc=new ProcessStartInfo(Application.ExecutablePath){UseShellExecute=true,Verb="runas"};
    Process.Start(proc);return 0;
   }
   CheckTarget();Application.Run(new Setup());return 0;
  }catch(Exception e){MessageBox.Show(e.GetBaseException().Message,"Lumi Classroom");return 1;}
 }
}
