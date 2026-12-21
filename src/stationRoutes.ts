import type {Channel} from './playlist'

// Only these exact, sampled channel paths are eligible. There is no template
// expansion from remote playlist text, user subscriptions or URL parameters.
const national:Record<string,string>={
  '1':'CCTV-1-HQ','2':'CCTV-2-HQ','3':'CCTV-3-HQ','4':'CCTV-4-HQ',
  '5':'CCTV-5-HQ','5+':'CCTV-5PLUS','6':'CCTV-6-HQ','7':'CCTV-7-HQ',
  '8':'CCTV-8-HQ','9':'CCTV-9-HQ','10':'CCTV-10-HQ','11':'CCTV-11-HQ',
  '12':'CCTV-12-HQ','13':'CCTV-13-HQ','14':'CCTV-14-HQ','15':'CCTV-15-HQ','17':'CCTV-17-HQ'
}
// SHANXI-HQ is 陕西, confirmed by the on-screen channel logo. Never use it for 山西.
const satellite:Record<string,string>={
  北京:'BEIJING-HQ',天津:'TIANJIN-HQ',内蒙古:'NEIMENGGU',辽宁:'LIAONING-HQ',黑龙江:'HEILONGJIANG-HQ',
  东方:'DONGFANG-HQ',江苏:'JIANGSU-HQ',浙江:'ZHEJIANG-HQ',东南:'DONGNAN-HQ',江西:'JIANGXI-HQ',
  河南:'HENAN-HQ',湖北:'HUBEI-HQ',湖南:'HUNAN-HQ',广东:'GUANGDONG-HQ',广西:'GUANGXI-HQ',
  海南:'HAINAN-HQ',重庆:'CHONGQING-HQ',四川:'SICHUAN-HQ',贵州:'GUIZHOU-HQ',云南:'YUNNAN-HQ',
  西藏:'XIZANG',陕西:'SHANXI-HQ',甘肃:'GANSU-HQ',青海:'QINGHAI',宁夏:'NINGXIA',新疆:'XINJIANG',深圳:'SHENZHEN-HQ'
}
const regional:Record<string,string>={'卡酷少儿':'KAKU','兵团卫视':'BINGTUAN','山东教育卫视':'SDETV'}
const directFirst=new Set(['广东卫视','江西卫视','河南卫视','重庆卫视','贵州卫视','云南卫视','陕西卫视','青海卫视','宁夏卫视',
  '新疆卫视','辽宁卫视','东方卫视','黑龙江卫视','浙江卫视','甘肃卫视','广西卫视'])
const stream=(key:string)=>'https://shangyan-livod-cdn.cmsrict.com/gitv_live/G_'+key+'/G_'+key+'.m3u8'

// Invoke after merging the official directory with cached and updated feeds.
// Reorder a copy, never write these additions into the fetched source data.
export function mainlandRoutes(ch:Channel,official:boolean,web:boolean){
  const {name,urls,website,code}=ch
  if(official&&website){
    if(code&&website.startsWith('https://tv.cctv.com/')){
      const key=national[code]
      const live=key?[stream(key)]:[]
      const other=urls.filter(u=>u.startsWith('https://www.yangshipin.cn/'))
      return [...new Set([...(code==='8'?live:[]),website,...other,...live,...urls])]
    }
    const area=name.replace(/卫视$/,'')
    const key=Object.prototype.hasOwnProperty.call(satellite,area)?satellite[area]:undefined
    if(key){
      const live=stream(key)
      if(directFirst.has(name))return [...new Set([live,...(ch.pages||[]),...urls])]
      return [...new Set([urls[0],live,...urls])]
    }
    if(name==='安徽卫视')return [...new Set([website,...urls])]
  }
  if(web&&ch.pages?.some(url=>url.includes('nmtv.cn/liveTv#ws-channel='))){
    return [...new Set([...ch.pages,...urls])]
  }
  if(web&&name==='江西少儿'&&ch.pages?.some(url=>url.includes('www.jxntv.cn/live/#ws-channel='))){
    return [...new Set([...ch.pages,...urls])]
  }
  if(web&&name==='CETV-1 综合教育')return [...urls].sort((a,b)=>Number(b.includes('www.yangshipin.cn/'))-Number(a.includes('www.yangshipin.cn/')))
  if(web&&Object.prototype.hasOwnProperty.call(regional,name))return [...new Set([stream(regional[name]),...urls])]
  return urls
}

// Several stations give every subchannel the same page. Carry only the
// locally reviewed label to the isolated player, including on old installs.
const choices:Record<string,Record<string,string>>={
  "https://live.jstv.com/":{
    "优漫卡通":"优漫卡通",
    "江苏城市":"江苏城市",
    "江苏综艺":"江苏综艺",
    "江苏影视":"江苏影视",
    "江苏新闻":"江苏新闻",
    "江苏教育":"江苏教育",
    "江苏体育•休闲":"体育休闲",
    "江苏国际":"江苏国际"
  },
  "https://www.nmtv.cn/liveTv":{
    "内蒙古蒙古语卫视":"内蒙古蒙古语卫视",
    "内蒙古少儿":"少儿频道",
    "内蒙古新闻综合":"新闻综合",
    "内蒙古经济生活":"经济生活",
    "内蒙古文体娱乐":"文体娱乐",
    "内蒙古农牧":"农牧频道",
    "内蒙古蒙语文化":"内蒙古蒙古语文化频道",
    "呼和浩特新闻综合":"呼和浩特",
    "包头新闻综合":"包头",
    "乌海新闻综合":"乌海",
    "赤峰新闻综合":"赤峰",
    "呼伦贝尔新闻综合":"呼伦贝尔",
    "兴安盟新闻综合":"兴安盟",
    "通辽新闻综合":"通辽",
    "锡林郭勒新闻综合":"锡林郭勒",
    "乌兰察布新闻综合":"乌兰察布",
    "鄂尔多斯新闻综合":"鄂尔多斯",
    "巴彦淖尔新闻综合":"巴彦淖尔",
    "阿拉善新闻综合":"阿拉善"
  },
  "https://www.btime.com/btv/btvsy_index":{
    "卡酷少儿":"卡酷少儿",
    "北京文艺":"BRTV文艺",
    "北京纪实科教":"BRTV纪实科教",
    "北京影视":"BRTV影视",
    "北京财经":"BRTV财经",
    "北京体育休闲":"BRTV体育休闲",
    "北京生活":"BRTV i生活",
    "北京新闻":"BRTV新闻"
  },
  "https://www.jxntv.cn/live/":{
    "江西少儿":"少儿频道",
    "江西都市":"都市频道",
    "江西经济生活":"经济生活频道",
    "江西公共农业":"公共·农业频道",
    "江西新闻":"新闻频道",
    "江西陶瓷":"陶瓷频道"
  },
  "https://www.yntv.cn/live.html":{
    "云南少儿":"云南少儿",
    "云南都市":"云南都市",
    "云南娱乐":"云南娱乐",
    "云南康旅":"康旅频道",
    "澜湄国际":"澜湄国际"
  }
}
export function stationChoice(url:string,name:string){
  const options=choices[url]
  const label=options&&Object.prototype.hasOwnProperty.call(options,name)&&options[name]
  return label?url+'#ws-channel='+encodeURIComponent(label):url
}
