import lists from './directory.json'
import {religious} from './scope'
import type { Channel, Source } from './playlist'

export const newsURL='https://iptv-org.github.io/iptv/categories/news.m3u'
export const freeURL='https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8'
export const worldId='world-news'
export const regionPrefix='directory/'
export const directoryGroups=['countries','languages'] as const
export type Kind=typeof directoryGroups[number]
// The public preset reads the China playlist, but only selects a few stations.
// A subscription to the full country list is a separate choice.
export function subscribedSource(sources:Source[],url:string,except?:string){
  const address=url.split('#')[0]
  return sources.find(s=>s.id!==except&&s.id!=='public'&&s.id!==worldId&&!s.id.startsWith('pack/')&&s.url.split('#')[0]===address)
}
const pinned={
  countries:['us','uk','jp','kr','fr','de','ca','au','sg','in','es','it','cn','hk','tw','br','qa','tr'],
  languages:['eng','zho','jpn','kor','fra','deu','spa','ara','por','ita','rus','hin']
}
export function options(kind:Kind){
  const rank=(code:string)=>{const i=pinned[kind].indexOf(code);return i<0?999:i}
  return Object.entries(lists[kind]).map(([code,[name,en]])=>({
    name,en,code,id:regionPrefix+kind+'/'+code,url:'https://iptv-org.github.io/iptv/'+kind+'/'+code+'.m3u'
  })).sort((a,b)=>rank(a.code)-rank(b.code)||a.name.localeCompare(b.name,'zh-CN'))
}
export const categories:Record<string,string>={
  News:'新闻',Business:'财经',General:'综合',Sports:'体育',Movies:'电影',Series:'剧集',
  Documentary:'纪录',Music:'音乐',Kids:'少儿',Entertainment:'娱乐',Education:'教育',
  Culture:'文化',Travel:'旅游',Weather:'天气',Science:'科学',Animation:'动画',Comedy:'喜剧',
  Lifestyle:'生活',Cooking:'美食',Shop:'购物',Legislative:'议会',
  Undefined:'其他',Outdoor:'户外',Family:'家庭',Classic:'经典',Public:'公共',Auto:'汽车',
  Relax:'休闲',Interactive:'互动',History:'历史',Nature:'自然'
}

