import {offlineChannels,noteOrigins,addReviewed,type Origin} from './provenance'
import {addReserves} from './reserves'
import {mainlandRoutes,stationChoice} from './stationRoutes'
import {webFeed,isPack} from './regional'
import {religious,nations,inScope,channelKey} from './scope'
import {parse,type Channel,type Source} from './playlist'
import {abcLines,categories,compatible,freeURL,regionPrefix,worldId} from './world'
import lists from './directory.json'
import preferences from './preferred-routes.json'
import {normalizeText} from './tuning'
import {officialId,isChinaFeed,extraCategories,localName,domesticKey,currentStationPage,satellitePage,mainlandType,type MainlandType} from './mainland'

const preferredRoutes=new Map(Object.entries(preferences))
export const indexId='global-index'
export const freeId='global-free'
export const indexURL='https://iptv-org.github.io/iptv/index.m3u'
export const globalFeeds=[
  {id:indexId,name:'全球频道 · IPTV-org',url:indexURL},
  {id:freeId,name:'全球频道 · Free-TV',url:freeURL}
]
export const builtIn=(id:string)=>isPack(id)||id===webFeed.id||id==='public'||id===worldId||id===indexId||id===freeId||id===officialId||isChinaFeed(id)
export const personalSource=(id:string)=>!builtIn(id)&&!id.startsWith(regionPrefix)
export const chinaRegions=['cn','hk','mo','tw']
const livePages=new Map([
  ['cbsnews247.us','https://www.cbsnews.com/live/'],
  ['bloombergtv.us@us','https://www.bloomberg.com/live/us']
])
for(const city of ['baltimore','chicago','colorado','losangeles','minnesota','newyork','pittsburgh','sacramento','sanfrancisco','philadelphia']){
  const market=city==='sanfrancisco'?'bayarea':city==='philadelphia'?'philly':city
  livePages.set('cbsnews'+market+'.us','https://www.cbsnews.com/'+city+'/live/')
}
const regions:Record<string,string[]>=lists.countries
const byName=new Map<string,string>()
for(const [code,[name,en]] of Object.entries(regions)){
  for(const alias of [code,name,en])byName.set(alias.toLowerCase(),code)
}
for(const [alias,code] of Object.entries({
  '中国':'cn','大陆':'cn','中国内地':'cn','中华人民共和国':'cn','mainland china':'cn','chn':'cn',
  '香港':'hk','香港特别行政区':'hk','中国香港特别行政区':'hk','hkg':'hk','hongkong':'hk',
  '澳门':'mo','澳門':'mo','澳门特别行政区':'mo','中国澳门特别行政区':'mo','macau':'mo','mac':'mo',
  '台湾':'tw','臺灣':'tw','台灣':'tw','中国台湾省':'tw','台湾省':'tw','twn':'tw',
  'gb':'uk','gbr':'uk','usa':'us','jpn':'jp','korea':'kr','日本 / japan':'jp','turkey':'tr'
}))byName.set(alias,code)
function region(value?:string){
  return value?byName.get(value.trim().toLowerCase()):undefined
}
export function labelRegion(code:string){return regions[code]?.[0]||'未标注'}
export function labelNation(code:string){return code==='cn'?'中国':labelRegion(code)}
export function cleanLabel(text:string){
  return text.replace(/中國/g,'中国').replace(/澳門/g,'澳门').replace(/[臺台]灣/g,'台湾')
    .replace(/(?:中国)?(香港|澳门|台湾)/g,'中国$1')
}
export function location(ch:Channel,feedId:string){
  const suffix=region(ch.id.match(/\.([a-z]{2})(?:@|$)/i)?.[1])
  const tagged=region(ch.country?.split(/[,;]/)[0])
  const local=cleanLabel(ch.group)
  const fromGroup=region(ch.group)||region(local.match(/中国(?:香港|澳门|台湾|大陆)/)?.[0])
  const fromFeed=feedId.startsWith(regionPrefix+'countries/')?region(feedId.split('/')[2]):undefined
  const sub=[suffix,tagged,fromGroup,fromFeed].find(v=>v==='hk'||v==='tw'||v==='mo')
  return sub||tagged||suffix||fromGroup||fromFeed||'unknown'
}
function genre(group:string){
  if(region(group))return '其他'
  const basic=group.trim().replace(/\s*\([A-Z]+\)$/,'')
  if(/^(VOD Movies|VOD Italy)/i.test(basic))return '电影'
  if(basic==='Documentaries')return '纪录'
  if(basic==='国际')return '新闻'
  return categories[basic]||cleanLabel(basic)||'其他'
}

