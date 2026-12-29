// Separate test executable. No Windows accounts, registry or Autologon changes.
using System;
using System.Diagnostics;
using System.Windows.Forms;

static class CheckAutologonForm {
 [STAThread] static int Main(string[] args){
  if(args.Length==1){
   var window=new Form{Text="Autologon • Lumi UI test",Width=420,Height=225};
   var fields=new TextBox[3];
   string[] names={"Username:","Domain:","Password:"};
   for(int i=0;i<3;i++){
    window.Controls.Add(new Label{Text=names[i],Left=12,Top=18+35*i,Width=105});
    fields[i]=new TextBox{Top=15+35*i,Left=125,Width=250,UseSystemPasswordChar=i==2};
    window.Controls.Add(fields[i]);
   }
   var enable=new Button{Text="&Enable",Left=120,Top=130};
   int result=3;
   enable.Click+=delegate{
    MessageBox.Show("Autologon successfully configured. TEST ONLY.","Autologon • Lumi UI test");
    result=fields[0].Text=="HocSinh"&&fields[1].Text==Environment.MachineName&&fields[2].Text=="dummy-test-value"?0:4;
    window.Close();
   };
   var timeout=new Timer{Interval=8000};
   timeout.Tick+=delegate{window.Close();};timeout.Start();
   window.Controls.Add(enable);Application.Run(window);
   return result;
  }
  using(var process=Process.Start(new ProcessStartInfo(Application.ExecutablePath,"fixture"){UseShellExecute=false})){
   try{
    var form=AutologonForm.Wait(process);
    if(form==null)return 2;
    form.FillAccount();
    form.FillNewPassword("dummy-test-value");
    form.Enable(process,()=>true);
    process.WaitForExit();
    return process.ExitCode;
   }catch(Exception e){Console.WriteLine(e);return 1;}
  }
 }
}
