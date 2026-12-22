const frame=document.querySelector('iframe');
window.addEventListener('message',event=>{
 if(parent===window||event.source!==parent||event.origin!==location.origin)return;
 const {html,url}=event.data||{};
 if(typeof html==='string')frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; form-action 'none'; base-uri 'none'">`+html;
 else if(typeof url==='string'&&url.startsWith('https://'))frame.src=url;
});
