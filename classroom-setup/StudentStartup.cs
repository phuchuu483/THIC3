using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Windows.Forms;
using Microsoft.Win32;
using System.Windows.Automation;

partial class StudentSetup {
 const string StartupFile="Lumi Agent - HocSinh.lnk";
 const string DesktopFile="Lumi Agent - Phòng máy.lnk";
 const string ManualArgs=" --startup --manual";
 const string StartupArgs=" --login --startup";
 static readonly string StartupPath=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonStartup),StartupFile);
 const string MicrosoftZip="https://download.sysinternals.com/files/AutoLogon.zip";
 // SHA-256 of the Microsoft-signed Sysinternals Autologon64.exe v3.11.
 // Never execute a new release until the publisher and file have been verified.
 const string ApprovedTool="1DA6E3271F14C2EC4DC824E0DAC2D7AD9B967247F7F17FF0AEFE4CE28E1F1B89";
 static string Digest(Stream s){
  using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(s)).Replace("-","");
 }
 static byte[] ReadTool(Stream input){
  using(var zip=new ZipArchive(input,ZipArchiveMode.Read)){
   var entry=zip.Entries.SingleOrDefault(e=>e.FullName.Equals("Autologon64.exe",StringComparison.OrdinalIgnoreCase));
   if(entry==null||entry.Length>5000000)throw new InvalidDataException("Thiếu Autologon64.exe trong gói Microsoft.");
   using(var content=entry.Open())using(var buffer=new MemoryStream()){
    content.CopyTo(buffer);
    buffer.Position=0;
    if(Digest(buffer)!=ApprovedTool)throw new InvalidDataException("Bản Autologon khác phiên bản Microsoft đã được kiểm chứng. Setup đã dừng trước khi chạy công cụ.");
    return buffer.ToArray();
   }
  }
 }
 static int VerifyAutologon(string path){
  try{using(var source=File.OpenRead(path))ReadTool(source);return 0;}
  catch(Exception){return 1;}
 }
 static string GetTool(){
  const string file="Autologon64.exe";
  string cache=Path.Combine(KioskRoot,file);
  if(File.Exists(cache)){
   using(var stream=File.OpenRead(cache)){
    if(Digest(stream)==ApprovedTool)return cache;
   }
   throw new InvalidDataException("Autologon64.exe trên máy không khớp bản Microsoft đã kiểm chứng.");
  }
  string local=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"AutoLogon.zip");
  byte[] tool;
  if(File.Exists(local)){
   using(var stream=File.OpenRead(local))tool=ReadTool(stream);
  }else{
   ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
   try{
    using(var client=new WebClient())using(var stream=new MemoryStream(client.DownloadData(MicrosoftZip)))
     tool=ReadTool(stream);
   }catch(WebException){
    throw new Exception("Không tải được Autologon. Đặt tệp AutoLogon.zip chính thức cạnh bộ cài rồi thử lại.\n"+MicrosoftZip);
   }
  }
  using(var stream=File.Open(cache,FileMode.CreateNew,FileAccess.Write,FileShare.None))stream.Write(tool,0,tool.Length);
  return cache;
 }
 static string StartupTarget(string path,string root,bool manual=false){
  if(!File.Exists(path))return null;
  string flags;
  string target=ReadLink(path,out flags);
  if(String.IsNullOrEmpty(target)||!Path.IsPathRooted(target))return null;
  var dir=new FileInfo(target).Directory;
  if(dir==null||dir.Parent==null||!dir.Parent.FullName.Equals(root,StringComparison.OrdinalIgnoreCase))return null;
  var launch=Agent(dir.FullName,true);
  return launch.FileName.Equals(target,StringComparison.OrdinalIgnoreCase)&&launch.Arguments+(manual?ManualArgs:StartupArgs)==flags?target:null;
 }
 static void PublishLink(string dir,string destination,string root,bool manual){
  var staged=Path.Combine(dir,manual?DesktopFile:StartupFile);
  if(File.Exists(destination)&&StartupTarget(destination,root,manual)==null)
   throw new Exception("Có lối tắt khác cùng tên. Setup giữ nguyên "+destination);
  Shortcut(dir,dir,true,false,!manual,manual);
  File.Copy(staged,destination,true);
  if(!String.Equals(StartupTarget(destination,root,manual),Path.Combine(dir,"LumiAgent.exe"),StringComparison.OrdinalIgnoreCase))
   throw new Exception("Không xác nhận được lối tắt "+destination);
 }
 static bool IsStudent(string name,string domain,string computer){
  return String.Equals(name,"HocSinh",StringComparison.OrdinalIgnoreCase)&&
   (domain=="."||String.Equals(domain,computer,StringComparison.OrdinalIgnoreCase));
 }
 // Read only the enabled flag and account name. Sysinternals owns the password.
 static int LogonState(){
  using(var key=Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon")){
   if(key==null)throw new Exception("Không đọc được trạng thái đăng nhập Windows.");
   if(Convert.ToString(key.GetValue("AutoAdminLogon"))!="1")return 0;
   return IsStudent(key.GetValue("DefaultUserName") as string,key.GetValue("DefaultDomainName") as string,Environment.MachineName)?1:2;
  }
 }
 static readonly string PublicDesktop=Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
 static readonly string LegacyDesktop=Path.Combine(PublicDesktop,DesktopFile);
 static readonly string ResumePath=Path.Combine(PublicDesktop,"Lumi - Hoàn tất cài đặt.lnk");
 const string ResumeArgs="--resume-lan";
 static bool IsResume(string path,string root){
  if(!File.Exists(path))return false;
  string flags;
  var file=ReadLink(path,out flags);
  return flags==ResumeArgs&&String.Equals(Path.GetDirectoryName(file),root,StringComparison.OrdinalIgnoreCase)
   &&System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(file),@"^LumiResume-[0-9a-f]{32}\.exe$");
 }
 static void PrepareResume(string path,string root){
  if(File.Exists(path)&&!IsResume(path,root))throw new Exception("Lối tắt hoàn tất cài đặt thuộc ứng dụng khác.");
  string file=Path.Combine(root,"LumiResume-"+Guid.NewGuid().ToString("N")+".exe");
  File.Copy(Application.ExecutablePath,file,false);
  var link=(IShellLinkW)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046")));
  link.SetPath(file);link.SetWorkingDirectory(root);link.SetArguments(ResumeArgs);
  ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(path,true);
  string flags;
  if(!IsResume(path,root)||ReadLink(path,out flags)!=file)throw new Exception("Không tạo được lối tắt hoàn tất cài đặt.");
 }
 static void DisableStudentLogon(){
  var tool=GetTool();
  if(LogonState()!=1)return;
  using(var p=Process.Start(new ProcessStartInfo(tool){WorkingDirectory=KioskRoot,UseShellExecute=false})){
   // Only invoke Disable in the pinned Microsoft utility. Leave any other dialogs to the operator.
   var timer=Stopwatch.StartNew();
   while(!p.WaitForExit(200)&&timer.Elapsed.TotalSeconds<10){
    p.Refresh();
    if(p.MainWindowHandle==IntPtr.Zero)continue;
    try{
     var window=AutomationElement.FromHandle(p.MainWindowHandle);
     if(window.Current.ProcessId!=p.Id||!window.Current.Name.StartsWith("Autologon",StringComparison.OrdinalIgnoreCase))continue;
     var buttons=window.FindAll(TreeScope.Descendants,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button))
      .Cast<AutomationElement>().Where(b=>b.Current.ProcessId==p.Id&&b.Current.IsEnabled&&b.Current.Name.Replace("&","")=="Disable").ToArray();
     if(buttons.Length!=1||LogonState()!=1)continue;
     ((InvokePattern)buttons[0].GetCurrentPattern(InvokePattern.Pattern)).Invoke();
     break;
    }catch(System.Runtime.InteropServices.COMException){break;}
     catch(ElementNotAvailableException){break;}
   }
   if(!p.WaitForExit(1200)){
    if(LogonState()==1)MessageBox.Show("Bấm Disable trong Microsoft Autologon rồi đóng công cụ để tiếp tục.",Title);
    else p.CloseMainWindow();
    p.WaitForExit();
   }
  }
  if(LogonState()!=0)throw new Exception("Chưa tắt Autologon. Các lối tắt cũ vẫn được giữ.");
 }
 static int RestoreStartup(bool finish){
  try{
   if(!new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))
    throw new Exception("Cần quyền quản trị Windows.");
   var existing=StartupTarget(StartupPath,KioskRoot);
   string desktop=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory),DesktopFile);
   var oldDesktop=StartupTarget(desktop,KioskRoot,true);
   bool pending=IsResume(ResumePath,KioskRoot);
   if(existing==null&&oldDesktop==null&&!pending)throw new Exception("Không tìm thấy cấu hình Lumi cũ. Dùng chế độ Phòng máy LAN để cài cho tài khoản hiện tại.");
   if(!Directory.Exists(KioskRoot)||(File.GetAttributes(KioskRoot)&FileAttributes.ReparsePoint)!=0)
    throw new Exception("Thư mục Lumi cũ không hợp lệ.");
   if(!String.IsNullOrEmpty(Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Lumi\StudentKiosk","Profile","") as string))
    throw new Exception("Hãy khôi phục Desktop cho kiosk cũ trước.");
   if(!finish)PrepareResume(ResumePath,KioskRoot);
   if(LogonState()==1)DisableStudentLogon();
   if(existing!=null&&StartupTarget(StartupPath,KioskRoot)==existing)File.Delete(StartupPath);
   if(oldDesktop!=null&&StartupTarget(desktop,KioskRoot,true)==oldDesktop)File.Delete(desktop);
   if(finish){
    if(HasStudent()&&RemoveLegacyStudent()!=0)return 1;
    if(IsResume(ResumePath,KioskRoot))File.Delete(ResumePath);
    return 0;
   }
   MessageBox.Show("Đã gỡ Startup cũ. Lưu công việc và đăng xuất hẳn HocSinh. Đăng nhập tài khoản Windows ban đầu rồi mở “Lumi - Hoàn tất cài đặt” trên Desktop để cài Lumi và xác nhận xóa HocSinh.",Title);
   return 0;
  }catch(Exception ex){MessageBox.Show(ex.Message,Title,MessageBoxButtons.OK,MessageBoxIcon.Warning);return 1;}
 }
 static void CheckStartup(string root,string dir){
  var resume=Path.Combine(root,"resume.lnk");
  PrepareResume(resume,root);
  if(!IsResume(resume,root)||IsResume(resume,dir))throw new InvalidDataException("Resume link");
  var desktop=Path.Combine(root,DesktopFile);
  PublishLink(dir,desktop,root,true);
  PublishLink(dir,desktop,root,true);
  if(StartupTarget(desktop,root,true)!=Path.Combine(dir,"LumiAgent.exe")||StartupTarget(desktop,root)!=null)
   throw new InvalidDataException("Desktop verification failed");
  var link=Path.Combine(root,StartupFile);
  PublishLink(dir,link,root,false);
  if(StartupTarget(link,root)!=Path.Combine(dir,"LumiAgent.exe")||StartupTarget(link,dir)!=null||
     !IsStudent("HocSinh","LAB","lab")||IsStudent("Administrator","LAB","LAB")||IsStudent("HocSinh","OTHER","LAB"))
   throw new InvalidDataException("Startup verification failed");
 }
}
