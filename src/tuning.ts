import type {Results} from './health'
import {week} from './weekly'
import {abcLow,abcMaster} from './world'

const recentFor=24*3600000
export function recentCheck(url:string,results?:Results,now=Date.now()){
  const result=results?.get(url)
  return result && !result.uncertain && result.at<=now && now-result.at<(result.weekly?week:recentFor)?result.ok:undefined
}

// Keep source numbers stable in the selector, including when a fallback is tried first.
export function routeOrder(urls:string[],results?:Results,first=-1,now=Date.now()){
  return urls.map((url,index)=>{
    const status=recentCheck(url,results,now)
    return {url,index,rank:index===first?-1:status===true?0:status===false?2:1}
  }).sort((a,b)=>a.rank-b.rank||a.index-b.index)
}

export const normalizeText=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[\s·._-]+/g,' ').trim()
export function searchTerms(query:string){
  const text=normalizeText(query)
  return text?text.split(' '):[]
}
export function matches(index:string,terms:string[]){
  return terms.every(term=>index.includes(term))
}

export function rowRange(count:number,scroll:number,height:number,pitch:number){
  if(count<=100)return {start:0,end:count}
  const extra=8
  const visible=Math.ceil(height/pitch)+1
  const first=Math.min(Math.max(0,Math.floor(scroll/pitch)),Math.max(0,count-visible))
  return {start:Math.max(0,first-extra),end:Math.min(count,first+visible+extra)}
}

// Session-only success hints. Never persist subscription URLs or move a failed probe ahead of a healthy one.
const recentLines=new Map<string,number>()
const faults=new Map<string,{at:number;reason:string}>()
export function rememberFailure(url:string,reason:string){
  recentLines.delete(url)
  faults.delete(url)
  faults.set(url,{at:Date.now(),reason})
  if(faults.size>80)faults.delete(faults.keys().next().value!)
}
export function lastFailure(url:string,now=Date.now()){
  const f=faults.get(url)
  return f&&f.at<=now&&now-f.at<10*60000?f.reason:''
}
export function playbackIssue(kind:string,code=0){
  if(kind==='unavailable')return '原站暂不可播'
  if(kind==='timeout')return '等待画面超时'
  if(kind==='network'||code===2001||code===2002)return '网络连接失败'
  if(kind==='ended')return '直播已结束'
  if(code===403||code===401||code===451)return '原站限制访问（'+code+'）'
  if(code===404||code===410)return '播放地址失效（'+code+'）'
  if(code===2004)return '原站未返回视频'
  if(code>=400&&code<600)return '原站响应 '+code
  if(code>=3000&&code<5000)return '视频格式或解码异常'
  return '未能播放'
}
export function lineLabel(url:string,web:boolean,results?:Results){
  const source=web?'内嵌 · '+pageLabel(url):url===abcMaster?'ABC 直连 · 自动':url===abcLow?'ABC 直连 · 省流':''
  const check=recentCheck(url,results)
  const status=lastFailure(url)||(recentLines.has(url)?'播放成功':web?'':check===true?'清单可达':check===false?'清单异常':'')
  return [source,status].filter(Boolean).join(' · ')||'未检测'
}
export function clearRecentLines(urls?:readonly string[]){
  if(!urls)recentLines.clear()
  else for(const url of urls)recentLines.delete(url)
}
export function rememberLine(url:string){
  faults.delete(url)
  recentLines.delete(url)
  recentLines.set(url,Date.now())
  if(recentLines.size>80)recentLines.delete(recentLines.keys().next().value!)
}

export function pageLabel(url:string){
  const host=new URL(url).hostname
  const names:Record<string,string>={
    'tv.cctv.com':'央视网','www.yangshipin.cn':'央视频','m-live.cctvnews.cctv.com':'央视新闻',
    'www.tdm.com.mo':'澳广视','www.1905.com':'1905 电影网','media.heanet.ie':'议会电视','www.channelnewsasia.com':'CNA',
    'www.cbsnews.com':'CBS News','www.bloomberg.com':'Bloomberg',
    'apphhplushttps.sxrtv.com':'山西台','www.nmtv.cn':'内蒙古台','www.gzstv.com':'贵州台',
    'www.hebtv.com':'河北台','live.kankanews.com':'看看新闻','live.jstv.com':'江苏台','www.cztv.com':'浙江台',
    'static.hntv.tv':'大象新闻','m.gdtv.cn':'荔枝网','www.hndyjyfw.gov.cn':'河南台','live.fjtv.net':'福建台','www.jxntv.cn':'江西台','tv.gxtv.cn':'广西台','www.sztv.com.cn':'深圳台'
  }
  return names[host]||host.replace(/^www\./,'')
}
export function playOrder(urls:string[],results?:Results,first=-1,preferred?:string){
  const lines=routeOrder(urls,results,first)
  // Playback failure outweighs an earlier successful playlist probe. Retain every
  // fallback, but stop retrying a broken route first on every channel change.
  const rank=(line:typeof lines[number])=>{
    if(line.index===first)return -5
    if(lastFailure(line.url))return 5
    if(line.rank===2)return 4
    if(line.url===preferred)return -4
    if(recentLines.has(line.url))return -3
    if(line.url===abcMaster)return -2
    if(line.url===abcLow)return -1
    if(line.rank===0)return 0
    return 1
  }
  lines.sort((a,b)=>rank(a)-rank(b)||(recentLines.get(b.url)||0)-(recentLines.get(a.url)||0))
  // Try a different server before another bitrate from the same server. Keep manual
  // choices, health tiers, official page positions and the original line numbers.
  const seen=new Set<string>()
  const host=(url:string)=>/^https?:\/\/([^/]+)\/[^?#]*\.m3u8(?:[?#]|$)/i.exec(url)?.[1].toLowerCase()
  for(let i=0;i<lines.length;){
    const current=lines[i],server=host(current.url)
    if(!server||rank(current)<0){
      if(server)seen.add(server)
      i++
      continue
    }
    const preferred:typeof lines=[],other:typeof lines=[]
    let end=i
    while(end<lines.length&&rank(lines[end])===rank(current)){
      const key=host(lines[end].url)
      if(!key)break
      if(seen.has(key))other.push(lines[end])
      else{seen.add(key);preferred.push(lines[end])}
      end++
    }
    lines.splice(i,end-i,...preferred,...other)
    i=end
  }
  return lines
}

// A catalogue update must not restart the decoder. Keep the attempted prefix
// (including manual skips) and replace only the untried part of the queue.
export function reconcilePlan(plan:ReturnType<typeof playOrder>,at:number,urls:string[],results?:Results,preferred?:string){
  if(plan.length===urls.length&&plan.every(r=>urls[r.index]===r.url))return plan
  const past=plan.slice(0,at+1)
  const tried=new Set(past.map(r=>r.url))
  return [...past,...playOrder(urls,results,-1,preferred).filter(r=>!tried.has(r.url))]
}

export function searchMatch(index:string,number:number,terms:string[]){
  return terms.every(t=>/^#\d+$/.test(t)?+t.slice(1)===number:index.includes(t))
}
