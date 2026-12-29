using System.Net.Http.Json;
using System.Drawing.Imaging;
using Microsoft.Web.WebView2.Core;

namespace LumiDesktop;
sealed partial class Desktop {
 readonly FlowLayoutPanel shareBar=new(){Dock=DockStyle.Top,AutoSize=true,Visible=false,Padding=new Padding(6),BackColor=Color.AliceBlue};
 readonly Label shareNote=new(){AutoSize=true,Margin=new Padding(10,12,10,6),ForeColor=Ink};
 readonly Button allowView=ActionButton("Chia sẻ"),stopView=ActionButton("Từ chối");
 readonly System.Windows.Forms.Timer shareTimer=new(){Interval=350};
 string? viewKey;
 bool sharing,sending;
 record ViewReply(bool Active);

 void ConfigureSharing(){
  Controls.Add(shareBar);
  shareBar.Controls.AddRange([shareNote,allowView,stopView]);
  allowView.Click+=(_,_)=>{
   if(viewKey==null)return;
   sharing=true;allowView.Visible=false;stopView.Text="Dừng chia sẻ";
   shareBar.BackColor=Color.LemonChiffon;
   shareNote.Text="Đang chia sẻ cửa sổ Lumi với giáo viên";
   shareTimer.Start();
  };
  stopView.Click+=async (_,_)=>{
   var key=viewKey;
   SetViewRequest(null);
   if(key!=null)await SendView(key,"stopped",null);
  };
  shareTimer.Tick+=async (_,_)=>await ShareFrame();
  FormClosed+=(_,_)=>shareTimer.Dispose();
 }
 void SetViewRequest(string? key){
  if(key==viewKey)return;
  shareTimer.Stop();sharing=false;viewKey=key;
  shareBar.Visible=key!=null;
  if(key==null)return;
  shareBar.BackColor=Color.AliceBlue;
  shareNote.Text="Giáo viên muốn xem nội dung học tập trong Lumi. Em có đồng ý chia sẻ không?";
  allowView.Visible=true;stopView.Text="Từ chối";
 }
 async Task SendView(string key,string state,byte[]? image){
  try{
   using var response=await http.PostAsJsonAsync(new Uri(site,"/api/station/view"),new {key,state,image},lifetime.Token);
   response.EnsureSuccessStatusCode();
   var reply=await response.Content.ReadFromJsonAsync<ViewReply>();
   if(!IsDisposed&&viewKey==key&&reply?.Active!=true)SetViewRequest(null);
  }catch(Exception ex)when(ex is HttpRequestException or OperationCanceledException or System.Text.Json.JsonException or ObjectDisposedException){
   if(!IsDisposed&&viewKey==key)SetViewRequest(null);
  }
 }
 // Never capture the Windows desktop. Only a consenting student's school WebView is eligible.
 async Task ShareFrame(){
  if(sending||!sharing||viewKey is not string key||school?.CoreWebView2 is not {} core)return;
  sending=true;
  try{
   const string safePage="!!document.querySelector('.er-student[open],.layout[data-study-page],.focus-stage') && !document.hidden && !document.querySelector('input[type=password],.chat-panel,.layout[data-study-page=profile],dialog[open]:not(.er-student):not(.focus-stage)')";
   bool VisibleSchool()=>!IsDisposed&&sharing&&viewKey==key&&school.Visible&&WindowState!=FormWindowState.Minimized&&
    Uri.TryCreate(core.Source,UriKind.Absolute,out var address)&&address.GetLeftPart(UriPartial.Authority)==site.GetLeftPart(UriPartial.Authority);
   byte[]? image=null;
   if(VisibleSchool()&&await core.ExecuteScriptAsync(safePage)=="true"){
    using var source=new MemoryStream();
    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,source);
    source.Position=0;
    using var frame=Image.FromStream(source);
    foreach(int limit in new[]{1024,768,512}){
     double scale=Math.Min(1d,(double)limit/Math.Max(frame.Width,frame.Height));
     using var resized=new Bitmap(frame,Math.Max(1,(int)(frame.Width*scale)),Math.Max(1,(int)(frame.Height*scale)));
     using var output=new MemoryStream();
     resized.Save(output,ImageFormat.Jpeg);
     // System.Text.Json serializes bytes directly to base64 without escaping '+'.
     if(output.Length<=72000){image=output.ToArray();break;}
    }
    if(!VisibleSchool()||await core.ExecuteScriptAsync(safePage)!="true")image=null;
   }
   if(!sharing||viewKey!=key||IsDisposed)return;
   shareNote.Text=image==null?"Tạm dừng hiển thị • Chỉ chia sẻ nội dung học trong Lumi":"Đang chia sẻ cửa sổ Lumi với giáo viên";
   await SendView(key,image==null?"paused":"sharing",image);
  }catch(Exception ex)when(ex is InvalidOperationException or System.Runtime.InteropServices.COMException or ArgumentException){
   if(!IsDisposed&&viewKey==key)SetViewRequest(null);
  }finally{sending=false;}
 }
}
