import {parse,type Channel,type Source} from './playlist'
import {categories,compatible,freeURL,regionPrefix,worldId} from './world'
import lists from './directory.json'
import {normalizeText} from './tuning'
import {officialId,isChinaFeed,extraCategories,localName,domesticKey} from './mainland'

export const indexId='global-index'
export const freeId='global-free'
export const indexURL='https://iptv-org.github.io/iptv/index.m3u'
export const globalFeeds=[
  {id:indexId,name:'全球频道 · IPTV-org',url:indexURL},
  {id:freeId,name:'全球频道 · Free-TV',url:freeURL}
]
export const builtIn=(id:string)=>id==='public'||id===worldId||id===indexId||id===freeId||id===officialId||isChinaFeed(id)
export const chinaRegions=['cn','hk','mo','tw']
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
function location(ch:Channel,feedId:string){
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
  uid:string;number:number;source:string;feedId:string;indexText:string
  nation:string;region:string;categories:string[];aliases:string[];sources:string[]
}
export function indexChannels(list:Source[]){
  const all:Item[]=[]
  const map=new Map<string,Item>()
  const ids=new Map<string,Item>()
  const routes=new Map<string,Item>()
  const mainland=new Map<string,Item>()
  // Presets keep their vetted endpoints, translated names and stable bookmark IDs.
  // Keep the original order of personal playlists above the built-in catalog.
  const rank=(id:string)=>id==='public'||id===worldId?0:id===officialId?1:isChinaFeed(id)?2:id===indexId?3:id===freeId?4:id.startsWith(regionPrefix)?5:-1
  const ordered=list.filter(s=>!s.disabled).sort((a,b)=>rank(a.id)-rank(b.id))
  for(const feed of ordered){
    const shared=builtIn(feed.id)||feed.id.startsWith(regionPrefix)
    for(const ch of feed.channels){
      const code=location(ch,feed.id)
      const country=labelRegion(code)
      const nation=chinaRegions.includes(code)?'cn':code
      const uid=JSON.stringify([feed.id,ch.id])
      const domestic=shared&&code==='cn'
      const categoryList=[...new Set([...(ch.groups||ch.group.split(';')).map(genre),...(domestic?extraCategories(ch):[])])]
      const group=categoryList[0]||'其他'
      const key=code+'|'+ch.id
      const route=code+'|'+ch.urls[0]
      const prior=shared&&(ids.get(key)||(ch.urls.length?routes.get(route):undefined)||(domestic?mainland.get(domesticKey(ch)):undefined))
      if(prior){
        prior.aliases.push(uid)
        if(!prior.sources.includes(feed.id))prior.sources.push(feed.id)
        for(const g of categoryList)if(!prior.categories.includes(g)&&g!=='其他')prior.categories.push(g)
        prior.indexText+=' '+normalizeText([feed.name,ch.name,...categoryList].join(' '))
        if(ch.website)prior.website=ch.website
        if(prior.feedId!==worldId&&(prior.feedId!=='public'||isChinaFeed(feed.id))){
          prior.urls=[...new Set([...prior.urls,...ch.urls])].slice(0,12)
        }
        map.set(uid,prior)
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
      if(shared){ids.set(key,item);if(ch.urls.length)routes.set(route,item)}
      if(domestic)mainland.set(domesticKey(ch),item)
      all.push(item)
      map.set(uid,item)
    }
  }
  return {all,map}
}

export function countryOptions(items:Item[]){
  const counts=new Map<string,number>()
  for(const item of items)counts.set(item.nation,(counts.get(item.nation)||0)+1)
  const top=['cn','us','uk','jp','kr','fr','de','ca','au','sg','in']
  const priority=(code:string)=>code==='unknown'?999:(top.includes(code)?top.indexOf(code):100)
  return Array.from(counts,([value,count])=>({value,count,name:labelNation(value)}))
    .sort((a,b)=>priority(a.value)-priority(b.value)||a.name.localeCompare(b.name,'zh-CN'))
}
