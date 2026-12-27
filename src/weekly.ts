import type {Item} from './global'
import {webUrl} from './playlist'
import {probe,type Result,type Results} from './health'

export const week=7*24*3600000
export const settleMs=15000
export const gapMs=8000

export function fresh(value:Result|undefined,now:number){
  return !!value&&value.at<=now&&now-value.at<week
}

// Use the final, merged station list. A mainland address may also be listed
// by an international directory. Never probe that address under another alias.
export function inspectionPlan(items:Item[],selected?:ReadonlySet<string>){
  const exclude=new Set<string>()
  const pages=new Set<string>()
  const routes=(c:Item)=>c.website?[...c.urls,c.website]:c.urls
  for(const c of items){
    if(c.region==='cn')for(const url of routes(c))exclude.add(url)
    for(const url of c.pages||[])pages.add(url)
    if(c.website)pages.add(c.website)
  }
  const urls=new Set<string>()
  for(const c of items){
    if(c.region==='cn'||selected&&!selected.has(c.nation))continue
    for(const url of routes(c)){
      if(exclude.has(url)||!webUrl(url))continue
      urls.add(url)
    }
  }
  return {urls,pages}
}

export function pending(urls:Iterable<string>,results:Results,now=Date.now()){
  // Unseen addresses first. Reopening after a week still reaches unfinished
  // stations before retesting the beginning of a long catalogue.
  return [...urls].filter(url=>!fresh(results.get(url),now))
    .sort((a,b)=>(results.get(a)?.at??0)-(results.get(b)?.at??0))
}

export function allUnavailable(c:Item,results?:Results,now=Date.now()){
  if(!results||c.region==='cn'||!c.urls.length)return false
  const failed=(url:string)=>{
    const value=results.get(url)
    return !!value?.weekly&&!value.uncertain&&!value.ok&&fresh(value,now)
  }
  return c.urls.every(failed)&&(!c.website||failed(c.website))&&(!c.pages||c.pages.every(failed))
}

type Read=(url:string,signal:AbortSignal)=>Promise<{text:string;base:string}>
type Head=(url:string,signal:AbortSignal)=>Promise<number>
export async function inspectRoute(url:string,page:boolean,signal:AbortSignal,read:Read,head:Head):Promise<Result|undefined>{
  if(signal.aborted)return
  let ok=false,uncertain=false
  try{
    if(!page&&/\.m3u8(?:[?#]|$)/i.test(url)){
      ok=await probe(url,async(address,token)=>{
        try{
          const body=await read(address,token)
          if((body.text.match(/^#EXT-X-STREAM-INF:/gm)?.length||0)>2)uncertain=true
          return body
        }catch(e){
          if(![401,403,404,410,451].includes((e as {status?:number})?.status||0))uncertain=true
          throw e
        }
      },signal)
    }else{
      // HEAD never launches an embedded site or downloads a media file.
      // A server refusing HEAD alone is not evidence of a dead stream.
      const status=await head(url,signal)
      ok=!page&&status>=200&&status<300
      uncertain=!ok&&status!==404&&status!==410
    }
  }catch(e){
    if(![401,403,404,410,451].includes((e as {status?:number})?.status||0))uncertain=true
  }
  if(signal.aborted)return
  return {at:Date.now(),ok,weekly:true,...(!ok&&uncertain?{uncertain:true}:{})}
}
