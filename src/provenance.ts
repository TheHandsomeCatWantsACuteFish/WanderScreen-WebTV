import type {Channel,Source} from './playlist'
import catalog from './line-catalog.json'

export const publisherNames:Record<string,string>={
  org:'IPTV-org',raw:'IPTV-org Raw',free:'Free-TV',nex:'Nexonic',ocean:'zero-context/tv',daily:'IPTV Daily',
  satellite:'卫视精选',checked:'AdeelWajid',korean:'韩国直播',localtv:'Kodinerds',japan:'日本直播',doubo:'Doubo',
  ccsh:'CCSH/IPTV',usa1:'Free IPTV 1',usa2:'Free IPTV 2',extra:'内置补充'
}
export type Origin={source:string;mode:string;reviewed?:boolean;at?:number}
type Station=Channel & {region:string;aliases:string[];origins?:Record<string,Origin>}
type Row={region:string;id:string;url:string;extra:boolean;source:string;feed?:string;title?:string;tvg?:string}
export const feedList=Object.entries(catalog.feeds).map(([key,f])=>({...f,key}))
const routes=new Map<string,Row[]>()
const byFeed=new Map<string,Row[]>()
for(const r of catalog.rows as Row[]){
  const key=r.region+'|'+r.id
  routes.set(key,[...(routes.get(key)||[]),r])
  if(r.feed)byFeed.set(r.feed,[...(byFeed.get(r.feed)||[]),r])
}

// Some stations are only listed after the web directory has updated. Their
// reviewed direct links can also be offered on the first offline catalogue load.
export function offlineChannels(region:string):Channel[]{
  return catalog.offline.filter(c=>c.region===region).map(({id,name,group})=>({
    id,name,group,country:region,provider:'extra',
    urls:(routes.get(region+'|'+id)||[]).filter(r=>r.extra).map(r=>r.url)
  }))
}
export function hostname(url:string){
  try{return new URL(url).hostname}catch{return ''}
}
export function noteOrigins(item:Station,ch:Channel,feed:Source){
  const data=item.origins??={}
  const source=feed.id==='cn-broadcast'?'WebViewTV':feed.id==='cn-api'?'Guovin/iptv-api':
    feed.id==='cn-vb'?'vbskycn/iptv':feed.id==='cn-live'?'ralph2009/live':publisherNames[ch.provider||'']||
    (/https?:\/\/|[?&=]/i.test(feed.name)?'自定义清单':feed.name)
  const mode=feed.disabled?'已暂停':feed.url&&ch.provider!=='extra'?'随清单更新':'随版本更新'
  for(const url of [...ch.urls,...(ch.pages||[]),...(ch.website?[ch.website]:[])]){
    if(item.urls.includes(url)||ch.website===url||ch.pages?.includes(url))data[url]??={source,mode}
  }
}
export function origin(item:Station,url:string):Origin{
  return item.origins?.[url]||{source:item.pages?.includes(url)?'电视台网页':'内置直连',mode:'随版本更新'}
}
function valid(seed:string,url:string){
  if(typeof url!=='string'||url.length>512||!/^https:\/\/[a-z\d.-]+\/[^?#\\|\s]+\.m3u8$/i.test(url))return false
  if(/\/(?:proxy|private|vod|replay|catchup|relay)\/|%2f|%5c|\.\./i.test(url))return false
  return !!hostname(seed)&&hostname(url)===hostname(seed)
}

// Retain the known address if the publisher removes a row or the match is ambiguous.
// Never import arbitrary channels, headers, credentials or a new host from a backup feed.
export function matchUpdates(key:string,text:string,at=Date.now()){
  const result:NonNullable<Source['lineUpdates']>={}
  const wanted=byFeed.get(key)||[]
  // Several community channels share a CDN host. A published address already
  // assigned to a different station must never rotate into this station.
  const knownOwners=new Map<string,Set<string>>()
  for(const r of wanted){
    if(!knownOwners.has(r.url))knownOwners.set(r.url,new Set())
    knownOwners.get(r.url)!.add(r.id)
  }
  const matches=new Map<string,Set<string>>()
  const owners=new Map<string,string>()
  let tag=''
  for(const raw of text.split(/\r?\n/)){
    const line=raw.trim()
    if(!line)continue
    if(/^#EXTINF:/i.test(line)){
      tag=JSON.stringify([line.slice(line.lastIndexOf(',')+1).trim(),line.match(/tvg-id="([^"]*)"/i)?.[1]||''])
      continue
    }
    if(tag&&line.startsWith('https://')){
      if(!matches.has(tag))matches.set(tag,new Set())
      matches.get(tag)!.add(line)
      owners.set(line,owners.has(line)&&owners.get(line)!==tag?'':tag)
    }
    tag=''
  }
  for(const row of wanted){
    const name=JSON.stringify([row.title,row.tvg])
    const urls=[...(matches.get(name)||[])].filter(u=>valid(row.url,u)&&owners.get(u)===name&&
      (!knownOwners.has(u)||knownOwners.get(u)!.has(row.id)))
    if(urls.includes(row.url))result[row.url]={url:row.url,at}
    else if(urls.length===1&&wanted.filter(r=>r.title===row.title&&r.tvg===row.tvg&&hostname(r.url)===hostname(row.url)).length===1){
      result[row.url]={url:urls[0],at}
    }
  }
  return result
}

export function addReviewed(item:Station,pack?:Source){
  const found=new Set(routes.get(item.region+'|'+item.id))
  for(const alias of item.aliases.slice(1)){
    const id=JSON.parse(alias)[1]
    for(const row of routes.get(item.region+'|'+id)||[])found.add(row)
  }
  for(const row of found){
    const {url,source}=row
    if(!item.urls.includes(url)){
      if(!row.extra||item.urls.length>=12)continue
      item.urls=[...item.urls,url]
    }
    const data=item.origins??={}
    const change=row.feed&&pack?.lineUpdates?.[url]
    const mode=row.feed?(pack?'自动更新':'更新已暂停'):'随版本更新'
    data[url]={source,mode,reviewed:true}
    if(!change||!valid(url,change.url))continue
    if(change.url===url)data[url].at=change.at
    else{
      if(!item.urls.includes(change.url)){
        const lines=item.urls.slice()
        lines.splice(lines.indexOf(url),0,change.url)
        item.urls=lines
      }
      data[url].mode='原始备用'
      data[change.url]={source,mode,reviewed:true,at:change.at}
    }
  }
}
