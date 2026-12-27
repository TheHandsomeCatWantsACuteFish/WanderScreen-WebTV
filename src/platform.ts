import {preference} from './preferences'
import type {Results,Result} from './health'
import { decode, parse, accept, webUrl, type Source } from './playlist'
import {batchDownload,defaultDelivery,delivered,refreshEdition,type Delivery} from './delivery'
import {refreshChina,isChinaFeed} from './mainland'
import { curated } from './catalog'
import { compatible, freeURL, newsURL, refreshWorld, regionPrefix, worldId } from './world'
import {editions,parseBroadcasts,webFeed} from './regional'
import {freeId,indexId,parseGlobal,scopedChannel} from './global'
import {inScope} from './scope'

declare global {
  interface Window {
    Xiaoju?: {
      readPreference?(key:string):string|null
      writePreference?(key:string,value:string):boolean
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
export async function get(url:string,guide=false,probe?:AbortSignal,timeoutMs=20000,cancel?:AbortSignal) {
  const limit=probe?128*1024:fileLimit
  const oversized=probe?'检测清单超过 128 KB':'清单超过 4 MB'
  const controller=new AbortController()
  const abort=()=>controller.abort()
  const signal=probe||cancel
  if(signal?.aborted)throw Error('请求已停止')
  signal?.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(abort,probe?6000:timeoutMs)
  try {
    const r=await fetch(mobile?'/playlist?'+(probe?'probe=1&':'')+'url='+encodeURIComponent(url):url,{
      cache:'no-store', credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
    })
    if (r.status===413 || (!probe&&Number(r.headers.get('Content-Length'))>limit)) {abort();throw Error(oversized)}
    if(!r.ok || !r.body) {abort();throw Object.assign(Error('请求失败（'+r.status+'）'),{status:r.status})}
    const base=mobile?webUrl(r.headers.get('X-Playlist-URL') || url):r.url
    const reader=r.body.getReader()
    const bytes=new Uint8Array(limit)
    let size=0
    while(true){
      const {value,done}=await reader.read()
      if(done) break
      if(probe&&size+value.length>=limit){
        bytes.set(value.subarray(0,limit-size),size)
        size=limit
        await reader.cancel()
        break
      }
      if(size+value.length>limit) {await reader.cancel(); throw Error(oversized)}
      bytes.set(value,size)
      size+=value.length
    }
    // For a large live DVR playlist, inspect complete lines within the same
    // 128 KiB probe budget. No incomplete address may be followed.
    if(probe&&size===limit){
      const end=bytes.lastIndexOf(10)
      if(end<1)throw Error(oversized)
      const text=decode(bytes.buffer.slice(0,end+1))
      if(!text.trimStart().startsWith('#EXTM3U')||!/^#EXT-X-TARGETDURATION:\s*[1-9]\d*\s*$/m.test(text)
          ||!/^#EXTINF:[^\r\n]+\r?\n[^#\s].+/m.test(text))throw Error(oversized)
      return {text,base}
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
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}

const downloads=new Map<string,ReturnType<typeof get>>()
function playlist(url:string,timeoutMs:number){
  if(!downloads.has(url))downloads.set(url,get(url,false,undefined,timeoutMs).finally(()=>downloads.delete(url)))
  return downloads.get(url)!
}
// Keep cancellation local to one update. A cancelled batch must never abort
// a separate subscription import or leave its rejected promise in the next batch.
export function editionBatch(signal:AbortSignal){
  const requests=new Map<string,ReturnType<typeof get>>()
  return batchDownload((url,timeout)=>{
    if(!requests.has(url))requests.set(url,get(url,false,undefined,timeout,signal).finally(()=>requests.delete(url)))
    return requests.get(url)!
  })
}
export async function update(source:Source,lite=read('lite',true),active=()=>true,download=playlist,retryOnly=false){
  const config=read<Delivery>('delivery',defaultDelivery)
  const country=source.url.match(/^https?:\/\/iptv-org\.github\.io\/iptv\/(?:countries|raw)\/([a-z]{2})\.m3u/i)?.[1]
  if(lite&&((country&&!inScope(country.toLowerCase()))||[freeURL,newsURL,'https://iptv-org.github.io/iptv/index.m3u'].includes(source.url)
    ||/^https?:\/\/iptv-org\.github\.io\/iptv\/(languages|categories|regions)\//i.test(source.url))){
    throw Error('当前为精简模式，请切换到完整频道库后再订阅')
  }
  const pack=editions.find(e=>e.id===source.id)
  if(pack)return refreshEdition(source,pack,config,download,active,retryOnly)
  if(lite&&(source.id===worldId||source.id===indexId||source.id===freeId||
    source.id.startsWith(regionPrefix+'languages/')))throw Error('完整模式下可更新该源')
  if(source.id===worldId){
    const [news,free]=await Promise.all([newsURL,freeURL].map(url=>delivered(source,url,config,download,(text,base)=>{
      const items=parse(text,base)
      const required=url===newsURL?['NBCNewsNOW.us@SD','ABCNewsLive.us@SD']:['BBCNews.uk','NHKWorldJapan.jp']
      if(!items.some(c=>required.includes(c.id)))throw Error('国际清单不完整')
      return items
    })))
    return {...accept(source,refreshWorld(news.data,free.data,source.channels)),via:[...new Set([news.host,free.host])].join('、')}
  }
  const result=await delivered(source,source.url,config,download,(text,base)=>{
    if(source.id===webFeed.id){
      const channels=parseBroadcasts(text)
      if(channels.length<100)throw Error('网页频道清单不完整')
      return accept(source,channels)
    }
    if(source.id===indexId||source.id===freeId)return accept(source,parseGlobal(text,source.url))
    if(isChinaFeed(source.id))return refreshChina(source,text)
    const items=parse(text,base,source.name).filter(ch=>scopedChannel(ch,source.id,lite))
    if(source.id.startsWith(regionPrefix)){
      const channels=compatible(items)
      if(!channels.length)throw Error('这份清单暂时没有兼容的 HTTPS 视频源')
      return accept(source,channels)
    }
    // Some ordinary M3U lists assign tvg-id="direct" to a real station.
    // Only the HLS wrapper created by parse() points at the response URL.
    if(items.length===1&&items[0].id==='direct'&&items[0].urls.length===1&&items[0].urls[0]===base){
      items[0].urls=[source.url]
    }
    return accept(source,source.id==='public'?curated(items):items)
  })
  return {...result.data,via:result.host}
}

export async function fileText(file:File) {
  if(file.size>fileLimit) throw Error('清单超过 4 MB')
  return decode(await file.arrayBuffer())
}

export function read<T>(key:string,init:T):T{
  try{
    const value=JSON.parse(preference(key)??'null')
    if(value==null||typeof value!==typeof init)return init
    if(Array.isArray(init)){
      if(!Array.isArray(value))return init
      if(key==='favorites'||key==='history')return value.filter(id=>typeof id==='string'&&id.length) as T
    }
    if(key==='delivery'){
      if(!['auto','cdn','origin'].includes(value.mode)||typeof value.mirror!=='string')return init
    }
    if(typeof value==='number'&&!Number.isFinite(value))return init
    return value
  }catch{return init}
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

export async function checkHeaders(url:string,signal:AbortSignal){
  const controller=new AbortController()
  const abort=()=>controller.abort()
  const timer=window.setTimeout(abort,6000)
  signal.addEventListener('abort',abort,{once:true})
  try{
    if(signal.aborted)throw Error('检测已暂停')
    const r=await fetch(mobile?'/playlist?probe=1&head=1&url='+encodeURIComponent(url):url,{
      method:mobile?'GET':'HEAD',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
    })
    return r.status
  }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
}

// Each completed URL is an independent checkpoint. Updating one record never
// serializes the whole directory or waits for an unreliable unload callback.
const inspectionPrefix='weekly/'
export async function loadInspections():Promise<Results>{
  const database=await db
  const store=database.transaction('catalog','readonly').objectStore('catalog')
  return new Promise((resolve,reject)=>{
    const request=store.getAll(IDBKeyRange.bound(inspectionPrefix,inspectionPrefix+'\uffff'))
    request.onsuccess=()=>{
      const results:Results=new Map()
      for(const entry of request.result){
        if(!Array.isArray(entry)||typeof entry[0]!=='string'||!Number.isFinite(entry[1]?.at)
          ||typeof entry[1]?.ok!=='boolean')continue
        results.set(entry[0],entry[1])
      }
      resolve(results)
    }
    request.onerror=()=>reject(request.error)
  })
}
export async function saveInspections(entries:Iterable<[string,Result]>,remove:string[]=[],migrate=false){
  const database=await db
  const tx=database.transaction('catalog','readwrite')
  const store=tx.objectStore('catalog')
  return new Promise<void>((resolve,reject)=>{
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(Error('保存检测进度失败'))
    for(const pair of entries)store.put(pair,inspectionPrefix+pair[0])
    for(const url of remove)store.delete(inspectionPrefix+url)
    if(migrate)store.delete('lineHealth')
    tx.commit?.()
  })
}
