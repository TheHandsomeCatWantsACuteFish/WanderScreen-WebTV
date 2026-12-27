import verified from './guovin-verified.json'

export const guovinFeed={
  id:'cn-api',name:'国内地方台 · Guovin IPTV-API',
  url:'https://guovin.github.io/iptv-api/result.m3u'
}

// Exact public HLS URLs sampled from Guovin's result/IPv4/IPv6 lists and releases.
// Some were published as HTTP. Only the individually tested HTTPS forms ship.
export const guovinVerified=new Map(verified.flatMap(({name,urls})=>urls.map(url=>[url,name] as const)))
export const guovinStations=verified

// The current Pages file also advertises a 403, a dead Xining stream,
// and two test cards as channels. Limit exclusions to these exact URLs.
const rejected=new Set([
  'https://hls.gstv.com.cn/49048r/10iv1j.m3u8',
  'https://liveout.xntv.tv/a65jur/90p2i1.m3u8',
  'https://event.pull.hebtv.com/jishi/cp1.m3u8',
  'https://event.pull.hebtv.com/jishi/cp2.m3u8'
])
export function guovinMatch(name:string,url:string){
  const checked=guovinVerified.get(url)
  return !/[?#]/.test(url)&&!rejected.has(url)&&(!checked||checked===name)
}

export function guovinDate(body:string){
  return body.match(/^#EXTINF:[^\r\n]*更新时间[^\r\n]*,(\d{4}-\d{2}-\d{2})(?:\s|$)/m)?.[1]
}
