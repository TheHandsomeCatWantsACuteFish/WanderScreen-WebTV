import {parse,type Channel} from './playlist'
import {classify} from './mainland'
import {religious} from './scope'

// Keep each national feed independent. A failed publisher must not replace the others.
const feeds=[
  ['daily','cn','gchust/iptv-daily/main/playlists/all.m3u'],
  ['satellite','cn','best-fan/iptv-sources/main/cn_province.m3u8'],
  ['ccsh','cn','CCSH/IPTV/main/live.m3u'],
  ['usa1','us','bstillitano/free-iptv/main/playlists/us-1.m3u'],
  ['usa2','us','bstillitano/free-iptv/main/playlists/us-2.m3u'],
  ['checked','us','AdeelWajid/iptv_validated_list/main/playlists/countries/us.m3u'],
  ['checked','tw','AdeelWajid/iptv_validated_list/main/playlists/countries/tw.m3u'],
  ['korean','kr','GoonhoLee/koreaiptv-auto-updater/main/korean_tv.m3u'],
  ['localtv','de','jnk22/kodinerds-iptv/master/iptv/kodi/kodi_tv_local.m3u'],
  ['japan','jp','skinred78/jp-iptv-epg/dist/jp-playlist.m3u'],
  ...['cn','us','uk','ca','kr','de'].map(code=>['doubo',code,'streamline-iptv/iptv-playlists/dist/countries/'+code+'.m3u'])
]
export const supplements=feeds.map(([provider,code,path])=>({provider,code,url:'https://raw.githubusercontent.com/'+path}))
export const supplemental=(provider:string)=>supplements.some(s=>s.provider===provider)

// These two public BBC manifests use literal '=' in the service path, never a query.
const bbcProfiles=new Set(['sd','hd'].map(q=>
  'https://vs-hls-push-ww-live.akamaized.net/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/mobile_wifi_main_'+q+'_abr_v2.m3u8'))
export const bbcProfile=(url:string)=>bbcProfiles.has(url)

