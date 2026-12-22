export type Field='feed'|'mirror'|'search'
declare global {
  interface Window{
    remoteKey?:(action:string,repeat?:number)=>void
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
  return sign*(repeat>=32?rows*4:page||repeat>=10?rows:1)
}
