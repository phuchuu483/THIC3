using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Diagnostics;
using System.Windows.Forms;
using System.Drawing;
using System.Security.Cryptography;
using Microsoft.Win32;
using System.Runtime.InteropServices;
using System.Text;

[ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IShellLinkW {
 void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)]StringBuilder path,int size,IntPtr data,uint flags);
 void GetIDList(out IntPtr id);
 void SetIDList(IntPtr id);
 void GetDescription(IntPtr value,int size);
 void SetDescription([MarshalAs(UnmanagedType.LPWStr)]string value);
 void GetWorkingDirectory(IntPtr value,int size);
 void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)]string value);
 void GetArguments([Out,MarshalAs(UnmanagedType.LPWStr)]StringBuilder value,int size);
 void SetArguments([MarshalAs(UnmanagedType.LPWStr)]string value);
 void GetHotkey(out short key);
 void SetHotkey(short key);
 void GetShowCmd(out int command);
 void SetShowCmd(int command);
 void GetIconLocation(IntPtr path,int size,out int index);
 void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)]string path,int index);
 void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)]string path,uint reserved);
 void Resolve(IntPtr window,uint flags);
 void SetPath([MarshalAs(UnmanagedType.LPWStr)]string path);
}

partial class StudentSetup : Form {
 const string Title="Lumi Agent • Học sinh";
 const string StudentLink="Lumi Agent - Học sinh.lnk";
 readonly Button install=new Button{Text="Cài đặt và mở",Width=144,Height=40};
 readonly ComboBox mode=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList};
 readonly Label note=new Label{AutoSize=false};
 static Stream Payload(){return typeof(StudentSetup).Assembly.GetManifestResourceStream("student.zip");}
 static bool HasDesktop(){
  string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"dotnet","shared","Microsoft.WindowsDesktop.App");
  return Directory.Exists(path)&&Directory.GetDirectories(path,"8.0.*").Any(d=>File.Exists(Path.Combine(d,"System.Windows.Forms.dll")));
 }
 static bool HasWeb(bool machine=false){
  const string sub=@"\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
  foreach(var root in new[]{@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node",@"HKEY_CURRENT_USER\SOFTWARE"}){
   if(machine&&root.StartsWith("HKEY_CURRENT_USER"))continue;
   Version version;
   if(Version.TryParse(Registry.GetValue(root+sub,"pv",null) as string,out version)&&version.Major>=120)return true;
  }
  return false;
 }
 static void Prerequisite(string file,string args){
  using(var process=Process.Start(new ProcessStartInfo(file,args){UseShellExecute=true})){
   process.WaitForExit();
   if(process.ExitCode!=0&&process.ExitCode!=3010)throw new Exception("Không cài được "+Path.GetFileName(file)+" ("+process.ExitCode+")");
  }
 }
 static ProcessStartInfo Agent(string dir,bool lan){
  return new ProcessStartInfo(Path.Combine(dir,"LumiAgent.exe"),lan?"--student-shell --room":"--student-shell"){
   WorkingDirectory=dir,UseShellExecute=false
  };
 }
 static string ReadLink(string path,out string args){
  var type=Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046"));
  var link=(IShellLinkW)Activator.CreateInstance(type);
  ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Load(path,0);
  var target=new StringBuilder(1024);var flags=new StringBuilder(256);
  link.GetPath(target,target.Capacity,IntPtr.Zero,0);link.GetArguments(flags,flags.Capacity);
  args=flags.ToString();
  return target.ToString();
 }
 static void Shortcut(string desktop,string dir,bool lan,bool kiosk=false,bool startup=false,bool manual=false){
  string path=Path.Combine(desktop,manual?DesktopFile:startup?StartupFile:kiosk?AssignedAccess.Link:StudentLink);
  var type=Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046"));
  var link=(IShellLinkW)Activator.CreateInstance(type);
  var launch=Agent(dir,lan);
  string exe=launch.FileName;
  string args=launch.Arguments;
  if(kiosk)args+=" --kiosk";
  if(startup)args+=StartupArgs;
  if(manual)args+=ManualArgs;
  link.SetPath(exe);link.SetWorkingDirectory(dir);link.SetArguments(args);
  link.SetIconLocation(Path.Combine(dir,"Lumi.ico"),0);
  link.SetDescription("Mở Lumi Agent dành cho học sinh");
  string temp=Path.Combine(desktop,".lumi-"+Guid.NewGuid().ToString("N")+".lnk");
  try{
   ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(temp,true);
   string flags;
   if(!String.Equals(ReadLink(temp,out flags),exe,StringComparison.OrdinalIgnoreCase)||flags!=args)
    throw new Exception("Không tạo được biểu tượng Desktop.");
   if(File.Exists(path)){
    if(!StudentCleanup.Ordinary(path))throw new IOException("Không thể thay lối tắt chuyển hướng.");
    File.Replace(temp,path,null);
   }else File.Move(temp,path);
  }finally{if(File.Exists(temp))File.Delete(temp);}
 }
 static void RemoveOldLinks(string root,string desktop){
  foreach(string path in Directory.GetFiles(desktop,"*.lnk")){
   if(StudentCleanup.Same(path,Path.Combine(desktop,StudentLink)))continue;
   try{
    if(!StudentCleanup.Ordinary(path))continue;
    string args;
    var target=ReadLink(path,out args);
    if(StudentCleanup.StudentTarget(root,target)&&
       (args==""||args=="--room"||args=="--student-shell"||args=="--student-shell --room"))File.Delete(path);
   }catch(COMException){}catch(IOException){}catch(UnauthorizedAccessException){}catch(ArgumentException){}
  }
 }
 static void Activate(string root,string desktop,string dir,bool lan,bool test){
  Shortcut(desktop,dir,lan);
  var marker=Path.Combine(root,StudentCleanup.Marker);
  var temp=Path.Combine(root,"install-"+Guid.NewGuid().ToString("N")+".tmp");
  File.WriteAllText(temp,Path.GetFileName(dir));
  if(File.Exists(marker))File.Replace(temp,marker,null);
  else File.Move(temp,marker);
  RemoveOldLinks(root,desktop);
  if(!test){
   System.Threading.Mutex running;
   if(System.Threading.Mutex.TryOpenExisting(@"Local\LumiStudentLAN",out running)){
    running.Dispose();return;
   }
  }
  StudentCleanup.Sweep(root,dir,BuildInfo.Release,true);
 }
 static string Install(string root,string desktop,bool lan,bool test,Action<string> report){
  report("Đang kiểm tra bộ cài…");
  using(var stream=Payload())using(var sha=SHA256.Create()){
   if(BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","")!=BuildInfo.Hash)throw new InvalidDataException("Bộ cài không còn nguyên vẹn.");
  }
  bool machine=desktop==null;
  bool net=!HasDesktop(),web=!HasWeb(machine);
  if(!test&&web){
   using(var stream=Payload())using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
    if(zip.GetEntry("webview.exe")==null)
     throw new Exception("Máy thiếu WebView2 Runtime 120 trở lên. Hãy chạy bản đầy đủ Lumi-Agent-Student-Setup-x64.exe.");
   }
  }
  Directory.CreateDirectory(root);
  if(!StudentCleanup.Ordinary(root))throw new IOException("Thư mục Lumi bị chuyển hướng.");
  string dir=Path.Combine(root,"app-"+BuildInfo.Hash.Substring(0,12));
  string stage=Path.Combine(root,"stage-"+Guid.NewGuid().ToString("N"));
  Directory.CreateDirectory(stage);
  using(var stream=Payload())using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
   foreach(var entry in zip.Entries){
    if(entry.FullName!=entry.Name||entry.Name.Contains(":"))throw new InvalidDataException();
    bool runtime=entry.Name=="desktop.exe"||entry.Name=="webview.exe";
    if(runtime){
     if(test||!(entry.Name=="desktop.exe"?net:web))continue;
     report(entry.Name=="desktop.exe"?"Đang cài .NET Desktop 8…":"Đang cài Microsoft WebView2…");
     string file=Path.Combine(Path.GetTempPath(),"Lumi-"+Guid.NewGuid().ToString("N")+".exe");
     entry.ExtractToFile(file);
     try{Prerequisite(file,entry.Name=="desktop.exe"?"/install /passive /norestart":"/silent /install");}
     finally{File.Delete(file);}
    }else entry.ExtractToFile(Path.Combine(stage,entry.Name));
   }
  }
  if(!test&&(!HasDesktop()||!HasWeb(machine)))throw new Exception("Chưa xác nhận được .NET Desktop 8 hoặc WebView2. Hãy khởi động lại Windows rồi chạy lại bộ cài.");
  foreach(var name in new[]{"LumiAgent.exe","LumiAgent.dll","Lumi.ico","WebView2Loader.dll","Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","node.exe","room.mjs","client.mjs","server.crt","laptop.txt","discovery.mjs"})
   if(!File.Exists(Path.Combine(stage,name)))throw new InvalidDataException(name);
  report("Đang tạo biểu tượng trên Desktop…");
  if(Directory.Exists(dir))dir+="-"+Guid.NewGuid().ToString("N");
  Directory.Move(stage,dir);
  if(!machine){
   report("Đang thay biểu tượng và dọn phiên bản Lumi cũ…");
   Activate(root,desktop,dir,lan,test);
  }
  return dir;
 }
 internal string VerifiedLaunch;
 StudentSetup(bool resume,bool advanced,string testRoot=null){
  Text=Title;StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;
  MaximizeBox=false;MinimizeBox=false;BackColor=Color.White;
  Font=new Font("Segoe UI",10);AutoScaleMode=AutoScaleMode.Dpi;ClientSize=new Size(540,302);
  Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  var heading=new Label{Text="Cài đặt Lumi Agent",Font=new Font("Segoe UI",18,FontStyle.Bold),ForeColor=Color.FromArgb(12,70,156)};
  heading.SetBounds(28,20,490,50);Controls.Add(heading);
  mode.Items.AddRange(new object[]{"Phòng máy LAN • Tài khoản Windows hiện tại","Dùng địa chỉ máy chủ và mã máy",
   "Khôi phục Windows và cài Lumi LAN","Khôi phục Desktop • Kiosk bản cũ","Xóa tài khoản HocSinh cũ…"});
  mode.SetBounds(30,86,480,36);Controls.Add(mode);
  note.SetBounds(30,133,480,98);Controls.Add(note);
  install.Location=new Point(366,241);install.BackColor=Color.FromArgb(0,93,207);install.ForeColor=Color.White;install.FlatStyle=FlatStyle.Flat;Controls.Add(install);
  string[] descriptions={
   "Tạo biểu tượng Lumi trên Desktop hiện tại. Có thể dùng Alt + Tab. Giáo viên thấy số lần và thời điểm rời Lumi. Không tạo tài khoản hoặc bật tự đăng nhập.",
   "Cài Lumi cho tài khoản Windows hiện tại và nhập mã máy do giáo viên cấp.",
   "Tắt Autologon và Startup cũ. Nếu đang dùng HocSinh, đăng xuất rồi mở Lumi - Hoàn tất cài đặt trên Desktop tài khoản ban đầu. Xác nhận trước khi xóa HocSinh.",
   "Chỉ dùng nếu đã bật Assigned Access hoặc Shell Launcher. Gỡ cấu hình kiosk cũ của Lumi.",
   "Chỉ dùng sau khi đã đăng xuất HocSinh, vào tài khoản Windows ban đầu và sao lưu dữ liệu. Cần xác nhận riêng trước khi xóa."
  };
  mode.SelectedIndexChanged+=delegate{
   int index=mode.SelectedIndex;
   note.Text=descriptions[index];
   install.Text=index<2?"Cài đặt và mở":index==4?"Kiểm tra":"Khôi phục";
  };
  bool studentSession=IsStudent(Environment.UserName,Environment.UserDomainName,Environment.MachineName);
  bool legacy=testRoot==null&&(File.Exists(StartupPath)||File.Exists(ResumePath)||File.Exists(LegacyDesktop)||
   !String.IsNullOrEmpty(Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Lumi\StudentKiosk","Profile","") as string));
  mode.SelectedIndex=resume||legacy?2:0;
  bool automatic=!resume&&!advanced&&!legacy;
  var progress=new ProgressBar{Style=ProgressBarStyle.Marquee,MarqueeAnimationSpeed=30,Visible=automatic};
  progress.SetBounds(30,100,480,12);Controls.Add(progress);
  if(automatic){
   mode.Visible=install.Visible=ControlBox=false;
   ClientSize=new Size(540,230);
   note.Text="Đang chuẩn bị cài Lumi Agent cho tài khoản Windows hiện tại…";
  }
  if(testRoot!=null){ShowInTaskbar=false;Opacity=0;}
  EventHandler begin=async delegate{
   int index=mode.SelectedIndex;
   bool lan=index==0||index==2;
   install.Enabled=mode.Enabled=ControlBox=false;
   try{
    if(index==2&&studentSession){
     note.Text="Đang khôi phục đăng nhập Windows…";
     if(await System.Threading.Tasks.Task.Run(()=>RunRecovery(2))==0){Close();return;}
     note.Text=descriptions[index];install.Enabled=mode.Enabled=ControlBox=true;return;
    }
    if(index>2){
     if(index==4&&studentSession)throw new Exception("Hãy đăng xuất khỏi HocSinh và đăng nhập tài khoản Windows ban đầu.");
     note.Text="Đang kiểm tra cấu hình cũ…";
     var code=await System.Threading.Tasks.Task.Run(()=>RunRecovery(index));
     if(code==0){Close();return;}
     else note.Text=descriptions[index];
     install.Enabled=mode.Enabled=ControlBox=true;
     return;
    }
    if(testRoot==null&&studentSession&&File.Exists(StartupPath))throw new Exception("Chọn khôi phục Windows trước khi cài lại.");
    string root=testRoot??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","LumiStudent");
    string desktop=testRoot??Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
    var dir=await System.Threading.Tasks.Task.Run(()=>Install(root,desktop,lan,testRoot!=null,msg=>BeginInvoke(new Action(()=>note.Text=msg))));
    if(testRoot!=null){
     if(automatic&&Agent(dir,lan).Arguments=="--student-shell --room")VerifiedLaunch=dir;
     Close();return;
    }
    if(index==2){
     note.Text="Đã cài Lumi LAN. Đang kiểm tra tài khoản cũ…";
     if(await System.Threading.Tasks.Task.Run(()=>RunRecovery(5))!=0){
      note.Text="Đã cài Lumi LAN. Chưa hoàn tất khôi phục Windows. Kiểm tra thông báo rồi thử lại.";
      install.Enabled=mode.Enabled=ControlBox=true;return;
     }
    }
    System.Threading.Mutex running;
    if(System.Threading.Mutex.TryOpenExisting(@"Local\LumiStudentLAN",out running)){
     running.Dispose();
     if(!automatic)MessageBox.Show("Đã cập nhật biểu tượng Desktop. Lumi Agent đang chạy. Khi kết thúc phiên, hãy mở lại từ Desktop để dùng bản mới.",Title);
    }else{
     note.Text="Đã cài đặt. Đang mở Lumi Agent…";
     using(var agent=Process.Start(Agent(dir,lan))){
      if(agent==null)throw new Exception("Đã cài đặt. Hãy mở Lumi Agent từ Desktop.");
     }
    }
    Close();
   }catch(Exception ex){
    if(testRoot!=null){Close();return;}
    progress.Visible=false;ClientSize=new Size(540,302);
    mode.Visible=install.Visible=true;
    note.Text=ex.Message;install.Enabled=mode.Enabled=ControlBox=true;
   }
  };
  install.Click+=begin;
  if(automatic||(resume&&!studentSession))Shown+=begin;
 }
 [STAThread] static int Main(string[] args){
  if(args.Length==1&&args[0]=="--startup-restore")return RestoreStartup(false);
  if(args.Length==1&&args[0]=="--finish-restore")return RestoreStartup(true);
  if(args.Length==1&&args[0]=="--remove-legacy-student")return RemoveLegacyStudent();
  if(args.Length==2&&args[0]=="--verify-autologon")return VerifyAutologon(args[1]);
  if(args.Length==1&&args[0]=="--kiosk-restore")return ConfigureKiosk(true);
  if(args.Length==1&&args[0]=="--verify"){
   try{
    var root=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verify-học-sinh-"+Guid.NewGuid().ToString("N"));
    Application.EnableVisualStyles();
    var old=Path.Combine(root,"app-"+BuildInfo.Hash.Substring(0,12));
    var previous=Path.Combine(root,"release-1000000000");
    var locked=Path.Combine(root,"stage-"+Guid.NewGuid().ToString("N"));
    var newer=Path.Combine(root,"release-9999999999");
    var other=Path.Combine(root,"MyFiles");
    foreach(var folder in new[]{old,previous,locked,newer,other}){
     Directory.CreateDirectory(folder);
     File.WriteAllText(Path.Combine(folder,"LumiAgent.exe"),"test");
     File.WriteAllText(Path.Combine(folder,"LumiAgent.dll"),"test");
    }
    File.WriteAllText(Path.Combine(root,"trial-1000000000"),"ready");
    File.WriteAllText(Path.Combine(root,"station.dat"),"keep");
    Shortcut(root,old,true);
    var duplicate=Path.Combine(root,"Lumi Agent - Copy.lnk");
    File.Copy(Path.Combine(root,StudentLink),duplicate);
    Shortcut(root,other,true);
    var foreign=Path.Combine(root,"Lumi - unrelated.lnk");
    File.Move(Path.Combine(root,StudentLink),foreign);
    Shortcut(root,previous,true);
    var check=new StudentSetup(false,false,root);
    using(File.Open(Path.Combine(locked,"LumiAgent.dll"),FileMode.Open,FileAccess.Read,FileShare.None))
     Application.Run(check);
    var dir=check.VerifiedLaunch;
    if(dir==null)throw new InvalidDataException("Automatic install did not finish");
    if(Directory.Exists(old)||Directory.Exists(previous)||File.Exists(duplicate)||File.Exists(Path.Combine(root,"trial-1000000000"))||
       !File.Exists(foreign)||!File.Exists(Path.Combine(other,"LumiAgent.exe"))||
       !File.Exists(Path.Combine(newer,"LumiAgent.exe"))||File.ReadAllText(Path.Combine(root,"station.dat"))!="keep"||
       !File.Exists(Path.Combine(locked,"LumiAgent.exe")))throw new InvalidDataException("Upgrade cleanup scope");
    StudentCleanup.Sweep(root,dir,BuildInfo.Release,true);
    if(Directory.Exists(locked))throw new InvalidDataException("Deferred cleanup");
    string autoArgs;
    if(ReadLink(Path.Combine(root,"Lumi Agent - Học sinh.lnk"),out autoArgs)!=Path.Combine(dir,"LumiAgent.exe")||autoArgs!="--student-shell --room")
     throw new InvalidDataException("Automatic LAN shortcut");
    CheckKioskRules();
    CheckStartup(root,dir);
    AssignedAccess.Verify(dir);
    Shortcut(root,dir,true,true);
    var launch=Agent(dir,true);
    if(launch.Arguments!="--student-shell --room"||!File.Exists(launch.FileName)||launch.WorkingDirectory!=dir)throw new InvalidDataException("LAN launch");
    if(!File.ReadAllLines(Path.Combine(dir,"laptop.txt")).Any(ip=>ip.StartsWith("192.168.1.")))throw new InvalidDataException("LAN fallback");
    Shortcut(root,dir,false);
    Shortcut(root,dir,true);
    string flags;
    string target=ReadLink(Path.Combine(root,"Lumi Agent - Học sinh.lnk"),out flags);
    if(target!=launch.FileName||flags!="--student-shell --room")throw new InvalidDataException("Current profile shortcut");
    return 0;
   }catch(Exception ex){File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verify-error.txt"),ex.ToString());return 1;}
  }
  Application.EnableVisualStyles();
  bool first;
  using(var single=new System.Threading.Mutex(false,@"Local\LumiStudentInstaller",out first)){
   if(!first)return 0;
   Application.Run(new StudentSetup(args.Length==1&&args[0]=="--resume-lan",args.Length!=0||(Control.ModifierKeys&Keys.Shift)!=0));
  }
  return 0;
 }
}