// Known station on an expected origin. Paths can rotate while channel identifiers stay stable.
// No custom headers, executable instructions, relays, signed links or arbitrary new hosts.
const fast:Record<string,string>={
  busns:'财经',entns:'娱乐',bgolf:'体育',samri:'剧集',comdy:'娱乐',asdrm:'剧集',kids:'动画',
  pett1:'自然',camng:'户外',travl:'美食',recip:'旅游',news1:'地方台',jpthp:'文化',snyon:'生活',
  goshogi:'休闲',hokkaido:'地方台',tokai:'地方台',krdrm:'剧集'
}
const rakuten:Record<string,string>={
  103:'新闻',90:'新闻',120:'新闻',89:'体育',73:'动画',104:'音乐',105:'音乐',106:'音乐',107:'音乐',113:'娱乐'
}
const local:Record<string,string>={
  'Franken Fernsehen':'stream03.welocal.stream','noa4 Norderstedt':'hls1.wtnet.de',
  'NRWision':'fms.nrwision.de','Tide TV':'h058.video-stream-hosting.de','oldenburg eins':'cdn.oeins.de',
  RFO:'stream01.welocal.stream','Niederbayern TV Passau':'stream03.welocal.stream',
  'Ems TV':'h058.video-stream-hosting.de',
  ...Object.fromEntries(['MyTVplus','OK Merseburg-Querfurt','OK Dessau','OK Magdeburg','OK Salzwedel',
    'BLK Regional TV','MDF.1','PUNKTum','RFH','WTV (OK Wettin)','RAN1','RBW','seenluft24','Sylt1']
    .map(name=>[name,'h056.video-stream-hosting.de']))
}
const domestic:Record<string,string>={
  麻城综合:'video.yscxy.cn:8888',凌云综合:'rtmp.gdlive.gdmain.com',都安综合:'rtmp.gdlive.gdmain.com',
  苏州电影娱乐:'live-auth.51kandianshi.com',杭州综合:'ali-xwl.cztv.com',浙江少儿:'ali-xwl.cztv.com',
  浙江新闻:'ali-xwl.cztv.com',浙江卫视:'ali-xwl.cztv.com',甘肃卫视:'live.gstv.com.cn',三沙卫视:'livessws.hnntv.cn',
  CGTN:'english-livebkali.cgtn.com'
}
// A local station's various codecs, resolutions and city aliases belong under its existing name.
const localBackups:Record<string,[string,string?,string?]>={
  广西卫视:['hlscdn.liangtv.cn'],杭州综合:['play.htv-1.com'],甘肃少儿:['live.gstv.com.cn'],
  泸县新闻综合:['m3u8channel-sm.yunxya.com'],苏州4k:['live-auth.51kandianshi.com','苏州4K'],
  广州综合:['tencentplaygzrb01.gztv.com','广州综合','GuangzhouTV.cn@SD'],
  延边汉语综合:['srs.iyb983.cn','延边汉语综合','YanbianCineseComprehensiveChannel.cn@SD'],
  凌云综合:['lives.myun.tv'],都安综合:['lives.myun.tv']
}
const zhejiang:Record<string,[string,string]>={
  浙江钱江:['02','浙江钱江'],浙江生活:['03','浙江经济生活'],浙江教科影视:['04','浙江教科'],
  浙江民生休闲:['06','浙江民生休闲'],浙江新闻:['07','浙江新闻'],浙江少儿:['08','浙江少儿'],浙江国际:['10','浙江国际']
}
// The key includes the regional feed where the same network carries different programmes.
const stations:Record<string,[string,string,string?]>={
  'CGTN.cn':['english-livetx.cgtn.com','新闻','CGTN'],
  'HuzhouNewsIntegratedChannel.cn@SD':['ali-xwl.cztv.com','新闻','湖州新闻综合'],
  'JiaxingComprehensiveNewsChannel.cn@SD':['ali-xwl.cztv.com','新闻','嘉兴新闻综合'],
  'WenzhouNewsIntegratedChannel.cn@SD':['ali-xwl.cztv.com','新闻','温州新闻综合'],
  'ZhoushanNewsComprehensiveChannel.cn@SD':['ali-xwl.cztv.com','新闻','舟山新闻综合'],
  'YanbianSatelliteTV.cn@SD':['stream2.jlntv.cn','卫视','延边卫视'],
  'KTV.kr':['hlive.ktv.go.kr','议会','KTV 국민방송'],
  'YTN.kr':['ytnlive.ytn.co.kr','新闻','YTN'],
  'TaiwanIndigenousTV.tw@SD':['streamipcfapp.akamaized.net','综合','原住民族电视台'],
  'NRWision.de':['fms.nrwision.de','教育'],
  'Circle.us@SD':['circle-samsung.amagi.tv','娱乐'],
  'GREATromance.uk@UK':['amg01753-narrativeentert-greatchristmas-samsunguk-8atls.amagi.tv','电影'],
  'TheCowboyChannelCanada.ca@SD':['amg17292-amg17292c1-distrotv-us-4170.playouts.now.amagi.tv','体育'],
  'HauntTV.ca@SD':['amg01446-blueantmediacan-haunttvaussam-samsungau-vcnai.amagi.tv','剧集'],
  'NBCLX.us@SD':['dn7vkzd5khpp3.cloudfront.net','娱乐','NBC LX Home'],
  'Fox.us@WTXFTV':['amg00488-foxdigital-fox29philadelphiawtx-vizious-x0v1b.amagi.tv','综合'],
  'KartoonChannel.us@SD':['cdn-apse1-prod.tsv2.amagi.tv','少儿'],
  'TheDesignNetwork.us@Poland':['amg00441-amg00441c1-rakuten-us-6050.playouts.now.amagi.tv','生活'],
  'MovieSphere.us@AU':['amg00353-lionsgatefilmsi-moviesphereaus-samsungau-7qzhf.amagi.tv','电影'],
  'WorldPokerTour.us@UK':['amg00477-samsungelectron-worldpokertour-samsunguk-81igb.amagi.tv','体育'],
  'FoxWeather.us@KTVU':['amg00488-foxdigital-fox2sanfranciscoktvu-vizious-cshim.amagi.tv','新闻'],
  'BloombergTV.us':['www.bloomberg.com','财经'],
  'DogtheBountyHunter.us@UK':['amg00276-amg00276c11-rakuten-uk-3446.playouts.now.amagi.tv','剧集'],
  'GunAzTV.us@SD':['tv.gunaz.tv','综合'],
  'MoconomyEconomyFinanceInfotainment.us':['amogonetworx-moconomy-2-us.tcl.wurl.tv','财经'],
  'RakutenViki.us':['newidco-rakutenviki-2-eu.rakuten.wurl.tv','娱乐'],
  'TennisChannel.us@SD':['cdn-ue1-prod.tsv2.amagi.tv','体育']
}
function station(ch:Channel,provider:string,code:string,u:URL){
  if(provider==='doubo'&&code==='uk'&&ch.id==='BBCNews.uk@Africa'&&bbcProfile(u.href))
    return {id:'BBCNews.uk',name:'BBC News',group:'新闻'}
  if(provider==='ccsh'){
    if(!/^(?:卫视|浙江|儿童|江苏|吉林|四川|广东|甘肃|广西)频道$/.test(ch.group))return
    const zj=zhejiang[ch.name]
    if(zj&&u.host==='ali-xwl.cztv.com'&&(ch.group==='浙江频道'||ch.name==='浙江少儿')){
      if(!new RegExp('^/live/channel'+zj[0]+'(?:720|1080)P(?:new|lxw)\\.m3u8$').test(u.pathname))return
      const name=zj[1]
      return {name,id:name==='浙江国际'?'ZhejiangInternationalChannel.cn@SD':'local:'+name+'.cn',group:classify(name)}
    }
    const line=localBackups[ch.name]
    if(!line||u.host!==line[0])return
    const name=line[1]||ch.name
    return {name,id:line[2]||'local:'+name+'.cn',group:classify(name)}
  }
  if(provider==='usa1'||provider==='usa2'){
    // Check the affiliate call sign as well as the network. Two FOX markets can carry different news.
    const call=ch.id.match(/^Fox\.us@(KDFW|KTTV|WTTG|WJBK|WTVT)$/)?.[1]
    if(call&&u.host==='cdn-uw2-prod.tsv2.amagi.tv'&&u.pathname.includes(call.toLowerCase()+'-vizious/'))
      return {id:ch.id,name:ch.name,group:'综合'}
    if(ch.id==='US1900011ZN'&&u.host==='amg00353-lionsgatestudio-arewethereyet-samsunguk-6h2ju.amagi.tv')
      return {id:'AreWeThereYet.us@SD',name:'Are We There Yet?',group:'剧集'}
    return
  }
  if(provider==='daily'||provider==='satellite'){
    const name=ch.name.replace(/^浙江卫视4K$/,'浙江卫视').replace(/^CGTN英语$/,'CGTN')
    if(domestic[name]!==u.host||/付费|测试|广播|购物/.test(ch.group))return
    return {name,id:name==='CGTN'?'CGTN.cn':'local:'+name+'.cn',group:name==='CGTN'?'新闻':classify(name)}
  }
  if(provider==='localtv'){
    const name=ch.name.replace(/ HD$/,'')
    if(local[name]!==u.host)return
    return {name,id:name.replace(/[^a-z0-9]/gi,'')+'.de',group:'地方台'}
  }
  if(provider==='japan'){
    const match=ch.id.match(/^(?:fastch_v2_([a-z0-9]+)|rch_(\d+))$/)
    if(!match||/年齢制限|成人/.test(ch.name))return
    const group=match[1]?fast[match[1]]:rakuten[match[2]]
    if(typeof group!=='string')return
    if(match[1]?u.host!=='livetv.fastv.jp'||!/^\/channel_assembly\/[A-F0-9]+\/master\.m3u8$/.test(u.pathname):
      !/^cdn-(?:uw2-prod|apne1)\.tsv2\.amagi\.tv$/.test(u.host)||!u.pathname.endsWith('-rakutenjp/playlist.m3u8'))return
    return {name:ch.name.replace(/ \(FAST\)$/,''),id:ch.id+'.jp',group}
  }
  const entry=stations[ch.id]
  if(!entry||entry[0]!==u.host||!ch.id.split('@')[0].endsWith('.'+code))return
  if(ch.id==='BloombergTV.us'){
    if(!/^\/media-manifest\/streams\/(?:phoenix-)?us\.m3u8$/.test(u.pathname))return
    return {id:'BloombergTV.us@US',group:entry[1],name:'Bloomberg TV'}
  }
  const id=ch.id==='NBCLX.us@SD'?'NBCLXHome.us@HD':ch.id
  return {id,group:entry[1],name:entry[2]||ch.name.replace(/ \(\d+p\)$/,'')}
}

