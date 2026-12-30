declare const __LUMI_STYLES__: {login:string;full:string;shop:string;study:string;admin:string};
const screenStyle=document.querySelector<HTMLLinkElement>('link[data-href^="/style.css"]');
let activeStyle:Promise<void>|undefined;
export function loadStyle(view:keyof typeof __LUMI_STYLES__){
  if(!screenStyle)return Promise.resolve();
  const path=__LUMI_STYLES__[view];
  if(screenStyle.getAttribute('href')===path && activeStyle)return activeStyle;
  activeStyle=new Promise<void>((resolve,reject)=>{
    screenStyle.onload=()=>resolve();
    screenStyle.onerror=()=>{
      if(screenStyle.getAttribute('href')===path)screenStyle.href=screenStyle.dataset.href!;
      else reject(new Error('Không tải được giao diện. Hãy thử lại.'));
    };
    screenStyle.href=path;
  });
  return activeStyle;
}

export const signedView=location.pathname.startsWith('/admin')?'admin':'study';
export const onLanding=location.pathname==='/'||location.pathname==='/index.html';
export const entryStyle=loadStyle(onLanding?'login':signedView);

let storeStyle:Promise<void>|undefined;
export function shopStyle(){
  return storeStyle??=new Promise<void>((resolve,reject)=>{
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href=__LUMI_STYLES__.shop;
    link.onload=()=>resolve();
    link.onerror=()=>{
      link.remove();
      storeStyle=undefined;
      loadStyle('full').then(resolve,reject);
    };
    document.head.append(link);
  });
}