export function parseGlobal(body:string,url:string){
  const items=compatible(parse(body,url,'全球频道',30000))
  const min=url===indexURL?1000:100
  if(items.length<min)throw Error('全球清单不完整，已保留原频道')
  return items
}
export function includeGlobal(list:Source[],cached:Record<string,Channel[]>){
  const result=[...list]
  for(const feed of globalFeeds){
    if(result.some(s=>s.id===feed.id))continue
    const disabled=list.filter(s=>s.id==='public'||s.id===worldId).every(s=>s.disabled)
    result.push({...feed,updated:0,disabled,channels:cached[feed.id]||[]})
  }
  return result
}

export type Item=Channel & {
  origins?:Record<string,Origin>
  uid:string;number:number;source:string;feedId:string;indexText:string
  nation:string;region:string;mainlandType?:MainlandType;categories:string[];aliases:string[];sources:string[]
}
export function scopedChannel(ch:Channel,id:string,lite:boolean){
  return !religious(ch)&&(!lite||inScope(location(ch,id)))
}

const scopes=new WeakMap<Source,Map<boolean,Source|null>>()
export function selectFeeds(list:Source[],lite:boolean){
  const out:Source[]=[]
  for(const s of list){
    let cached=scopes.get(s)
    if(!cached){cached=new Map();scopes.set(s,cached)}
    if(cached.has(lite)){
      const hit=cached.get(lite)
      if(hit)out.push(hit)
      continue
    }
    cached.set(lite,null)
    if(lite&&s.id.startsWith(regionPrefix)){
      if(!s.id.startsWith(regionPrefix+'countries/')||!inScope(s.id.split('/')[2]))continue
    }
    const global=s.id===indexId||s.id===freeId
    const channels=s.channels.filter(ch=>scopedChannel(ch,s.id,lite)&&(!lite||!global||location(ch,s.id)==='unknown'))
    if(!channels.length&&s.channels.length&&!builtIn(s.id))continue
    if(lite&&global&&!channels.length)continue
    const scoped=channels.length===s.channels.length?s:{...s,channels}
    // Country packs update the international presets. Never fetch world-wide lists in lite mode.
    out.push(lite&&(global||s.id===worldId)?{...scoped,url:'',name:global?'未标注 · '+s.name.split(' · ').pop():s.name}:scoped)
    cached.set(lite,out[out.length-1])
  }
  return out
}

function titleKey(name:string){
  return name.replace(/[ⓈⒼⓉⓁⓎⓇⓅⓀⓂⓍ]/g,'').normalize('NFKC').toLowerCase().replace(/\s*·\s*(限地区|非全天).*$/,'')
    .replace(/\s*(?:\(\d{3,4}p\)|[ⓈⒼⓉⓁⓎⓇⓅⓀⓂⓍ])\s*/gi,' ').replace(/[\s._-]+/g,'')
}