export function parseSupplement(body:string,code:string,provider:string){
  if(!supplements.some(s=>s.provider===provider&&s.code===code))return []
  // Only adjacent EXTINF and absolute HTTPS lines. Skip records with player-specific directives.
  const lines=body.split(/\r?\n/)
  const pairs:string[]=[]
  for(let i=1;i<lines.length;i++){
    const info=lines[i-1].trim(),url=lines[i].trim()
    if(!info.startsWith('#EXTINF:')||url.length>320)continue
    if(!/^https:\/\/[a-z0-9.-]+(?::8888)?\/[a-z0-9._:/-]+\.m3u8$/i.test(url)&&!bbcProfile(url))continue
    if(url.includes('..')||url.indexOf('//',8)!==-1)continue
    if(/\/(?:auth|vod|replay|token|signature|secret|password|audio)\/|[a-z0-9_]{48,}/i.test(url))continue
    pairs.push(info,url)
  }
  const rows=new Map<string,Channel>()
  for(const ch of parse(pairs.join('\n'))){
    if(ch.country&&ch.country.toLowerCase()!==code)continue
    for(const url of ch.urls){
      const meta=station(ch,provider,code,new URL(url))
      if(!meta||religious(meta))continue
      const row=rows.get(meta.id)||{...meta,country:code,provider,urls:[] as string[]}
      if(!row.urls.includes(url))row.urls.push(url)
      rows.set(row.id,row)
    }
  }
  return [...rows.values()]
}
