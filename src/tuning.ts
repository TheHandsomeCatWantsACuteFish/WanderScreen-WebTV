import type {Results} from './health'

const recentFor=24*3600000
export function recentCheck(url:string,results?:Results,now=Date.now()){
  const result=results?.get(url)
  return result && result.at<=now && now-result.at<recentFor?result.ok:undefined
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
export function rememberLine(url:string){
  recentLines.delete(url)
  recentLines.set(url,Date.now())
  if(recentLines.size>80)recentLines.delete(recentLines.keys().next().value!)
}

export function pageLabel(url:string){
  const host=new URL(url).hostname
  const names:Record<string,string>={
    'tv.cctv.com':'央视网','www.yangshipin.cn':'央视频','m-live.cctvnews.cctv.com':'央视新闻',
    'media.heanet.ie':'议会电视','www.channelnewsasia.com':'CNA',
    'www.cbsnews.com':'CBS News','www.bloomberg.com':'Bloomberg'
  }
  return names[host]||host.replace(/^www\./,'')
}
export function playOrder(urls:string[],results?:Results,first=-1){
  const lines=routeOrder(urls,results,first)
  const rank=(line:typeof lines[number])=>first>=0||line.rank===2?line.rank:recentLines.has(line.url)?-1:line.rank
  if(first<0)lines.sort((a,b)=>rank(a)-rank(b)||(recentLines.get(b.url)||0)-(recentLines.get(a.url)||0))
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

export function searchMatch(index:string,number:number,terms:string[]){
  return terms.every(t=>/^#\d+$/.test(t)?+t.slice(1)===number:index.includes(t))
}
