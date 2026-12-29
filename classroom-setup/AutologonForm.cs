using System;
using System.Diagnostics;
using System.Linq;
using System.Security.Cryptography;
using System.Windows.Automation;

// Work only with the verified Sysinternals process started by this installer.
// Never send keystrokes, touch the clipboard, or accept a licence dialog.
internal sealed class AutologonForm {
 readonly int pid;
 readonly AutomationElement login,domain,password,enable;
 static string Label(AutomationElement e){
  return e.Current.Name.Replace("&","").Replace(" ","").TrimEnd(':').ToLowerInvariant();
 }
 AutologonForm(int id,AutomationElement u,AutomationElement d,AutomationElement p,AutomationElement button){
  pid=id;login=u;domain=d;password=p;enable=button;
 }
 static AutologonForm Find(Process process){
  process.Refresh();
  IntPtr handle=process.MainWindowHandle;
  if(handle==IntPtr.Zero)return null;
  var window=AutomationElement.FromHandle(handle);
  if(window.Current.ProcessId!=process.Id||!Label(window).StartsWith("autologon")||!window.Current.IsEnabled)return null;
  var controls=window.FindAll(TreeScope.Descendants,new PropertyCondition(AutomationElement.ProcessIdProperty,process.Id))
   .Cast<AutomationElement>().ToArray();
  var fields=controls.Where(e=>e.Current.ControlType==ControlType.Edit).OrderBy(e=>e.Current.BoundingRectangle.Top).ToArray();
  var buttons=controls.Where(e=>e.Current.ControlType==ControlType.Button&&Label(e)=="enable").ToArray();
  if(fields.Length!=3||buttons.Length!=1||fields[0].Current.IsPassword||fields[1].Current.IsPassword||!fields[2].Current.IsPassword)return null;
  var labels=controls.Where(e=>e.Current.ControlType==ControlType.Text).Select(Label).ToArray();
  if(!labels.Contains("username")||!labels.Contains("domain")||!labels.Contains("password"))return null;
  return new AutologonForm(process.Id,fields[0],fields[1],fields[2],buttons[0]);
 }
 internal static AutologonForm Wait(Process process){
  var time=Stopwatch.StartNew();
  while(!process.HasExited&&time.Elapsed.TotalSeconds<90){
   try{
    var form=Find(process);
    if(form!=null)return form;
   }catch(ElementNotAvailableException){}
   System.Threading.Thread.Sleep(250);
  }
  return null;
 }
 ValuePattern Field(AutomationElement e,bool secret){
  if(e.Current.ProcessId!=pid||e.Current.IsPassword!=secret||!e.Current.IsEnabled)
   throw new InvalidOperationException("Không xác minh được ô nhập trong Microsoft Autologon.");
  return (ValuePattern)e.GetCurrentPattern(ValuePattern.Pattern);
 }
 void CheckAccount(){
  if(Field(login,false).Current.Value!="HocSinh"||Field(domain,false).Current.Value!=Environment.MachineName)
   throw new InvalidOperationException("Sai tài khoản hoặc tên máy. Setup không bật Autologon.");
 }
 internal void FillAccount(){
  Field(login,false).SetValue("HocSinh");
  Field(domain,false).SetValue(Environment.MachineName);
  CheckAccount();
 }
 internal void FillNewPassword(string value){
  CheckAccount();
  Field(password,true).SetValue(value);
 }
 internal void Enable(Process process,Func<bool> configured){
  CheckAccount();
  if(process.Id!=pid||enable.Current.ProcessId!=pid||Label(enable)!="enable"||!enable.Current.IsEnabled)
   throw new InvalidOperationException("Không xác minh được nút Enable.");
  var action=(InvokePattern)enable.GetCurrentPattern(InvokePattern.Pattern);
  var invocation=System.Threading.Tasks.Task.Run(()=>action.Invoke());
  for(int i=0;i<25&&!process.WaitForExit(200);i++){
   if(invocation.IsFaulted)break;
   if(!configured())continue;
   try{AcknowledgeSuccess(process);}catch(ElementNotAvailableException){}
  }
  if(!invocation.IsCompleted&&configured())return;
  if(!invocation.IsCompleted)throw new TimeoutException("Chưa nhận được xác nhận từ Microsoft Autologon. Kiểm tra cửa sổ Autologon.");
  invocation.GetAwaiter().GetResult();
 }
 [System.Runtime.InteropServices.DllImport("user32.dll")]
 static extern IntPtr GetLastActivePopup(IntPtr handle);
 static void AcknowledgeSuccess(Process process){
  if(process.HasExited||process.MainWindowHandle==IntPtr.Zero)return;
  var handle=GetLastActivePopup(process.MainWindowHandle);
  if(handle==IntPtr.Zero)return;
  var window=AutomationElement.FromHandle(handle);
  if(window.Current.ProcessId!=process.Id||!Label(window).StartsWith("autologon")||!window.Current.IsEnabled)return;
   var controls=window.FindAll(TreeScope.Descendants,new PropertyCondition(AutomationElement.ProcessIdProperty,process.Id))
    .Cast<AutomationElement>().ToArray();
   if(!controls.Any(e=>e.Current.ControlType==ControlType.Text&&Label(e).Contains("autologonsuccessfullyconfigured")))return;
   var buttons=controls.Where(e=>e.Current.ControlType==ControlType.Button&&Label(e)=="ok").ToArray();
   if(buttons.Length==1){
    ((InvokePattern)buttons[0].GetCurrentPattern(InvokePattern.Pattern)).Invoke();
   }
 }
 internal static string NewPassword(){
  var bytes=new byte[24];
  using(var rng=RandomNumberGenerator.Create())rng.GetBytes(bytes);
  try{return "aA7!"+Convert.ToBase64String(bytes);}
  finally{Array.Clear(bytes,0,bytes.Length);}
 }
}
