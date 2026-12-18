// Pages or a proxy may return HTML (including a 200 SPA fallback) during startup.
// Retry reads only. Replaying a login or submission could change state twice.
export async function requestJSON(url:string,options:RequestInit={},send:typeof fetch=fetch){
  const headers=new Headers(options.headers);
  headers.set('Accept','application/json');
  const init:RequestInit={...options,headers,cache:'no-store'};
  const read=(options.method??'GET').toUpperCase()==='GET';
  for(let attempt=0;;attempt++){
    const target=attempt?url+(url.includes('?')?'&':'?')+'_retry='+Date.now():url;
    const response=await send(target,init);
    const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if(type==='application/json'||type?.endsWith('+json')){
      try{
        const data:unknown=await response.json();
        return {response,data};
      }catch(error){
        if(!(error instanceof SyntaxError))throw error;
      }
    }else{
      await response.body?.cancel().catch(()=>{});
    }
    if(read&&!attempt&&(response.ok||response.status>=500)){
      await new Promise(resolve=>setTimeout(resolve,500+Math.random()*500));
      continue;
    }
    const message=response.status===429?'Hệ thống đang bận. Vui lòng thử lại sau.':
      read?'Chưa tải được dữ liệu từ Lumi. Vui lòng thử lại.':
        'Lumi chưa xác nhận thao tác. Hãy kiểm tra lại trước khi gửi lần nữa.';
    throw Object.assign(new Error(message),{status:response.ok?502:response.status});
  }
}
