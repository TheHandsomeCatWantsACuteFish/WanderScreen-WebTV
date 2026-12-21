import type { Channel } from './playlist'

export const directory = 'https://iptv-org.github.io/iptv/countries/cn.m3u'
// Only accept HTTPS updates for these specific stations on the existing hosts.
const seed = [
  ['LanzhouCultureTourismChannel','兰州文旅','文旅','LZ','https://liveplus.lzr.com.cn/wlpd/HD/live.m3u8'],
  ['GuangzhouTV','广州综合','综合','GZ','https://tencentplaybusiness.gztv.com/live/zonghes.m3u8'],
  ['YichangSanxiaTravelLifeChannel','三峡旅游生活','文旅','SX','https://liveplay.ycrmt.cn/sxgd/lysh.m3u8'],
  ['ZhejiangInternationalChannel','浙江国际','综合','ZJ','https://ali-m-l.cztv.com/channels/lantian/channel10/1080p.m3u8'],
  ['XizangTVTibetan','西藏藏语卫视','综合','XZ','https://live.vtibet.cn/live/ZYWS20261016.stream.m3u8'],
  ['LanzhouComprehensiveNewsChannel','兰州新闻综合','新闻','LZ','https://liveplus.lzr.com.cn/xwzh/HD/live.m3u8'],
  ['HarbinMovieChannel','哈尔滨影视','影视','HRB','https://stream.hrbtv.net/yspd/playlist.m3u8'],
  ['YichangSanxiaGeneralChannel','三峡综合','综合','SX','https://liveplay.ycrmt.cn/sxgd/zhpd.m3u8'],
  ['YanbianCineseComprehensiveChannel','延边汉语综合','综合','YB','https://srs.iybtv.cn/video/YBTV11/index.m3u8'],
  ['HarbinComprehensiveNewsChannel','哈尔滨新闻综合','新闻','HRB','https://stream.hrbtv.net/xwzh/playlist.m3u8'],
  ['JingmenComprehensiveNewsChannel','荆门新闻综合','新闻','JM','https://stream.jmtv.com.cn/xwzh/sd/live.m3u8'],
  ['GuizhouTV','贵州卫视','综合','GZTV','https://gc6b9g2jvpee.gzstv.com/live/20261203zbtest_4K.m3u8']
]

export const preset: Channel[] = seed.map(([id,name,group,code,url], i) => ({
  id: id+'.cn@SD', name, group, code, urls:[url], art:i<5?i:undefined
}))

export function curated(channels: Channel[]) {
  return preset.flatMap(c => {
    const urls = channels.find(x=>x.id===c.id)?.urls.filter(url=>new URL(url).origin===new URL(c.urls[0]).origin)
    return urls?.length ? [{...c, urls}] : []
  })
}
