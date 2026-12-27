export type Field='feed'|'mirror'|'search'|'feedName'|'feedAddress'|'sourceSearch'
declare global {
  interface Window{
    remoteKey?:(action:string,repeat?:number,held?:boolean)=>void
    remoteRelease?:(action:string,cancelled:boolean)=>void
    remoteText?:(field:Field,text:string)=>void
    LivingRoom?:{edit(field:Field,initial:string):void;ready?():void;openDirect?():void}
  }
}

export const keys:Record<string,string>={
  ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',
  Escape:'back',Backspace:'back',ContextMenu:'menu',PageUp:'pageUp',PageDown:'pageDown',
  ' ':'toggle',f:'hold',s:'search',m:'menu',p:'last'
}
export const clamp=(n:number,count:number)=>Math.max(0,Math.min(n,count-1))
export const windowStart=(position:number,count:number,rows:number)=>
  clamp(position-Math.floor((rows-1)/2),count-rows+1)
export function step(key:string,repeat:number,rows:number){
  const sign=['up','pageUp','prev'].includes(key)?-1:['down','pageDown','next'].includes(key)?1:0
  const page=key!=='up'&&key!=='down'
  // Native repeat ticks represent tenths of a second, regardless of the remote's repeat rate.
  return sign*(page?rows:repeat>=24?3:repeat>=10?2:1)
}

// Let the TV remote take priority over automatic feed updates and health checks.
// Bound the delay so a long browsing session never starves maintenance.
let quietAt=0
export function noteInput(){quietAt=performance.now()+900}
export async function waitForRemote(){
  const until=performance.now()+5000
  for(;;){
    const delay=Math.min(until,quietAt)-performance.now()
    if(delay<=0)return
    await new Promise(resolve=>setTimeout(resolve,delay))
  }
}
