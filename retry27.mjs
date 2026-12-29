import {flush25} from './lms25.mjs';
export default {async scheduled(event,env,ctx){
 if(env.LUMI27_ENABLED==='1')ctx.waitUntil(flush25(env));
}};