export function indexChannels(list:Source[]){
  const all:Item[]=[]
  const map=new Map<string,Item>()
  const ids=new Map<string,Item>()
  const routes=new Map<string,Item>()
  const titles=new Map<string,Item>()
  const mainland=new Map<string,Item>()
  // Presets keep their vetted endpoints, translated names and stable bookmark IDs.
  // Keep the original order of personal playlists above the built-in catalog.
  const rank=(id:string)=>id==='public'||id===worldId?0:id===officialId?1:isChinaFeed(id)?2:id===indexId?3:id===freeId?4:isPack(id)?5:id===webFeed.id?6:id.startsWith(regionPrefix)?5:-1
  const ordered=list.filter(s=>!s.disabled).sort((a,b)=>rank(a.id)-rank(b.id))
  const packs=new Map(ordered.filter(s=>isPack(s.id)).map(s=>[s.id.slice(5),s]))
  // Append offline-only seeds last so existing channel numbers and merged IDs stay stable.
  for(const [region,pack] of packs){
    const channels=offlineChannels(region)
    if(channels.length)ordered.push({...pack,channels})
  }
  for(const feed of ordered){
    const shared=builtIn(feed.id)||feed.id.startsWith(regionPrefix)
    for(const ch of feed.channels){
      if(religious(ch))continue
      const code=location(ch,feed.id)
      const country=labelRegion(code)
      const nation=chinaRegions.includes(code)?'cn':code
      const uid=JSON.stringify([feed.id,ch.id])
      const domestic=shared&&code==='cn'
      const categoryList=[...new Set([...(ch.groups||ch.group.split(';')).map(genre),...(domestic?extraCategories(ch):[])])]
      const group=categoryList[0]||'其他'
      // Personal playlists preserve their own channel identity, even on a title or URL match.
      const key=shared?code+'|'+channelKey(ch.id):''
      const title=shared?titleKey(ch.name):''
      const named=title.length>=3&&!(ch.id.includes('@')&&!/@(?:sd|hd|fhd|uhd|4k|8k|[0-9]{3,4}p)$/i.test(ch.id))?code+'|'+title:''
      const route=shared?code+'|'+ch.urls[0]:''
      const prior=shared&&(ids.get(key)||(ch.urls.length?routes.get(route):undefined)||(domestic?mainland.get(domesticKey(ch)):undefined)||(named?titles.get(named):undefined))
      if(prior){
        if(!prior.aliases.includes(uid))prior.aliases.push(uid)
        if(!prior.sources.includes(feed.id))prior.sources.push(feed.id)
        for(const g of categoryList)if(!prior.categories.includes(g)&&g!=='其他')prior.categories.push(g)
        prior.indexText+=' '+normalizeText([feed.name,ch.name,...categoryList].join(' '))
        if(ch.website)prior.website=ch.website
        if(ch.pages)prior.pages=[...new Set([...(prior.pages||[]),...ch.pages])]
        if(isPack(feed.id)||feed.id===webFeed.id||(prior.feedId!==worldId&&(prior.feedId!=='public'||isChinaFeed(feed.id)))){
          prior.urls=[...new Set([...prior.urls,...ch.urls])].slice(0,12)
        }
        noteOrigins(prior,ch,feed)
        map.set(uid,prior)
        if(named)titles.set(named,prior)
        ids.set(key,prior)
        if(ch.urls.length)routes.set(route,prior)
        if(domestic)mainland.set(domesticKey(ch),prior)
        continue
      }
      const number=all.length+1
      const name=cleanLabel(domestic?localName(ch):ch.name)
      const item:Item={...ch,group,country,name,region:code,nation,categories:categoryList,
        number,uid,aliases:[uid],feedId:feed.id,sources:[feed.id],source:feed.name,
        indexText:normalizeText([name,domestic?ch.name:'',domestic?name.replace('CCTV-','CCTV'):'',String(number).padStart(2,'0'),...categoryList,feed.name,ch.code,
          country,code,regions[code]?.[1],labelNation(nation)].join(' '))}
      if(shared){if(named)titles.set(named,item);ids.set(key,item);if(ch.urls.length)routes.set(route,item)}
      if(domestic)mainland.set(domesticKey(ch),item)
      noteOrigins(item,ch,feed)
      all.push(item)
      map.set(uid,item)
    }
  }
  for(const item of all){
    if(item.region==='cn')item.mainlandType=mainlandType(item)
    const hasBuiltIn=item.sources.some(builtIn)
    if(hasBuiltIn){
      const stationId=channelKey(item.id)
      // A shipped preference only reorders an existing pair. An upstream change to
      // either URL invalidates it. Manual selection and local playback data still win.
      const preferred=preferredRoutes.get(item.urls[0])
      if(preferred&&item.urls.includes(preferred))item.urls=[preferred,...item.urls.filter(url=>url!==preferred)]
      if(item.region==='au'&&stationId==='abcnews.au'&&item.name==='ABC News'){
        item.name='ABC News · 澳大利亚'
        item.indexText+=' abc news australia'
      }
      if(item.region==='us'&&stationId==='abcnewslive.us'){
        item.name='ABC News Live'
        item.urls=abcLines(item.urls)
        item.indexText+=' abc news live 美国 abc新闻 美国广播公司'
      }
      if(item.region==='us'&&/^abcnewslive(?:[1-9]|10)\.us$/.test(stationId)&&!item.name.includes('事件直播')){
        item.name=item.name.replace(/\s*\(\d+p\)/,'')+' · 事件直播'
        item.indexText+=' 事件直播'
      }
      const room=stationId.match(/^oireachtastv(?:committeeroom([1-4])|daileireann|seanadeireann)?\.ie$/)
      if(room){
        const key=room[1]?'cr'+room[1]:stationId.includes('dail')?'dail':stationId.includes('seanad')?'seanad':''
        item.pages=['https://media.heanet.ie/player/oirtv.php'+(key?'?channel='+key:'')]
      }
      if(stationId==='cna.sg')item.pages=['https://www.channelnewsasia.com/watch/live-tv-1441426?view=embed']
      const page=item.region==='us'&&livePages.get(stationId)
      if(page)item.pages=[...(item.pages||[]),page]
    }
    if(item.pages?.length||item.website){
      const stationPage=item.sources.includes(officialId)&&item.region==='cn'&&item.name.endsWith('卫视')
        ?satellitePage(item.name):undefined
      const urls=[...(stationPage?[stationPage]:[]),...(item.website?[item.website]:[]),...(item.pages||[])]
      item.pages=[...new Set(hasBuiltIn?urls.map(currentStationPage):urls)]
      if(item.sources.includes(webFeed.id)&&item.region==='cn'){
        item.pages=item.pages.map(u=>stationChoice(u,item.name))
      }
      const pages=item.pages.filter(u=>!item.urls.includes(u))
      if(item.website?.startsWith('https://tv.cctv.com/')){
        item.urls=[item.website,...item.urls.filter(u=>u!==item.website),...pages.filter(u=>u!==item.website)]
      }else if(item.website&&stationPage&&['广东卫视','深圳卫视'].includes(item.name)){
        // Both legacy direct endpoints returned HTTP errors. Keep them available for manual playback.
        item.urls=[...new Set([...(item.name==='广东卫视'?[stationPage]:[]),item.website,...item.urls,...pages])]
      }else item.urls=[...item.urls,...pages]
    }
    if(item.region==='cn')item.urls=mainlandRoutes(item,item.sources.includes(officialId),item.sources.includes(webFeed.id))
    if(hasBuiltIn){
      addReserves(item)
      addReviewed(item,packs.get(item.region))
    }
    // A bookmark from the old global lists must resolve in country-only mode too.
    if(item.region==='cn'&&item.name==='泸县新闻综合'&&item.sources.includes('cn-api')){
      const old=JSON.stringify(['cn-live','local:泸县新闻综合.cn'])
      if(!map.has(old)){map.set(old,item);item.aliases.push(old)}
    }
    if(!item.sources.some(isPack))continue
    for(const alias of [...item.aliases]){
      const [source,id]=JSON.parse(alias)
      if(!isPack(source))continue
      for(const global of [indexId,freeId]){
        const key=JSON.stringify([global,id])
        if(!map.has(key)){map.set(key,item);item.aliases.push(key)}
      }
    }
  }
  return {all,map}
}

export function countryOptions(items:Item[]){
  const counts=new Map<string,number>()
  for(const item of items)counts.set(item.nation,(counts.get(item.nation)||0)+1)
  const top=nations
  const priority=(code:string)=>code==='unknown'?999:(top.includes(code)?top.indexOf(code):100)
  return Array.from(counts,([value,count])=>({value,count,name:labelNation(value)}))
    .sort((a,b)=>priority(a.value)-priority(b.value)||a.name.localeCompare(b.name,'zh-CN'))
}