// A public directory can include channels for other players, and feeds requiring a local network.
export function compatible(items:Channel[]){
  return items.flatMap(ch=>{
    if(religious(ch))return []
    const urls=ch.urls.filter(raw=>{
      const u=new URL(raw)
      return u.protocol==='https:' && !/^(?:localhost$|.*\.local$|\[|[\d.]+$)/i.test(u.hostname)
        && /\.(m3u8|mp4|webm|m4v)$/i.test(u.pathname)
    })
    const groups=ch.group.split(';').map(s=>categories[s.trim()]||s.trim()).filter(Boolean)
    return urls.length?[{...ch,urls,group:groups[0]||'其他',...(groups.length>1?{groups}:{}),
      name:ch.name.replace(/\s*\[Geo-blocked\]/ig,' · 限地区').replace(/\s*\[Not 24\/7\]/ig,' · 非全天')}]:[]
  })
}

// The 24-hour US newscast on ABC's public About ABC News Live page. The numbered
// event feeds and the Australian broadcaster carry different programmes.
const abcBase='https://abcnews-streams.akamaized.net/hls/live/2023570/abcnewslive_applenews/'
export const abcMaster=abcBase+'master.m3u8'
export const abcLow=abcBase+'master_800.m3u8'
export const abcLiveId='ABCNewsLive.us@SD'
export function abcLines(urls:string[]){
  return [...new Set([abcMaster,abcLow,...urls.filter(url=>
    !/^https:\/\/abcnews-streams\.akamaized\.net\/hls\/live\/2023560\/abcnews(?:hudson)?1\//i.test(url))])]
}
const channels=[
  [abcLiveId,'ABC News Live','美国','ABC',abcMaster,abcLow,'https://jmp2.uk/plu-6508be683a0d700008c534e4.m3u8'],
  ['BBCNews.uk','BBC News','英国','BBC','https://vs-hls-push-ww-live.akamaized.net/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/t=3840/v=pv14/b=5070016/main.m3u8','https://n-5-1.eu.cdn-redge.media/livehls/oeu/mt/live/bbc_news/live.livx/playlist.m3u8'],
  ['NBCNewsNOW.us@SD','NBC News NOW','美国','NBC','https://d1si3n1st4nkgb.cloudfront.net/10502/88896001/hls/master.m3u8?ads.xumo_channelId=88896001'],
  ['GBNews.uk','GB News','英国','GBN','https://live-gbnews.simplestreamcdn.com/live5/gbnews/bitrate1.isml/manifest.m3u8'],
  ['NHKWorldJapan.jp','NHK WORLD JAPAN','日本','NHK','https://media-osa.hls.nhkworld.jp/hls/w/live/master.m3u8'],
  ['DWEnglish.de','DW English','德国','DW','https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8'],
  ['GlobalNews.ca','Global News','加拿大','GN','https://live.corusdigitaldev.com/groupd/live/49a91e7f-1023-430f-8d66-561055f3d0f7/live.isml/.m3u8'],
  ['ABCNews.au@Sydney','ABC News Australia','澳大利亚','AU','https://abc-news-dmd-streams-1.akamaized.net/out/v1/701126012d044971b3fa89406a440133/index.m3u8'],
  ['CNA.sg@SD','CNA · 限地区','新加坡','CNA','https://d2e1asnsl7br7b.cloudfront.net/7782e205e72f43aeb4a48ec97f66ebbe/index.m3u8'],
  ['RaiNews24.it','Rai News 24','意大利','RAI','https://d3k8wzt41aflvx.cloudfront.net/RAINEWS24/Live.m3u8'],
  ['France24.fr@Spanish','France 24 西语','法国','F24','https://live.france24.com/hls/live/2037220-b/F24_ES_HI_HLS/master_5000.m3u8'],
  ['AlJazeeraEnglish.qa','Al Jazeera English','卡塔尔','AJE','https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8'],
  ['TRTWorld.tr','TRT World','土耳其','TRT','https://tv-trtworld.medya.trt.com.tr/master.m3u8'],
  ['News18India.in@SD','News18 India','印度','N18','https://n18syndication.akamaized.net/bpk-tv/News18_India_NW18_MOB/output01/master.m3u8'],
  ['ReutersTV.us@SD','Reuters TV','美国','RE','https://amg00453-reuters-amg00453c1-rakuten-uk-2110.playouts.now.amagi.tv/playlist/amg00453-reuters-reuters-rakutenuk/playlist.m3u8'],
  ['CNBCUK.uk@SD','CNBC UK','英国','CNBC','https://amg01079-nbcuuk-amg01079c2-samsung-gb-1258.playouts.now.amagi.tv/playlist.m3u8'],
  ['LiveNOWfromFOX.us@SD','LiveNOW from FOX','美国','FOX','https://aka-live1050.delivery.roku.com/eaf7d889-16e0-4c14-a299-a2932df9f467/t2-origin/out/v1/live.m3u8']
]
export const globalNews:Source={id:worldId,name:'国际新闻',updated:0,url:newsURL,channels:
  channels.map(([id,name,country,code,...urls])=>({id,name,country,code,urls,group:'国际'}))}

// News feeds have different IDs in the two upstream catalogs. Keep stable channel IDs across app updates.
export function refreshWorld(news:Channel[],free:Channel[],previous:Channel[]){
  const combined=new Map([...news,...free].map(c=>[c.id,c.urls]))
  if(!news.some(x=>x.id==='NBCNewsNOW.us@SD'||x.id==='ABCNewsLive.us@SD')||
    !free.some(x=>x.id==='BBCNews.uk'||x.id==='NHKWorldJapan.jp'))throw Error('国际目录不完整，已保留原清单')
  return globalNews.channels.map(ch=>{
    const candidates=combined.get(ch.id)||[]
    const alternatives=ch.id==='BBCNews.uk'?combined.get('BBCNews.uk@UKHD')||[]:[]
    const old=previous.find(x=>x.id===ch.id)
    const urls=ch.urls.map(base=>{
      if(base===abcMaster||base===abcLow)return base
      const origin=new URL(base).origin
      const matching=[...candidates,...alternatives].find(url=>new URL(url).origin===origin && /\.m3u8$/i.test(new URL(url).pathname))
      return matching||old?.urls.find(url=>new URL(url).origin===origin)||base
    })
    return {...ch,urls}
  })
}

export function includeWorld(initial:Source[]){
  if(initial.some(s=>s.id===worldId))return initial.map(s=>{
    if(s.id!==worldId)return s
    // Lite mode never refreshes the global news feed. Upgrade old offline copies too.
    return {...s,channels:s.channels.map(c=>c.id===abcLiveId?{...c,urls:abcLines(c.urls)}:c)}
  })
  return [...initial,{...globalNews,disabled:initial.find(x=>x.id==='public')?.disabled??false}]
}
