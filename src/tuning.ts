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
export function playOrder(urls:string[],results?:Results,first=-1){
  const lines=routeOrder(urls,results,first)
  if(first>=0)return lines
  const rank=(line:typeof lines[number])=>line.rank===2?2:recentLines.has(line.url)?-1:line.rank
  return lines.sort((a,b)=>rank(a)-rank(b)||(recentLines.get(b.url)||0)-(recentLines.get(a.url)||0))
}

export function searchMatch(index:string,number:number,terms:string[]){
  return terms.every(t=>/^#\d+$/.test(t)?+t.slice(1)===number:index.includes(t))
}
