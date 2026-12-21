import {type Channel,type Source,parse,webUrl} from './playlist'
import {compatible} from './world'
import {regions, religious} from './scope'
import {classify,currentStationPage} from './mainland'
import {supplements,supplemental,parseSupplement} from './supplements'
import names from './directory.json'
import domains from '../public/broadcast-hosts.json'

const countries:Record<string,string[]>=names.countries
const free:Record<string,string>={cn:'china',hk:'hong_kong',mo:'macau',us:'usa',uk:'uk',
  jp:'japan',kr:'korea',fr:'france',de:'germany',ca:'canada',au:'australia',ie:'ireland',at:'austria',kp:'north_korea',it:'italy'}
export const webFeed={id:'cn-broadcast',name:'国内电视台 · 网页直播',url:'https://raw.githubusercontent.com/qq994865664/WebViewTV/main/config/tv-config.json'}
export const packId=(code:string)=>'pack/'+code
export const isPack=(id:string)=>id.startsWith('pack/')&&regions.includes(id.slice(5))
export const editions=regions.map(code=>{
  const org='https://iptv-org.github.io/iptv/countries/'+code+'.m3u'
  const inputs=[{provider:'org',url:org}]
  inputs.push({provider:'raw',url:'https://iptv-org.github.io/iptv/raw/'+code+'.m3u'})
  if(free[code])inputs.push({provider:'free',url:'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_'+free[code]+'.m3u8'})
  if(!['mo','ie','kp'].includes(code))inputs.push({provider:'nex',url:'https://nexonic-technologies.github.io/nexonic-iptv/playlists/countries/'+code+'.m3u'})
  if(code==='nz'||code==='au')inputs.push({provider:'ocean',url:'https://raw.githubusercontent.com/zero-context/tv/main/tv.m3u'})
  for(const input of supplements)if(input.code===code)inputs.push(input)
  return {id:packId(code),name:countries[code][0]+' · 多源',code,url:org,inputs}
})

export function parseEdition(text:string,code:string,provider:string,url:string){
  if(supplemental(provider))return parseSupplement(text,code,provider)
  const rows=compatible(parse(text,url))
  const channels:Channel[]=[]
  for(const ch of rows){
    if(provider==='raw'&&!/\.[a-z]{2}(@|$)/i.test(ch.id))continue
    if(provider==='ocean'){
      if(!/^(Nz|Sydney|Melbourne|Brisbane|Perth|Adelaide|Canberra|Darwin|Hobart|Au)$/i.test(ch.group)||
        (code==='nz')!==/^nz$/i.test(ch.group)||/^(?:shine tv|hope channel|3abn|daystar|sonlife|hillsong|ac[c]? tv)$/i.test(ch.name))continue
      ch.name=ch.name+(/^(Nz|Au)$/i.test(ch.group)?'':' · '+ch.group)
      ch.group='综合'
    }
    const tagged=(ch.country||ch.id.match(/\.([a-z]{2})(@|$)/i)?.[1])?.toLowerCase().replace(/^gb$/,'uk')
    if(tagged&&tagged!==code)continue
    if(provider==='free')ch.group='其他'
    channels.push({...ch,provider,country:code})
  }
  return channels
}

export function includeEditions(list:Source[],cached:Record<string,Channel[]>){
  // Seed new providers on upgrades, even offline. Never overwrite a fresher online copy.
  const out=list.map(source=>{
    if(!isPack(source.id)||!cached[source.id])return source
    const existing=new Set(source.channels.map(c=>c.provider))
    const add=cached[source.id].filter(c=>c.provider==='extra'||
      (c.provider&&supplemental(c.provider)&&!existing.has(c.provider)))
    return {...source,channels:[...source.channels.filter(c=>c.provider!=='extra'),...add]}
  })
  const disabled=list.find(s=>s.id==='global-index')?.disabled??false
  if(!out.some(s=>s.id===webFeed.id))out.push({...webFeed,updated:0,disabled:list.find(s=>s.id==='public')?.disabled,channels:[]})
  for(const {id,name,url} of editions){
    if(!out.some(s=>s.id===id))out.push({id,name,url,channels:cached[id]||[],updated:0,disabled})
  }
  return out
}

const hosts=new Set(domains)
export function validPage(raw:string){
  if(!raw||typeof raw!=='string'||raw.length>1024||!webUrl(raw))return false
  const u=new URL(raw)
  return u.protocol==='https:'&&!u.port&&hosts.has(u.hostname)&&
    !/(?:token|signature|secret|auth|shareuid|encrypt|uin|timestamp|appscheme|redirect|returnurl|target)=|https?%3a/i.test(u.search)
}
// Only read plain channel data. Never load adapters, headers, code or settings from another application.
export function parseBroadcasts(body:string){
  const config=JSON.parse(body)
  if(!Array.isArray(config.channels)||config.channels.length>3000)throw Error('网页频道目录格式异常')
  const channels:Channel[]=[]
  for(const row of config.channels){
    if(!row||typeof row.name!=='string'||typeof row.group!=='string'||!Array.isArray(row.urls))continue
    const name=row.name.trim().slice(0,80).replace(/^(CCTV-4 中文国际)$/,'$1（亚洲）')
    const group=row.group.trim()
    if(!name||/数字|购物|付费|测试|体验/.test(group)||religious({id:'',group}))continue
    const urls:string[]=[],pages:string[]=[]
    for(const line of row.urls.slice(0,12)){
      const raw=line?.url
      if(!validPage(raw))continue
      const u=new URL(raw)
      if(/\.(?:mpd|flv|mp3|ts|m3u|js|apk|exe)$/i.test(u.pathname))continue
      const values=/\.m3u8$/i.test(u.pathname)?urls:pages
      const next=currentStationPage(u.href)
      if(!values.includes(next))values.push(next)
    }
    if(pages.length||urls.length)channels.push({id:'web:'+group+':'+name+'.cn',country:'cn',name,group:classify(name),urls,pages})
  }
  return channels
}
