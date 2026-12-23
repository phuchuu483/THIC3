// Known portal homepages only. A provider's separate embed URLs may work.
export function portalName(value){
 if(!value)return '';
 try{
  const u=new URL(value);
  if(u.pathname!=='/'||u.protocol!=='https:')return '';
  switch(u.hostname.replace(/^www\./,'')){
   case 'poki.com':return 'Poki';
   case 'crazygames.com':return 'CrazyGames';
  }
 }catch{}
 return '';
}
