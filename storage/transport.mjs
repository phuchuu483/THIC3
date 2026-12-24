export function transport(origin,key){
 if(!/^https:\/\/[a-z0-9.-]+$/.test(origin||'')||!/^[a-f0-9]{64}$/.test(key||''))throw Error('Invalid sync configuration');
 return async(request,route='lumi-sync')=>{
  const res=await fetch(origin+'/api/'+route,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Object.assign(Error('Sync unavailable'),{status:res.status});
  return res.json();
 };
}
