import {parse,type Channel,type Source} from './playlist'

export const officialId='cn-official'
export const chinaFeeds=[
  {id:'cn-live',name:'国内地方台 · Live',url:'https://raw.githubusercontent.com/ralph2009/live/main/output/live.m3u'},
  {id:'cn-vb',name:'国内地方台 · VB',url:'https://live.zbds.top/tv/iptv4.m3u'},
  {id:'cn-api',name:'国内地方台 · IPTV API',url:'https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/result.m3u'}
]
export const isChinaFeed=(id:string)=>chinaFeeds.some(f=>f.id===id)
const cctvPid=['600001859','600001800','600001801','600001814','600001818','600001817','600108442','600004092','600001803','600004078','600001805','600001806','600001807','600001811','600001809','600001815','600098637','600001810']
const national=[
  ['1','综合'],['2','财经'],['3','综艺'],['4','中文国际（亚洲）'],['5','体育'],['5+','体育赛事'],
  ['6','电影'],['7','国防军事'],['8','电视剧'],['9','纪录'],['10','科教'],['11','戏曲'],
  ['12','社会与法'],['13','新闻'],['14','少儿'],['15','音乐'],['16','奥林匹克'],['17','农业农村']
]
const satellite:Record<string,string>={
  北京:'600002309',天津:'600152137',河北:'600002493',山西:'600190407',内蒙古:'600190401',
  辽宁:'600002505',吉林:'600190405',黑龙江:'600002498',东方:'600002483',江苏:'600002521',
  浙江:'600002520',安徽:'600002532',东南:'600002484',江西:'600002503',山东:'600002513',
  河南:'600002525',湖北:'600002508',湖南:'600002475',广东:'600002485',广西:'600002509',
  海南:'600002506',重庆:'600002531',四川:'600002516',贵州:'600002490',云南:'600190402',
  西藏:'600190403',陕西:'600190400',甘肃:'600190408',青海:'600190406',宁夏:'600190737',
  新疆:'600152138',深圳:'600002481'
}
const standard:Record<string,string>={
  '1':'综合','2':'财经','3':'娱乐','4':'新闻','5':'体育','5+':'体育','6':'电影','8':'剧集','9':'纪录',
  '10':'教育','11':'文化','13':'新闻','14':'少儿','15':'音乐','16':'体育'
}
const pages:Record<string,string>={'5+':'cctv5plus','9':'cctvjilu','14':'cctvchild'}
export const official:Source={
  id:officialId,name:'央视与卫视官网',url:'',updated:0,channels:[
    ...national.map(([num,title],i)=>({id:'CCTV'+num+'.cn',country:'CN',name:'CCTV-'+num+' '+title,code:num,
      pages:['https://www.yangshipin.cn/tv/home?pid='+cctvPid[i]],
      group:'央视',groups:['央视',standard[num]||'综合'],urls:[],
      website:'https://tv.cctv.com/live/'+(pages[num]||'cctv'+num)+'/'})),
    ...Object.entries(satellite).map(([area,pid])=>({id:area+'卫视.cn',country:'CN',name:area+'卫视',
      group:'卫视',groups:['卫视','综合'],urls:[],website:'https://www.yangshipin.cn/tv/home?pid='+pid}))
  ]
}

const localized:Record<string,string>={
 AnhuiTV:'安徽卫视',HebeiTV:'河北卫视',GuangdongSatelliteTV:'广东卫视',GuizhouTV:'贵州卫视',
 YunnanSatelliteTV:'云南卫视',ShenzhenSatelliteTV:'深圳卫视',XinjiangTV1:'新疆卫视',
 XizangTVChinese:'西藏卫视',NeiMonggolTV:'内蒙古卫视',CCTV6:'CCTV-6 电影',CCTV9:'CCTV-9 纪录',
 CCTV4America:'CCTV-4 中文国际（美洲）',CCTV4Europe:'CCTV-4 中文国际（欧洲）',
 DragonTVInternational:'东方卫视国际版',AnshunComprehensiveNewsChannel:'安顺新闻综合',
 JilinCityChannel:'吉林都市',JilinLifestyleChannel:'吉林生活',JilinMovieChannel:'吉林影视',
 JilinRuralChannel:'吉林乡村',JiangxiChildrensChannel:'江西少儿',JiangxiEconomyLifeChannel:'江西经济生活',
 JiangxiCityChannel:'江西都市',JiangxiMovieChannel:'江西影视',JiangxiPublicAgricultureChannel:'江西公共农业',
 NanchangNewsGeneralistChannel:'南昌新闻综合',HunanEconomyChannel:'湖南经视',BaichengTV:'白城电视台'
}
const keyOf=(ch:Channel)=>ch.id.split('.cn')[0]
export function localName(ch:Channel){
  const id=keyOf(ch)
  return Object.prototype.hasOwnProperty.call(localized,id)?localized[id]:ch.name
}
export function domesticKey(ch:Channel){
  return localName(ch).replace(/\s*·\s*(限地区|非全天).*$/,'')
    .replace(/卫视\s*[（(](?:4K|高清)[)）]$/i,'卫视').replace(/(?:高清|4K)$/,'').trim()
}
export function extraCategories(ch:Channel){
  const name=localName(ch)
  if(/^CCTV-/.test(name))return ['央视']
  if(name.includes('卫视'))return ['卫视']
  if(/^CGTN|^CCTV/.test(name))return []
  return ['地方台']
}

