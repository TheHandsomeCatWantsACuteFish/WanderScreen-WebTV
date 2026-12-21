import { decode, parse, accept, webUrl, type Source } from './playlist'
import {defaultDelivery,delivered,refreshEdition,type Delivery} from './delivery'
import {parseChina,isChinaFeed} from './mainland'
import { curated } from './catalog'
import { compatible, freeURL, newsURL, refreshWorld, regionPrefix, worldId } from './world'
import {editions,parseBroadcasts,webFeed} from './regional'
import {freeId,indexId,parseGlobal,scopedChannel} from './global'
import {inScope} from './scope'

declare global {
  interface Window {
    Xiaoju?: {
      bounds(x:number,y:number,w:number,h:number):void
      start(id:number,url:string):void
      inlineStart?(id:number,url:string):void
      resizeVideo?(mode:string):void
      transport(cmd:string):void
      volume(v:number):void
      fullscreen(on:boolean):void
      station(url:string,external:boolean):void
    }
    desktop?:{action(key:string):void;station(url:string,external:boolean):void;
      inlineStart(id:number,url:string):void;inlineControl(id:number,cmd:string,value?:unknown):void}
    mobileState?:(id:number,state:string,data:number)=>void
    mobileBack?:()=>boolean
  }
}

export const mobile=window.Xiaoju
const fileLimit=4*1024*1024
export async function get(url:string,guide=false,probe?:AbortSignal,timeoutMs=20000) {
  const limit=probe?128*1024:fileLimit
  const oversized=probe?'检测清单超过 128 KB':'清单超过 4 MB'
  const controller=new AbortController()
  const abort=()=>controller.abort()
  if(probe?.aborted)abort()
  probe?.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(abort,probe?6000:timeoutMs)
  try {
    const r=await fetch(mobile?'/playlist?'+(probe?'probe=1&':'')+'url='+encodeURIComponent(url):url,{
      cache:'no-store', credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
    })
    if (r.status===413 || Number(r.headers.get('Content-Length'))>limit) {abort();throw Error(oversized)}
    if(!r.ok || !r.body) {abort();throw Error('请求失败（'+r.status+'）')}
    const base=mobile?webUrl(r.headers.get('X-Playlist-URL') || url):r.url
    const reader=r.body.getReader()
    const bytes=new Uint8Array(limit)
    let size=0
    while(true){
      const {value,done}=await reader.read()
      if(done) break
      if(size+value.length>limit) {await reader.cancel(); throw Error(oversized)}
      bytes.set(value,size)
      size+=value.length
    }
    let body=bytes.buffer.slice(0,size)
    if(guide&&bytes[0]===31&&bytes[1]===139){
      const stream=new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))
      const reader=stream.getReader()
      const chunks:Uint8Array<ArrayBuffer>[]=[]
      let total=0
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        if((total+=value.length)>16*1024*1024){
          await reader.cancel()
          throw Error('解压后节目单超过 16 MB')
        }
        chunks.push(value)
      }
      body=await new Blob(chunks).arrayBuffer()
    }
    return {text:decode(body),base}
  }catch(err){
    if (err instanceof TypeError || (err instanceof DOMException && err.name==='AbortError')) throw Error('连接失败或超时')
    throw err
  }finally{clearTimeout(timer);probe?.removeEventListener('abort',abort)}
}

const downloads=new Map<string,ReturnType<typeof get>>()
function playlist(url:string,timeoutMs:number){
  if(!downloads.has(url))downloads.set(url,get(url,false,undefined,timeoutMs).finally(()=>downloads.delete(url)))
  return downloads.get(url)!
}
export async function update(source:Source,lite=read('lite',true),active=()=>true){
  const config=read<Delivery>('delivery',defaultDelivery)
  const country=source.url.match(/^https?:\/\/iptv-org\.github\.io\/iptv\/(?:countries|raw)\/([a-z]{2})\.m3u/i)?.[1]
  if(lite&&((country&&!inScope(country.toLowerCase()))||[freeURL,newsURL,'https://iptv-org.github.io/iptv/index.m3u'].includes(source.url)
    ||/^https?:\/\/iptv-org\.github\.io\/iptv\/(languages|categories|regions)\//i.test(source.url))){
    throw Error('当前为精简模式，请切换到完整频道库后再订阅')
  }
  const pack=editions.find(e=>e.id===source.id)
  if(pack)return refreshEdition(source,pack,config,playlist,active)
  if(lite&&(source.id===worldId||source.id===indexId||source.id===freeId||
    source.id.startsWith(regionPrefix+'languages/')))throw Error('完整模式下可更新该源')
  if(source.id===worldId){
    const [news,free]=await Promise.all([newsURL,freeURL].map(url=>delivered(source,url,config,playlist,(text,base)=>{
      const items=parse(text,base)
      const required=url===newsURL?['NBCNewsNOW.us@SD','ABCNewsLive.us@SD']:['BBCNews.uk','NHKWorldJapan.jp']
      if(!items.some(c=>required.includes(c.id)))throw Error('国际清单不完整')
      return items
    })))
    return {...accept(source,refreshWorld(news.data,free.data,source.channels)),via:[...new Set([news.host,free.host])].join('、')}
  }
  const result=await delivered(source,source.url,config,playlist,(text,base)=>{
    if(source.id===webFeed.id){
      const channels=parseBroadcasts(text)
      if(channels.length<100)throw Error('网页频道清单不完整')
      return accept(source,channels)
    }
    if(source.id===indexId||source.id===freeId)return accept(source,parseGlobal(text,source.url))
    if(isChinaFeed(source.id))return accept(source,parseChina(text))
    const items=parse(text,base,source.name).filter(ch=>scopedChannel(ch,source.id,lite))
    if(source.id.startsWith(regionPrefix)){
      const channels=compatible(items)
      if(!channels.length)throw Error('这份清单暂时没有兼容的 HTTPS 视频源')
      return accept(source,channels)
    }
    if(items[0]?.id==='direct')items[0].urls=[source.url]
    return accept(source,source.id==='public'?curated(items):items)
  })
  return {...result.data,via:result.host}
}

export async function fileText(file:File) {
  if(file.size>fileLimit) throw Error('清单超过 4 MB')
  return decode(await file.arrayBuffer())
}

export function read<T>(key:string,init:T):T{
  try {return JSON.parse(localStorage.getItem(key)??'null')??init}catch{return init}
}

const db=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('xiaoju',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('catalog')
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
})

export async function stored<T>(key:string):Promise<T|undefined>{
  const store=(await db).transaction('catalog','readonly').objectStore('catalog')
  return new Promise((resolve,reject)=>{
    const op=store.get(key)
    op.onsuccess=()=>resolve(op.result)
    op.onerror=()=>reject(op.error)
  })
}

export const sources=()=>stored<Source[]>('feeds')
export async function save(list:unknown,key='feeds'){
  const tx=(await db).transaction('catalog','readwrite')
  return new Promise<void>((resolve,reject)=>{
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(Error('保存失败，请检查剩余空间'))
    tx.objectStore('catalog').put(list,key)
    tx.commit?.()
  })
}
