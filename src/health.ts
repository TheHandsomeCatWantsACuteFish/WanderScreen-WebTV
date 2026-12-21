import {webUrl, type Source} from './playlist'

export type Result={ok:boolean;at:number}
export type Results=Map<string,Result>
type FetchManifest=(url:string,signal:AbortSignal)=>Promise<{text:string;base:string}>
export const batchSize=48

export function lines(source:Source){
  const urls=new Set<string>()
  for(const channel of source.channels){
    for(const url of channel.urls){
      if(/\.m3u8$/i.test(url.split(/[?#]/,1)[0]) && webUrl(url))urls.add(url)
    }
  }
  return [...urls]
}

// Probe only manifests. Never fetch a video segment, key or tracking URL from a media playlist.
export async function probe(url:string,read:FetchManifest,signal:AbortSignal){
  for(let depth=0;depth<2&&!signal.aborted;depth++){
    const {text,base}=await read(url,signal)
    const rows=text.trim().split(/\r\n?|\n/).map(line=>line.trim()).filter(Boolean)
    if(rows[0]!=='#EXTM3U')return false
    const media=rows.some(row=>/^#EXT-X-TARGETDURATION:\s*[1-9]\d*$/.test(row))
    let pending=''
    for(const row of rows){
      if(row.startsWith('#EXT-X-STREAM-INF:'))pending='variant'
      else if(/^#EXTINF:\s*\d+(?:\.\d*)?,/.test(row))pending='segment'
      else if(!row.startsWith('#')&&pending){
        const resolved=webUrl(row,base)
        if(!resolved)return false
        if(pending==='segment')return media
        if(url===resolved || (base.startsWith('https:') && !resolved.startsWith('https:')))return false
        url=resolved
        break
      }
    }
    if(pending!=='variant'||url===base)return false
  }
  return false
}

export function batch(urls:string[],results:Results,hours=0,now=Date.now()){
  const age=(url:string)=>results.get(url)?.at||0
  return urls.filter(url=>!hours||!age(url)||age(url)>now||now-age(url)>=hours*3600000)
    .sort((a,b)=>age(a)-age(b)).slice(0,batchSize)
}

export async function check(urls:string[],read:FetchManifest,signal:AbortSignal,progress:(n:number)=>void){
  const results:Results=new Map()
  let index=0
  async function worker(){
    while(index<urls.length&&!signal.aborted){
      const url=urls[index++]
      let ok=false
      try{ok=await probe(url,read,signal)}catch{/* A transient failure must never remove a channel. */}
      if(signal.aborted)return
      results.set(url,{ok,at:Date.now()})
      progress(results.size)
    }
  }
  await Promise.all([worker(),worker()])
  return results
}