// Accept only public, named broadcaster / media CDN hosts, not multicast, private relays,
// arbitrary IP addresses, paid collections, catch-up files or playlists requiring headers.
const hosts=new Set((
 'ali-m-l.cztv.com l.cztvcloud.com idclive.hljtv.com masterpull.hljtv.com bp-resource-dfl.bestv.cn '+
 'tylive.kan0512.com tencentplay.gztv.com tencentplaybusiness.gztv.com stream.sun0769.com hwapi.yntv.net '+
 'jwcdnqx.hebyun.com.cn jwplay.hebyun.com.cn m3u8.channel.dzsm.com m3u8channel-bx.yunxya.com '+
 'm3u8channel.yunxya.com m3u8channel-yj.yunxya.com play.yunxya.com play.kankanlive.com stream.hrbtv.net '+
 'live.gdtv.ah.cn hlscdn.liangtv.cn dxtx.hntv.tv live.wjyanghu.com live-auth.51kandianshi.com www.wxhcgbds.com '+
 'srs.iyb983.cn event.pull.hebtv.com livestream-bt.nmtv.cn live.zzyxxw.com tvpull.hmgbtv.com hplayer1.juyun.tv '+
 'stream.thmz.com zb-live.ynurl.com liveplay-srs.voc.com.cn pull.gltvs.com tvpull.smartwq.cn m3u8channel.ganzitv.com '+
 'lianshui-tv-hls.cm.jstv.com hls.gstv.com.cn pili-live-hls-jrszs.szsnews.com stream.jmtv.com.cn m3u8.channel.wsrtv.com.cn '+
 'liveout.xntv.tv play-live-hls.jxtvcn.com.cn lsfb.avap.jilintv.cn liveplus.lzr.com.cn liveplay.ycrmt.cn '+
 'livepull-tcms.sztv.com.cn live.vtibet.cn live.sxmty.com live.gztv.com srs.ssws.tv sjlivecdn9.cbg.cn '+
 'live.hljtv.com live.sctv.com live.ahwang.cn').split(' '))
function eligible(url:string){
  const u=new URL(url)
  return u.protocol==='https:'&&(!u.port||(u.hostname==='idclive.hljtv.com'&&u.port==='4430'))&&
    (hosts.has(u.hostname)||u.hostname.endsWith('.live.sxmty.com'))&&/\.m3u8$/i.test(u.pathname)&&
    !/\/(?:vod|replay|audio)\//i.test(u.pathname)
}
export function classify(name:string){
  if(name.includes('卫视'))return '卫视'
  if(/新闻|资讯/.test(name))return '新闻'
  if(/影视|电影/.test(name))return '影视'
  if(/娱乐|文艺|综艺/.test(name))return '娱乐'
  if(/少儿|儿童/.test(name))return '少儿'
  if(/体育/.test(name))return '体育'
  if(/财经|经济/.test(name))return '财经'
  if(/旅游|文旅/.test(name))return '文旅'
  if(/教育|科教/.test(name))return '教育'
  if(/生活/.test(name))return '生活'
  if(/纪录|纪实/.test(name))return '纪录'
  return '综合'
}
export function parseChina(body:string){
  // Filter before parsing so a dozen incompatible variants cannot crowd out a usable one.
  const text=body.split(/\r?\n/).filter(line=>line.startsWith('#')||line.trim().startsWith('https://')).join('\n')
  const channels=parse(text).flatMap(ch=>{
    if(!/频道|地方|卫视/.test(ch.group)||/港|澳|台灣|台湾|付费|购物|推广|测试|广播|音乐台/.test(ch.group+' '+ch.name))return []
    const name=ch.name.trim().replace(/^(东方卫视)4K$/,'$1')
    const urls=ch.urls.filter(eligible)
    if(!urls.length||!name||!/[一-龥]/.test(name))return []
    const group=classify(name)
    return [{id:'local:'+name+'.cn',name,country:'CN',group,urls}]
  })
  if(channels.length<8)throw Error('国内电视源内容不完整')
  return channels
}

export function includeChina(list:Source[],snapshot:Record<string,Channel[]>){
  const disabled=list.find(s=>s.id==='public')?.disabled??false
  const result=list.map(s=>s.id===officialId?{...official,disabled:s.disabled}:s)
  if(!result.some(s=>s.id===officialId))result.push({...official,disabled})
  for(const feed of chinaFeeds){
    if(!result.some(s=>s.id===feed.id)) result.push({...feed,updated:0,disabled,channels:snapshot[feed.id]||[]})
  }
  return result
}
