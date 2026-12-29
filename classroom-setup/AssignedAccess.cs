using System;
using System.IO;
using System.Linq;
#if POLICY_HELPER
using Microsoft.Management.Infrastructure;
#endif
using System.Net;
using System.Security.Principal;
using System.Xml.Linq;
using Microsoft.Win32;

// Windows creates and manages the standard kiosk account and its password.
static class AssignedAccess {
 internal const string StudentDisplayName="Học sinh";
 internal const string Link="Lumi Student Kiosk.lnk";
 const string Id="{8509BEE6-D40F-48C3-B17A-709183EF12BE}";
 const string LinkPath=@"%ALLUSERSPROFILE%\Microsoft\Windows\Start Menu\Programs\"+Link;
 static readonly XNamespace A="http://schemas.microsoft.com/AssignedAccess/2017/config",
  Rs="http://schemas.microsoft.com/AssignedAccess/201810/config",V5="http://schemas.microsoft.com/AssignedAccess/2022/config";
 internal static bool Pro(string edition){
  return edition=="Professional"||edition=="ProfessionalN"||edition=="ProfessionalEducation"||edition=="ProfessionalEducationN"
   ||edition=="ProfessionalWorkstation"||edition=="ProfessionalWorkstationN";
 }
 internal static int Build(){
  return Convert.ToInt32(Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion","CurrentBuildNumber","0"));
 }
 static XElement Start(bool win11){
  if(win11)return new XElement(V5+"StartPins",new XCData("{\"pinnedList\":[{\"desktopAppLink\":\""+LinkPath.Replace("\\","\\\\")+"\"}]}"));
  return new XElement(A+"StartLayout",new XCData(
   @"<LayoutModificationTemplate xmlns=""http://schemas.microsoft.com/Start/2014/LayoutModification"" xmlns:defaultlayout=""http://schemas.microsoft.com/Start/2014/FullDefaultLayout"" xmlns:start=""http://schemas.microsoft.com/Start/2014/StartLayout"" Version=""1"">
    <LayoutOptions StartTileGroupCellWidth=""6""/><DefaultLayoutOverride><StartLayoutCollection>
    <defaultlayout:StartLayout GroupCellWidth=""6""><start:Group Name=""Lumi"">
    <start:DesktopApplicationTile Size=""2x2"" Column=""0"" Row=""0"" DesktopApplicationLinkPath="""+LinkPath+@"""/>
    </start:Group></defaultlayout:StartLayout></StartLayoutCollection></DefaultLayoutOverride></LayoutModificationTemplate>"));
 }
 internal static string Xml(string dir,string[] webViews,bool win11){
  if(webViews.Length==0)throw new InvalidDataException("WebView2");
  var allowed=new XElement(A+"AllowedApps",
   new XElement(A+"App",new XAttribute("DesktopAppPath",Path.Combine(dir,"LumiAgent.exe")),
    new XAttribute(Rs+"AutoLaunch",true),new XAttribute(Rs+"AutoLaunchArguments","--student-shell --room --kiosk")),
   new XElement(A+"App",new XAttribute("DesktopAppPath",Path.Combine(dir,"node.exe"))),
   webViews.Select(file=>new XElement(A+"App",new XAttribute("DesktopAppPath",file))));
  return new XElement(A+"AssignedAccessConfiguration",new XAttribute(XNamespace.Xmlns+"rs5",Rs),
   win11?new XAttribute(XNamespace.Xmlns+"v5",V5):null,
   new XElement(A+"Profiles",new XElement(A+"Profile",new XAttribute("Id",Id),
    new XElement(A+"AllAppsList",allowed),Start(win11),new XElement(A+"Taskbar",new XAttribute("ShowTaskbar",false)))),
   new XElement(A+"Configs",new XElement(A+"Config",new XElement(A+"AutoLogonAccount",new XAttribute(Rs+"DisplayName",StudentDisplayName)),
    new XElement(A+"DefaultProfile",new XAttribute("Id",Id))))).ToString(SaveOptions.DisableFormatting);
 }
 static string[] WebViews(){
  return new[]{Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.ProgramFiles}
   .Select(folder=>Path.Combine(Environment.GetFolderPath(folder),@"Microsoft\EdgeWebView\Application"))
   .Where(Directory.Exists).SelectMany(folder=>Directory.GetDirectories(folder))
   .Where(d=>{Version v;return Version.TryParse(Path.GetFileName(d),out v)&&v.Major>=120;})
   .Select(d=>Path.Combine(d,"msedgewebview2.exe")).Where(File.Exists).Distinct().OrderBy(x=>x).ToArray();
 }
 static string Decode(string raw){
  if(String.IsNullOrWhiteSpace(raw))return "";
  return XElement.Parse(raw.TrimStart().StartsWith("<")?raw:WebUtility.HtmlDecode(raw)).ToString(SaveOptions.DisableFormatting);
 }
 static bool Owned(string xml,string saved){
  return !String.IsNullOrEmpty(saved)&&xml==saved&&(string)XElement.Parse(xml).Element(A+"Profiles").Element(A+"Profile").Attribute("Id")==Id;
 }
 static bool Match(string parent,string instance){
  return string.Equals((parent??"").TrimEnd('/'),"./Vendor/MSFT",StringComparison.OrdinalIgnoreCase)
   &&string.Equals(instance,"AssignedAccess",StringComparison.OrdinalIgnoreCase);
 }
 internal const string Diagnostic="AssignedAccess-error.txt";
 internal static void Verify(string dir){
  if(!Match("./Vendor/MSFT/","AssignedAccess")||!Match("./Vendor/MSFT","AssignedAccess")
   ||Match("./Vendor/MSFT/Other","AssignedAccess")||Match("./Vendor/MSFT/","Other")||Match(null,null))
   throw new InvalidDataException("MDM AssignedAccess instance");
  foreach(bool win11 in new[]{false,true}){
   string xml=Xml(dir,new[]{@"C:\Program Files (x86)\Microsoft\EdgeWebView\Application\130.0.0.0\msedgewebview2.exe"},win11);
   var doc=XElement.Parse(xml);
   var app=doc.Descendants(A+"App").Single(e=>(bool?)e.Attribute(Rs+"AutoLaunch")==true);
   if((string)app.Attribute("DesktopAppPath")!=Path.Combine(dir,"LumiAgent.exe")||
     (string)app.Attribute(Rs+"AutoLaunchArguments")!="--student-shell --room --kiosk"||
     doc.Descendants(A+"Account").Any()||doc.Descendants(A+"App").Count()!=3||
     (string)doc.Descendants(A+"AutoLogonAccount").Single().Attribute(Rs+"DisplayName")!=StudentDisplayName||
     (bool)doc.Descendants(A+"Taskbar").Single().Attribute("ShowTaskbar")||!Owned(Decode(WebUtility.HtmlEncode(xml)),xml)||
     Owned(xml.Replace(StudentDisplayName,"Other"),xml)||Owned(xml,""))throw new InvalidDataException("Assigned Access profile");
   var legacy=new XElement(doc);
   legacy.Descendants(A+"AutoLogonAccount").Single().ReplaceWith(new XElement(A+"Account",@".\HocSinh"));
   string previous=legacy.ToString(SaveOptions.DisableFormatting);
   if(!Owned(Decode(WebUtility.HtmlEncode(previous)),previous)||Owned(previous,xml))throw new InvalidDataException("Kiosk upgrade");
   if(win11)doc.Descendants(V5+"StartPins").Single();
   else XElement.Parse(doc.Descendants(A+"StartLayout").Single().Value);
   File.WriteAllText(Path.Combine(dir,win11?"test-win11.xml":"test-win10.xml"),xml);
  }
 }
#if POLICY_HELPER
 const string Namespace=@"root\cimv2\mdm\dmmap",ClassName="MDM_AssignedAccess";
 static string attempts="";
 static string Value(CimInstance instance,string name){
  var prop=instance.CimInstanceProperties[name];
  if(prop==null&&name!="ShellLauncher")throw new InvalidDataException(name);
  return prop==null?null:prop.Value as string;
 }
 static CimInstance SelectPolicy(System.Collections.Generic.IEnumerable<CimInstance> instances){
  CimInstance result=null;
  foreach(var item in instances){
   if(!Match(Value(item,"ParentID"),Value(item,"InstanceID"))){item.Dispose();continue;}
   if(result!=null){result.Dispose();item.Dispose();throw new InvalidDataException("Multiple instances");}
   result=item;
  }
  return result;
 }
 static CimInstance Key(string parent){
  var key=new CimInstance(ClassName,Namespace);
  key.CimInstanceProperties.Add(CimProperty.Create("ParentID",parent,CimFlags.Key));
  key.CimInstanceProperties.Add(CimProperty.Create("InstanceID","AssignedAccess",CimFlags.Key));
  return key;
 }
 static CimInstance ReadPolicy(CimSession session){
  return ReadPolicy(delegate(int i){
   if(i==0)return SelectPolicy(session.EnumerateInstances(Namespace,ClassName));
   // ShellLauncher is not supported on Pro. Limit the query to Assigned Access.
   if(i==1)return SelectPolicy(session.QueryInstances(Namespace,"WQL","SELECT ParentID,InstanceID,Configuration,KioskModeApp FROM "+ClassName));
   using(var key=Key(i==2?"./Vendor/MSFT/":"./Vendor/MSFT")){
    return session.GetInstance(Namespace,key);
   }
  });
 }
 static CimInstance ReadPolicy(Func<int,CimInstance> read){
  // Use the local MI client behind Get-CimInstance. Some provider versions
  // fail enumeration but support a direct lookup using the two CSP keys.
  attempts="";
  for(int i=0;i<4;i++){
   try{
    var result=read(i);
    if(result!=null){
     if(!Match(Value(result,"ParentID"),Value(result,"InstanceID")))throw new InvalidDataException("Unexpected instance");
     Value(result,"Configuration");
     Value(result,"KioskModeApp");
     return result;
    }
    attempts+=" "+(i+1)+"=empty";
   }catch(CimException e){
    attempts+=" "+(i+1)+"="+e.NativeErrorCode;
    if(i==3||e.NativeErrorCode==NativeErrorCode.AccessDenied||e.NativeErrorCode==NativeErrorCode.InvalidNamespace||
       e.NativeErrorCode==NativeErrorCode.InvalidClass)throw;
   }
  }
  return null;
 }
 static int VerifyCim(){
  for(int success=0;success<4;success++){
   int count=0;
   using(var result=ReadPolicy(delegate(int i){
    count++;
    if(i<success)throw new CimException("Simulated provider failure");
    var item=Key(i==3?"./Vendor/MSFT":"./Vendor/MSFT/");
    item.CimInstanceProperties.Add(CimProperty.Create("Configuration","",CimFlags.None));
    item.CimInstanceProperties.Add(CimProperty.Create("KioskModeApp","",CimFlags.None));
    return SelectPolicy(new[]{item});
   })){
    if(result==null||count!=success+1||Value(result,"ShellLauncher")!=null)return 1;
   }
  }
  try{ReadPolicy(delegate(int i){throw new CimException("Unavailable");});return 2;}
  catch(CimException){return attempts.Contains("4=")?0:3;}
 }
 static void WritePolicy(CimSession session,CimInstance policy,string value){
  policy.CimInstanceProperties["Configuration"].Value=value;
  using(var response=session.ModifyInstance(Namespace,policy)){}
 }
 static string Diagnostics(){
  string info="";
  foreach(var service in new[]{"Winmgmt","AssignedAccessManagerSvc","dmwappushservice","AppIDSvc"}){
   try{
    var start=Registry.GetValue(@"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\"+service,"Start",null);
    if(start==null||Convert.ToInt32(start)==4)info+="\n"+service+(start==null?" không tìm thấy":" bị vô hiệu hóa");
   }catch(Exception){}
  }
  try{
   if(Convert.ToInt32(Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System","EnableLUA",1))==0)
    info+="\nUAC đang tắt";
  }catch(Exception){}
  return info;
 }
 static void Report(string stage,Exception error){
  try{
   var cim=error as CimException;
   var hr=error.HResult;
   // No XML, usernames, machine tokens or provider-supplied messages.
   string detail=stage+" · "+error.GetType().Name+" · 0x"+hr.ToString("X8");
   if(cim!=null)detail+=" · CIM "+cim.NativeErrorCode;
   try{detail+=" · Windows build "+Build();}catch(Exception){}
   if(attempts.Length>0)detail+="\nCIM:"+attempts;
   detail+=Diagnostics();
   File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,Diagnostic),detail);
  }catch(Exception){ /* Installer still has the exit code. */ }
 }
 static int Main(string[] args){
  if(args.Length==1&&args[0]=="--verify-cim")return VerifyCim();
  if(!WindowsIdentity.GetCurrent().IsSystem||args.Length!=1||args[0]!="restore")return 10;
  string stage="Kiểm tra thư mục cài đặt";
  try{
   var root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Lumi Student Kiosk");
   var dir=new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory);
   if(dir.Parent==null||!dir.Parent.FullName.Equals(root,StringComparison.OrdinalIgnoreCase))return 10;
   string next="";
   stage="Mở phiên CIM cục bộ";
   using(var session=CimSession.Create(null)){
   stage="Đọc MDM_AssignedAccess qua CIM";
   using(var policy=ReadPolicy(session)){
    if(policy==null)return 16;
    stage="Đọc cấu hình kiosk hiện tại";
    string raw=Value(policy,"Configuration"),old=Decode(raw);
    if(!String.IsNullOrWhiteSpace(Value(policy,"KioskModeApp"))||!String.IsNullOrWhiteSpace(Value(policy,"ShellLauncher")))return 12;
    stage="Kiểm tra đăng ký kiosk Lumi";
    using(var state=Registry.LocalMachine.CreateSubKey(@"SOFTWARE\Lumi\StudentKiosk")){
    if(old!=""&&!Owned(old,state.GetValue("Profile") as string))return 12;
    if(old==next){state.SetValue("Profile","");return 0;}
    try{
     stage="Gỡ chính sách kiosk";
     WritePolicy(session,policy,null);
     stage="Xác minh chính sách vừa ghi";
     using(var check=ReadPolicy(session)){
      if(check==null||Decode(Value(check,"Configuration"))!=next)throw new InvalidDataException();
     }
     stage="Lưu đăng ký kiosk Lumi";
     state.SetValue("Profile",next);
    }catch(Exception error){
     Report(stage,error);
     try{
      using(var check=ReadPolicy(session)){
       if(check==null)return 14;
       var current=Decode(Value(check,"Configuration"));
       if(current==old)return 13;
       if(current!=next)return 14;
       WritePolicy(session,check,raw);
      }
      using(var restored=ReadPolicy(session))return restored!=null&&Decode(Value(restored,"Configuration"))==old?13:14;
     }catch(Exception){return 14;}
    }
    }
   }
   }
   return 0;
  }catch(Exception error){Report(stage,error);return 15;}
 }
#endif
}
