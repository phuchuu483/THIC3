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

class StudentSetup : Form {
 const string Title="Lumi Agent • Học sinh";
 readonly Button install=new Button{Text="Cài đặt",Width=144,Height=40};
 readonly ComboBox mode=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList};
 readonly Label note=new Label{AutoSize=false};
 static Stream Payload(){return typeof(StudentSetup).Assembly.GetManifestResourceStream("student.zip");}
 static bool HasDesktop(){
  string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"dotnet","shared","Microsoft.WindowsDesktop.App");
  return Directory.Exists(path)&&Directory.GetDirectories(path,"8.0.*").Any(d=>File.Exists(Path.Combine(d,"System.Windows.Forms.dll")));
 }
 static bool HasWeb(){
  const string sub=@"\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
  foreach(var root in new[]{@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node",@"HKEY_CURRENT_USER\SOFTWARE"}){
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
 static void Shortcut(string desktop,string dir,bool lan){
  string path=Path.Combine(desktop,"Lumi Agent - Học sinh.lnk");
  var type=Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046"));
  var link=(IShellLinkW)Activator.CreateInstance(type);
  string exe=Path.Combine(dir,"LumiAgent.exe");
  string args=lan?"--student-shell --room":"--student-shell";
  link.SetPath(exe);link.SetWorkingDirectory(dir);link.SetArguments(args);
  link.SetIconLocation(Path.Combine(dir,"Lumi.ico"),0);
  link.SetDescription("Mở Lumi Agent dành cho học sinh");
  ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(path,true);
  var check=(IShellLinkW)Activator.CreateInstance(type);
  ((System.Runtime.InteropServices.ComTypes.IPersistFile)check).Load(path,0);
  var target=new StringBuilder(1024);var flags=new StringBuilder(256);
  check.GetPath(target,target.Capacity,IntPtr.Zero,0);check.GetArguments(flags,flags.Capacity);
  if(!String.Equals(target.ToString(),exe,StringComparison.OrdinalIgnoreCase)||flags.ToString()!=args)
   throw new Exception("Không tạo được biểu tượng Desktop.");
 }
 static void Install(string root,string desktop,bool lan,bool test,Action<string> report){
  report("Đang kiểm tra bộ cài…");
  using(var stream=Payload())using(var sha=SHA256.Create()){
   if(BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","")!=BuildInfo.Hash)throw new InvalidDataException("Bộ cài không còn nguyên vẹn.");
  }
  Directory.CreateDirectory(root);
  string dir=Path.Combine(root,"app-"+BuildInfo.Hash.Substring(0,12));
  string stage=Path.Combine(root,"stage-"+Guid.NewGuid().ToString("N"));
  Directory.CreateDirectory(stage);
  bool net=!HasDesktop(),web=!HasWeb();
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
  if(!test&&(!HasDesktop()||!HasWeb()))throw new Exception("Chưa xác nhận được .NET Desktop 8 hoặc WebView2. Hãy khởi động lại Windows rồi chạy lại bộ cài.");
  foreach(var name in new[]{"LumiAgent.exe","LumiAgent.dll","Lumi.ico","WebView2Loader.dll","Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","node.exe","room.mjs","client.mjs","server.crt","laptop.txt","discovery.mjs"})
   if(!File.Exists(Path.Combine(stage,name)))throw new InvalidDataException(name);
  report("Đang tạo biểu tượng trên Desktop…");
  if(Directory.Exists(dir))dir=stage;
  else Directory.Move(stage,dir);
  Shortcut(desktop,dir,lan);
 }
 StudentSetup(){
  Text=Title;StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;
  MaximizeBox=false;MinimizeBox=false;BackColor=Color.White;
  Font=new Font("Segoe UI",10);AutoScaleMode=AutoScaleMode.Dpi;ClientSize=new Size(540,302);
  Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  var heading=new Label{Text="Cài đặt Lumi Agent",Font=new Font("Segoe UI",18,FontStyle.Bold),ForeColor=Color.FromArgb(12,70,156)};
  heading.SetBounds(28,20,490,50);Controls.Add(heading);
  mode.Items.AddRange(new object[]{"Phòng máy LAN • Tự tìm máy giáo viên","Kết nối bằng địa chỉ máy chủ và mã máy"});
  mode.SelectedIndex=0;mode.SetBounds(30,86,480,36);Controls.Add(mode);
  note.Text="Cài cho tài khoản Windows hiện tại và tạo biểu tượng Desktop. Agent mở toàn màn hình. Sau khi kết nối, giáo viên cấp quyền thoát từ Phòng máy.";
  note.SetBounds(30,136,480,86);Controls.Add(note);
  install.Location=new Point(366,236);install.BackColor=Color.FromArgb(0,93,207);install.ForeColor=Color.White;install.FlatStyle=FlatStyle.Flat;Controls.Add(install);
  install.Click+=async delegate{
   bool lan=mode.SelectedIndex==0;
   install.Enabled=mode.Enabled=ControlBox=false;
   try{
    string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","LumiStudent");
    string desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
    await System.Threading.Tasks.Task.Run(()=>Install(root,desktop,lan,false,msg=>BeginInvoke(new Action(()=>note.Text=msg))));
    MessageBox.Show("Đã tạo biểu tượng Lumi Agent - Học sinh trên Desktop.",Title);Close();
   }catch(Exception ex){note.Text=ex.Message;install.Enabled=mode.Enabled=ControlBox=true;}
  };
 }
 [STAThread] static int Main(string[] args){
  if(args.Length==1&&args[0]=="--verify"){
   try{
    var root=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verify-học-sinh-"+Guid.NewGuid().ToString("N"));
    Install(root,root,true,true,s=>{});
    Shortcut(root,Directory.GetDirectories(root,"app-*").Single(),false);
    return 0;
   }catch(Exception ex){File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verify-error.txt"),ex.ToString());return 1;}
  }
  Application.EnableVisualStyles();Application.Run(new StudentSetup());return 0;
 }
}
