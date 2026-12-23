using System.Text.RegularExpressions;

static class KeyDialog {
 internal static string Normalize(string raw) =>
  Regex.Replace(raw.Trim().Trim('"','\'','“','”'),@"\s","").ToLowerInvariant();

 internal static bool Valid(string value)=>Regex.IsMatch(value,@"\A[a-f0-9]{64}\z");

 public static string? Read(string host){
  string? result=null;
  var thread=new Thread(()=>{
   Application.EnableVisualStyles();
   using var form=new Form{
    Text="Lumi Gateway • Kết nối máy học sinh",ClientSize=new Size(530,262),
    Font=new Font("Segoe UI",10),StartPosition=FormStartPosition.CenterScreen,
    FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false
   };
   var title=new Label{Text="Mã máy • "+host,Bounds=new(22,16,485,32),Font=new Font("Segoe UI",12,FontStyle.Bold)};
   var hint=new Label{Text="Sao chép mã trong Lumi Play → Phòng máy rồi nhấn Ctrl + V.",Bounds=new(22,52,488,32)};
   var box=new TextBox{Bounds=new(22,90,371,32),UseSystemPasswordChar=true};
   var paste=new Button{Text="Dán mã",Bounds=new(402,87,104,34)};
   var info=new Label{Bounds=new(22,132,486,55)};
   var submit=new Button{Text="Kết nối",Bounds=new(352,200,154,42),BackColor=Color.RoyalBlue,ForeColor=Color.White,FlatStyle=FlatStyle.Flat};
   var cancel=new Button{Text="Hủy",Bounds=new(224,200,112,42),DialogResult=DialogResult.Cancel};
   void RefreshCount(){
    var key=Normalize(box.Text);
    submit.Enabled=Valid(key);
    info.ForeColor=submit.Enabled?Color.DarkGreen:Color.Firebrick;
    info.Text=$"{key.Length}/64 ký tự • "+(submit.Enabled?"Đúng định dạng. Bấm Kết nối để xác thực.":
     Regex.IsMatch(key,"[^a-f0-9]")?"Mã chỉ gồm 0–9, a–f. Hãy sao chép lại.":"Cần đúng 64 ký tự. Bạn có thể dán lại mã.");
   }
   box.TextChanged+=(_,_)=>RefreshCount();
   paste.Click+=(_,_)=>{
    try{box.Text=Clipboard.GetText();RefreshCount();}
    catch(System.Runtime.InteropServices.ExternalException){info.Text="Không đọc được bộ nhớ tạm. Thử Ctrl + V.";}
    box.Focus();box.SelectAll();
   };
   submit.Click+=(_,_)=>{var key=Normalize(box.Text);if(Valid(key)){result=key;box.Clear();form.Close();}};
   form.Controls.AddRange([title,hint,box,paste,info,cancel,submit]);
   form.AcceptButton=submit;form.CancelButton=cancel;
   RefreshCount();form.Shown+=(_,_)=>box.Focus();
#if DEBUG
   if(host=="test.invalid"&&Environment.GetCommandLineArgs().Contains("--test-dialog")){
    form.Shown+=(_,_)=>{
     foreach(string bad in new[]{"",new string('a',63),new string('a',65),new string('g',64)}){
      box.Text=bad;if(submit.Enabled)throw new InvalidDataException("Bad input accepted");
     }
     box.Text="“ "+new string('A',32)+" "+new string('B',32)+" ”";
     if(!submit.Enabled)throw new InvalidDataException("Valid input rejected");
     submit.PerformClick();
    };
   }
#endif
   form.ShowDialog();
  });
  thread.SetApartmentState(ApartmentState.STA);
  thread.Start();thread.Join();
  return result;
 }
}
