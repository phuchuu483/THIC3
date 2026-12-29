using System;
using System.Diagnostics;
using System.DirectoryServices.AccountManagement;
using System.IO;
using System.Management;
using System.Security.Principal;
using System.Windows.Forms;
using Microsoft.Win32;

partial class StudentSetup {
 static readonly string KioskRoot=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Lumi Student Kiosk");
 static int RunRecovery(int index){
  var option=index==2?"--startup-restore":index==3?"--kiosk-restore":index==5?"--finish-restore":"--remove-legacy-student";
  using(var child=Process.Start(new ProcessStartInfo(Application.ExecutablePath,option){
   UseShellExecute=true,Verb="runas",WorkingDirectory=Environment.SystemDirectory
  })){
   child.WaitForExit();
   return child.ExitCode;
  }
 }
 static bool Supported(string edition){
  switch(edition){
   case "Education":case "EducationN":case "Enterprise":case "EnterpriseN":
   case "EnterpriseS":case "EnterpriseSN":case "IoTEnterprise":case "IoTEnterpriseS":return true;
   default:return false;
  }
 }
 static string StudentSid(bool remove){
  using(var machine=new PrincipalContext(ContextType.Machine,Environment.MachineName))
  using(var user=UserPrincipal.FindByIdentity(machine,IdentityType.SamAccountName,"HocSinh")){
   if(user==null||user.Sid==null)throw new Exception("Không tìm thấy tài khoản Windows cục bộ HocSinh. Cần tài khoản học sinh chuẩn riêng.");
   if(!remove){
    using(var admins=GroupPrincipal.FindByIdentity(machine,IdentityType.Sid,"S-1-5-32-544"))
    using(var users=GroupPrincipal.FindByIdentity(machine,IdentityType.Sid,"S-1-5-32-545")){
     if(user.Enabled!=true||admins==null||users==null||user.IsMemberOf(admins)||!user.IsMemberOf(users)
        ||user.Sid.Equals(WindowsIdentity.GetCurrent().User)||user.Sid.Value.EndsWith("-500"))
      throw new Exception("HocSinh phải là tài khoản chuẩn đang bật, không có quyền quản trị.");
    }
   }
   return user.Sid.Value;
  }
 }
 static bool HasStudent(){
  using(var machine=new PrincipalContext(ContextType.Machine,Environment.MachineName))
  using(var existing=UserPrincipal.FindByIdentity(machine,IdentityType.SamAccountName,"HocSinh"))return existing!=null;
 }
 static int RemoveLegacyStudent(){
  try{
   if(!new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))
    throw new Exception("Cần quyền quản trị.");
   if(!HasStudent()){MessageBox.Show("Máy này không có tài khoản cục bộ HocSinh.",Title);return 0;}
   if(File.Exists(StartupPath)||LogonState()==1||!String.IsNullOrEmpty(Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Lumi\StudentKiosk","Profile","") as string))
    throw new Exception("Hãy khôi phục Windows và tắt đăng nhập tự động của HocSinh trước.");
   string sid=StudentSid(false);
   using(var query=new ManagementObjectSearcher("SELECT Loaded FROM Win32_UserProfile WHERE SID='"+sid+"'"))
   using(var profiles=query.Get()){
    foreach(ManagementObject profile in profiles)if(!Object.Equals(profile["Loaded"],false))
     throw new Exception("Phiên HocSinh vẫn hoạt động. Hãy đăng xuất hẳn rồi thử lại.");
   }
   if(MessageBox.Show("Xóa tài khoản cục bộ "+Environment.MachineName+@"\HocSinh"+"?\n\nChỉ chọn Có nếu đây là tài khoản phụ của Lumi, bạn đã thử đăng nhập tài khoản Windows ban đầu và đã sao lưu dữ liệu. Thư mục hồ sơ vẫn còn nhưng có thể mất quyền truy cập dữ liệu mã hóa. Không thể hoàn tác.\n\nChọn Không để giữ tài khoản.",Title,MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return 0;
   using(var machine=new PrincipalContext(ContextType.Machine,Environment.MachineName))
   using(var user=UserPrincipal.FindByIdentity(machine,IdentityType.Sid,sid)){
    if(user==null||StudentSid(false)!=sid)throw new Exception("Tài khoản đã thay đổi. Dừng xóa.");
    user.Delete();
   }
   MessageBox.Show("Đã xóa tài khoản phụ HocSinh. Setup giữ nguyên thư mục hồ sơ.",Title);
   return 0;
  }catch(Exception ex){MessageBox.Show(ex.Message,Title);return 1;}
 }
 static ManagementClass Provider(){
  var c=new ManagementClass(@"\\.\root\standardcimv2\embedded:WESL_UserSetting");
  try{c.Get();return c;}
  catch(ManagementException e){
   c.Dispose();
   if(e.ErrorCode==ManagementStatus.InvalidNamespace||e.ErrorCode==ManagementStatus.InvalidClass)return null;
   throw;
  }
 }
 static ManagementBaseObject Call(ManagementClass c,string method,params object[] fields){
  using(var input=c.GetMethodParameters(method)){
   for(int i=0;i<fields.Length;i+=2)input[(string)fields[i]]=fields[i+1];
   var result=c.InvokeMethod(method,input,null);
   uint code=unchecked((uint)Convert.ToInt64(result["ReturnValue"]));
   if(code==0)return result;
   result.Dispose();
   if(method=="GetCustomShell"&&(code==0x80070490||code==0x80041002||code==0x80070002))return null;
   throw new Exception(method+" 0x"+code.ToString("X8"));
  }
 }
 static string CurrentShell(ManagementClass c,string sid){
  try{
   using(var result=Call(c,"GetCustomShell","Sid",sid))return result==null?null:result["Shell"] as string;
  }catch(ManagementException e){if(e.ErrorCode==ManagementStatus.NotFound)return null;throw;}
 }
 static string Shell(string dir){
  return "\""+Path.Combine(dir,"LumiAgent.exe")+"\" --student-shell --room --kiosk";
 }
 static bool OwnShell(string value){
  if(String.IsNullOrEmpty(value)||!value.StartsWith("\""+KioskRoot+"\\",StringComparison.OrdinalIgnoreCase))return false;
  int end=value.IndexOf('"',1);
  if(end<0)return false;
  string dir=Path.GetDirectoryName(value.Substring(1,end-1));
  return Path.GetDirectoryName(dir)==KioskRoot&&value==Shell(dir);
 }
 static void SetShell(ManagementClass c,string sid,string shell){
  if(String.IsNullOrEmpty(shell))Call(c,"RemoveCustomShell","Sid",sid).Dispose();
  else Call(c,"SetCustomShell","Sid",sid,"Shell",shell,"DefaultAction",3).Dispose();
 }
 // The device-wide MDM Bridge provider requires LocalSystem. Run only our
 // embedded profile helper on demand, with no logon or scheduled triggers.
 static int RemoveLegacyPolicy(string dir){
  const string file="LumiAssignedAccess.exe";
  var helper=Path.Combine(dir,file);
  using(var source=typeof(StudentSetup).Assembly.GetManifestResourceStream(file))
  using(var output=File.Open(helper,FileMode.CreateNew,FileAccess.Write,FileShare.None))source.CopyTo(output);
  dynamic scheduler=Activator.CreateInstance(Type.GetTypeFromProgID("Schedule.Service",true));
  scheduler.Connect();
  dynamic folder=scheduler.GetFolder(@"\");
  dynamic task=scheduler.NewTask(0);
  task.RegistrationInfo.Description="Lumi • Khôi phục Desktop sau khi gỡ kiosk cũ";
  task.Principal.UserId="SYSTEM";
  task.Principal.LogonType=5;
  task.Settings.DisallowStartIfOnBatteries=false;
  task.Settings.StopIfGoingOnBatteries=false;
  task.Settings.ExecutionTimeLimit="PT2M";
  dynamic action=task.Actions.Create(0);
  action.Path=helper;
  action.WorkingDirectory=Environment.SystemDirectory;
  action.Arguments="restore";
  string name="Lumi Assigned Access "+Guid.NewGuid().ToString("N");
  dynamic registered=folder.RegisterTaskDefinition(name,task,2,"SYSTEM",null,5,null);
  try{
   registered.Run(null);
   var clock=Stopwatch.StartNew();
   while(clock.Elapsed.TotalSeconds<125){
    System.Threading.Thread.Sleep(350);
    dynamic status=folder.GetTask(name);
    int result=status.LastTaskResult;
    if(status.State==3&&result!=0x41303&&result!=0x41301)return result;
   }
   throw new Exception("Hết thời gian chờ Windows. Cần kiểm tra trạng thái Assigned Access trước khi đăng nhập HocSinh.");
  }finally{folder.DeleteTask(name,0);}
 }
 static string RestoreProKiosk(){
  var dir=Directory.CreateDirectory(Path.Combine(KioskRoot,"restore-"+Guid.NewGuid().ToString("N"))).FullName;
  var menu=Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms);
  string link=Path.Combine(menu,AssignedAccess.Link);
  int code=RemoveLegacyPolicy(dir);
  string detail="\nMã Lumi "+code;
  string diagnostic=Path.Combine(dir,AssignedAccess.Diagnostic);
  if(code!=0&&File.Exists(diagnostic))detail+="\n"+File.ReadAllText(diagnostic);
  switch(code){
   case 0:break;
   case 10:throw new Exception("Kiểm tra quyền tác vụ cài đặt và các tệp Lumi trong Program Files."+detail);
   case 11:throw new Exception("Không tìm thấy WebView2 Runtime toàn máy. Hãy cập nhật WebView2 rồi cài lại.");
   case 12:throw new Exception("Đã có chính sách Assigned Access khác. Lumi giữ nguyên chính sách đó.");
   case 13:throw new Exception("Chưa áp dụng được cấu hình. Đã xác nhận chính sách trước đó vẫn còn."+detail);
   case 14:throw new Exception("Chưa xác minh được khôi phục. Giữ phiên quản trị và kiểm tra Assigned Access trong Windows."+detail);
   case 16:throw new Exception("Windows không trả về thiết lập Assigned Access cho máy này. Kiểm tra phiên bản Windows và MDM Bridge."+detail);
   default:throw new Exception("Chưa xác nhận được Assigned Access. Hãy chụp lại toàn bộ thông báo này."+detail);
  }
  if(File.Exists(link)&&IsLumiLink(link))File.Delete(link);
  return "Đã gỡ Assigned Access của Lumi. Khởi động lại và đăng nhập bằng tài khoản Windows thông thường.";
 }
 static bool IsLumiLink(string path){return AgentTarget(path)!=null;}
 static string AgentTarget(string path){
  string flags;
  string target=ReadLink(path,out flags);
  return OwnShell("\""+target+"\" "+flags)?target:null;
 }
 static string ApplyKiosk(bool remove){
  if(!new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))
   throw new Exception("Cần chạy bằng quyền quản trị Windows.");
  string edition=Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion","EditionID","") as string;
  if(Directory.Exists(KioskRoot)&&(File.GetAttributes(KioskRoot)&FileAttributes.ReparsePoint)!=0)
   throw new Exception("Thư mục cài đặt không hợp lệ.");
  if(AssignedAccess.Pro(edition))return RestoreProKiosk();
  string sid=StudentSid(true);
  using(var c=Provider()){
   if(c==null)return "Shell Launcher chưa được bật.";
   string previous=CurrentShell(c,sid);
   if(!String.IsNullOrEmpty(previous)&&!OwnShell(previous))throw new Exception("HocSinh có cấu hình kiosk khác. Lumi giữ nguyên cấu hình đó.");
   if(!String.IsNullOrEmpty(previous))SetShell(c,sid,null);
   if(!String.IsNullOrEmpty(CurrentShell(c,sid)))throw new Exception("Chưa xác nhận được việc gỡ cấu hình Lumi.");
   return "Đã kiểm tra và gỡ cấu hình kiosk Lumi của HocSinh. Đăng nhập lại để dùng Desktop.";
  }
 }
 static int ConfigureKiosk(bool remove){
  try{
   var result=ApplyKiosk(remove);
   if(result==null)return 20;
   MessageBox.Show(result,Title);
   return 0;
  }catch(Exception e){MessageBox.Show(e.Message,Title,MessageBoxButtons.OK,MessageBoxIcon.Warning);return 1;}
 }
 static void CheckKioskRules(){
  if(!AssignedAccess.Pro("Professional")||!AssignedAccess.Pro("ProfessionalN")||AssignedAccess.Pro("Education")||AssignedAccess.Pro("Core")
   ||!Supported("Education")||!Supported("Enterprise")||Supported("Professional")||Supported("Core")
   ||!OwnShell(Shell(Path.Combine(KioskRoot,"app-test")))||OwnShell(Shell(KioskRoot+"-other"))||OwnShell("explorer.exe"))
   throw new Exception("Kiosk rules");
 }
}
