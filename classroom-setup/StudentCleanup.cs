using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;

// Compiled into both the .NET Framework installer and the .NET 8 launcher.
// Only direct children of the per-user program directory are eligible.
internal static class StudentCleanup {
 internal const string Marker="current-install.txt";
 static readonly string[] Payload={
  "LumiAgent.exe","LumiAgent.dll","LumiAgent.deps.json","LumiAgent.runtimeconfig.json",
  "Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll",
  "Lumi.ico","client.mjs","room.mjs","discovery.mjs","laptop.txt","server.crt","node.exe","Node-LICENSE.txt","latest.json"
 };
 internal static bool Ordinary(string path){
  return (File.GetAttributes(path)&FileAttributes.ReparsePoint)==0;
 }
 internal static bool Same(string a,string b){
  return String.Equals(Path.GetFullPath(a).TrimEnd('\\'),Path.GetFullPath(b).TrimEnd('\\'),StringComparison.OrdinalIgnoreCase);
 }
 static bool Version(string name){
  return Regex.IsMatch(name,@"\A(?:app-[a-fA-F0-9]{12}(?:-[a-f0-9]{32})?|stage-[a-f0-9]{32}|release-[0-9]{10})\z");
 }
 internal static bool StudentTarget(string root,string target){
  if(String.IsNullOrEmpty(target)||!Path.IsPathRooted(target))return false;
  var file=new FileInfo(target);
  var dir=file.Directory;
  return file.Name.Equals("LumiAgent.exe",StringComparison.OrdinalIgnoreCase)&&dir!=null&&dir.Parent!=null&&
    Same(dir.Parent.FullName,root)&&Version(dir.Name);
 }
 static void RemoveVersion(DirectoryInfo dir){
  if(!Ordinary(dir.FullName))return;
  var entries=dir.GetFileSystemInfos();
  // Never recurse, follow a junction or delete an unrecognized file.
  if(entries.Any(f=>(f.Attributes&FileAttributes.ReparsePoint)!=0))return;
  var files=entries.OfType<FileInfo>().Where(f=>Payload.Contains(f.Name,StringComparer.OrdinalIgnoreCase)).ToArray();
  if(entries.Length!=files.Length)return;
  if(!dir.Name.StartsWith("pending-")&&files.Length>0&&
     !files.Any(f=>f.Name=="LumiAgent.exe"||f.Name=="LumiAgent.dll"||f.Name=="latest.json"))return;
  // A running process may still own a previous version. Retry at next startup.
  foreach(var f in files)using(f.Open(FileMode.Open,FileAccess.Read,FileShare.None)){}
  foreach(var f in files.OrderBy(f=>f.Name=="LumiAgent.exe"?1:0))f.Delete();
  dir.Delete(false);
 }
 internal static void Sweep(string root,string keep,string release,bool launcher){
  try{
   var parent=new DirectoryInfo(root);
   if(!Ordinary(root)||!Regex.IsMatch(release,@"\A[0-9]{10}\z")||
      !StudentTarget(root,Path.Combine(keep,"LumiAgent.exe"))||!Ordinary(keep)||
      !File.Exists(Path.Combine(keep,"LumiAgent.exe")))return;
   if(launcher){
    var marker=Path.Combine(root,Marker);
    if(!File.Exists(marker)||!Ordinary(marker)||File.ReadAllText(marker)!=new DirectoryInfo(keep).Name)return;
   }
   foreach(var dir in parent.GetDirectories()){
    try{
     if(Same(dir.FullName,keep))continue;
     var name=dir.Name;
     bool pending=Regex.IsMatch(name,@"\Apending-[a-f0-9]{32}\z");
     if(!Version(name)&&!pending)continue;
     if(name.StartsWith("release-")){
      if(String.CompareOrdinal(name.Substring(8),release)>0)continue;
     }else if(!launcher)continue;
     RemoveVersion(dir);
    }catch(IOException){}catch(UnauthorizedAccessException){}
   }
   foreach(var file in parent.GetFiles("trial-*")){
    if(Regex.IsMatch(file.Name,@"\Atrial-[0-9]{10}\z")&&String.CompareOrdinal(file.Name.Substring(6),release)<=0&&
       !Directory.Exists(Path.Combine(root,"release-"+file.Name.Substring(6)))&&Ordinary(file.FullName))file.Delete();
   }
  }catch(IOException){}catch(UnauthorizedAccessException){}
 }
}
