import {publisherNames as labels,feedList,matchUpdates} from './provenance'
import {editions,webFeed,parseEdition} from './regional'
import {chinaFeeds} from './mainland'
import {guovinDate,guovinFeed} from './guovin'
import {freeURL,newsURL,worldId,regionPrefix} from './world'
import {indexURL} from './global'
import {directory} from './catalog'
import {accept,type Source} from './playlist'

export type Mode='auto'|'cdn'|'origin'
export type Delivery={mode:Mode;mirror:string}
export const defaultDelivery:Delivery={mode:'auto',mirror:''}
export function mirrorRoot(raw:string){
  if(!raw.trim())return ''
  const u=new URL(raw.trim())
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('请输入不含参数和账号的 HTTPS 目录地址')
  return u.href.replace(/\/+$/,'')+'/'
}

const files=new Map<string,string>([
  [webFeed.url,'qq994865664/WebViewTV@main/config/tv-config.json'],
  [freeURL,'Free-TV/IPTV@master/playlist.m3u8'],
  [chinaFeeds[0].url,'ralph2009/live@main/output/live.m3u'],
  [chinaFeeds[1].url,'vbskycn/iptv@master/tv/iptv4.m3u'],
  [guovinFeed.url,'Guovin/iptv-api@pages/result.m3u']
])
for(const {inputs} of [...editions,{inputs:feedList}])for(const {url} of inputs){
  if(url.startsWith('https://raw.githubusercontent.com/')){
    files.set(url,url.replace(/^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/([^/]+)\//,'$1@$2/'))
  }
  if(url.startsWith('https://nexonic-technologies.github.io/'))files.set(url,'nexonic-technologies/nexonic-iptv@main/playlists/countries/'+url.split('/').pop())
}
// Only fixed public paths can be looked up on a mirror. Never send personal addresses,
// playback URLs, guide URLs or subscription tokens to any third party.
export function resourcePath(url:string){
  const match=url.match(/^https:\/\/iptv-org\.github\.io\/iptv\/(index\.m3u|categories\/news\.m3u|(?:raw|countries)\/[a-z]{2}\.m3u|languages\/[a-z]{3}\.m3u)$/)
  return match?'iptv-org/iptv@gh-pages/'+match[1]:files.get(url)
}
export function managed(source:Source,url:string){
  if(feedList.some(f=>source.id==='pack/'+f.region&&f.url===url))return true
  if(source.id===webFeed.id)return url===webFeed.url
  if(editions.some(e=>e.id===source.id&&e.inputs.some(i=>i.url===url)))return true
  if(source.id===worldId)return url===freeURL||url===newsURL
  if(source.id==='public')return url===directory
  if(source.id==='global-index')return url===indexURL
  if(source.id==='global-free')return url===freeURL
  if(source.id.startsWith(regionPrefix))return url==='https://iptv-org.github.io/iptv/'+source.id.slice(regionPrefix.length)+'.m3u'&&!!resourcePath(url)
  return chinaFeeds.some(f=>f.id===source.id&&f.url===url)
}
export function candidates(source:Source,url:string,config:Delivery){
  const path=resourcePath(url)
  if(!path||!managed(source,url)||config.mode==='origin')return [url]
  // Guovin deploys Pages artifacts. jsDelivr can only serve the frozen Git branch.
  const cdnPath=url===guovinFeed.url?'Guovin/iptv-api@gd/output/result.m3u':path
  const options=['https://cdn.jsdelivr.net/gh/'+cdnPath,'https://fastly.jsdelivr.net/gh/'+cdnPath]
  const github=/^https:\/\/(?:raw\.githubusercontent\.com|[a-z0-9-]+\.github\.io)\//.test(url)
  if(!github||config.mode!=='cdn')options.unshift(url)
  if(config.mode==='auto'&&source.via&&url!==guovinFeed.url){
    const last=source.via.split(' · ')[0].split('、')
    options.sort((a,b)=>Number(last.includes(new URL(b).hostname))-Number(last.includes(new URL(a).hostname)))
  }
  if(config.mirror){
    const root=mirrorRoot(config.mirror)
    const h=new URL(root).hostname
    if(config.mode!=='cdn'||!/(^|\.)(?:github\.com|github\.io|githubusercontent\.com)$/.test(h))options.unshift(root+path)
  }
  return [...new Set(options)]
}

type Download=(url:string,timeout:number)=>Promise<{text:string;base:string}>
// A shared, multilingual backup may cover several countries. Keep only those
// public responses for one refresh pass. Each country still verifies its own rows.
const sharedPaths=new Set(feedList.filter(f=>feedList.some(other=>
  other.url===f.url&&other.region!==f.region)).map(f=>resourcePath(f.url)).filter(Boolean))
export function batchDownload(download:Download):Download{
  const cache=new Map<string,ReturnType<Download>>()
  return (address,timeout)=>{
    const path=resourcePath(address)
    if(!(path&&sharedPaths.has(path))&&![...sharedPaths].some(p=>address.endsWith('/'+p)))return download(address,timeout)
    const prior=cache.get(address)
    if(prior)return prior
    const request=download(address,timeout)
    cache.set(address,request)
    return request
  }
}
export async function delivered<T>(source:Source,url:string,config:Delivery,download:Download,
  verify:(text:string,base:string)=>T){
  const choices=candidates(source,url,config)
  const errors:string[]=[]
  const check=async(address:string,index:number)=>{
    try{
      const {text,base}=await download(address,index===0&&choices.length>1?10000:20000)
      if(managed(source,url)){
        if(!base.startsWith('https://'))throw Error('清单必须通过 HTTPS 更新')
        if(source.id===webFeed.id){
          if(!text.trimStart().startsWith('{'))throw Error('网页频道目录格式异常')
        }else if(!text.trimStart().startsWith('#EXTM3U')||!/^#EXTINF:/m.test(text))throw Error('不是有效的频道清单')
      }
      const host=new URL(address).hostname
      if(source.id===guovinFeed.id&&url===guovinFeed.url){
        const date=guovinDate(text)
        const previous=source.via?.match(/(\d{4}-\d{2}-\d{2})$/)?.[1]
        if(previous&&(!date||date<previous))throw Error('Guovin 清单较旧，已保留 '+previous+' 版')
        const archive=address.endsWith('/Guovin/iptv-api@gd/output/result.m3u')
        return {data:verify(text,base),host:host+(archive?' · 历史归档':' · 清单')+(date?' '+date:'')}
      }
      return {data:verify(text,base),host}
    }catch(error){
      errors.push((error as Error).message)
      return undefined
    }
  }
  // If a public origin stalls, let one alternate race it. Do not hedge personal or custom mirror traffic.
  let i=0
  if(choices.length>1&&managed(source,url)&&!config.mirror&&url!==guovinFeed.url){
    let timer:ReturnType<typeof setTimeout>|undefined
    const first=check(choices[0],0)
    const delay=new Promise<'slow'>(resolve=>{timer=setTimeout(()=>resolve('slow'),3000)})
    const result=await Promise.race([first,delay])
    clearTimeout(timer)
    i=1
    if(result==='slow'){
      const second=check(choices[1],1)
      const fastest=await Promise.race([first,second])
      if(fastest)return fastest
      const backup=await first||await second
      if(backup)return backup
      i=2
    }else if(result)return result
  }
  for(;i<choices.length;i++){
    const result=await check(choices[i],i)
    if(result)return result
  }
  throw Error(choices.length===1?errors[0]:choices.length+' 个更新地址均未通过，'+errors[errors.length-1])
}

export async function refreshEdition(source:Source,pack:typeof editions[number],config:Delivery,
  download:Download,active:()=>boolean,retryOnly=false){
  const channels:Source['channels']=[]
  const hosts=new Set<string>()
  const missing:string[]=[]
  const backups=feedList.filter(f=>f.region===pack.code)
  const lineUpdates={...source.lineUpdates}
  const pending=new Set(retryOnly?source.pendingInputs:undefined)
  const primaryKey=(name:string)=>'primary:'+name
  const reserveKey=(key:string)=>'backup:'+key
  const keys=[...pack.inputs.map(i=>primaryKey(i.provider)),...backups.map(f=>reserveKey(f.key))]
  // If a release retired every failed input, fall back to a normal refresh.
  const selective=keys.some(k=>pending.has(k))
  const needed=(key:string)=>!selective||pending.has(key)
  const failed=new Set<string>()
  let changedPrimary=false
  for(const {provider,url} of pack.inputs){
    if(!active())throw Error('模式已切换')
    const previous=source.channels.filter(ch=>ch.provider===provider)
    if(!needed(primaryKey(provider))){channels.push(...previous);continue}
    const feed=backups.find(f=>f.url===url&&needed(reserveKey(f.key)))
    try{
      const next=await delivered(source,url,config,download,(text,base)=>{
        const rows=parseEdition(text,pack.code,provider,base)
        return {list:accept({...source,channels:previous},rows).channels,changes:feed?matchUpdates(feed.key,text):{}}
      })
      hosts.add(next.host)
      changedPrimary=true
      channels.push(...next.data.list)
      if(Object.keys(next.data.changes).length)Object.assign(lineUpdates,next.data.changes)
      else if(feed)failed.add(reserveKey(feed.key))
    }catch{
      channels.push(...previous)
      missing.push(labels[provider]||provider)
      failed.add(primaryKey(provider))
      if(feed)failed.add(reserveKey(feed.key))
    }
  }
  if(!active())throw Error('模式已切换')
  // Reuse matching regional downloads. Limit additional downloads to two at a time.
  const queue=backups.filter(f=>needed(reserveKey(f.key))&&
    !pack.inputs.some(i=>i.url===f.url&&needed(primaryKey(i.provider))))
  async function collect(){
    while(queue.length&&active()){
      const feed=queue.shift()!
      try{
        const next=await delivered(source,feed.url,config,download,text=>{
          const changes=matchUpdates(feed.key,text)
          if(!Object.keys(changes).length)throw Error('没有匹配的备用线路')
          return changes
        })
        Object.assign(lineUpdates,next.data)
        hosts.add(next.host)
      }catch{failed.add(reserveKey(feed.key))}
    }
  }
  await Promise.all([collect(),collect()])
  if(!active())throw Error('模式已切换')
  if(!hosts.size)throw Error('地区清单更新失败，保留原频道')
  const count=backups.filter(f=>!failed.has(reserveKey(f.key))).length
  if(changedPrimary)channels.push(...source.channels.filter(c=>c.provider==='extra'))
  const via=[...hosts].join('、')+' · '+(pack.inputs.length-missing.length)+'/'+pack.inputs.length+' 份已更新'
  const extra=backups.length?' · 备用清单 '+count+'/'+backups.length:''
  // A valid reserve can rotate while every primary is offline. Keep the
  // original ordering and all cached providers, including legacy providers.
  return {...accept(source,changedPrimary?channels:source.channels),lineUpdates,
    pendingInputs:failed.size?keys.filter(k=>failed.has(k)):undefined,
    via:via+extra+(missing.length?' · 未更新 '+missing.join('、'):'')}
}
