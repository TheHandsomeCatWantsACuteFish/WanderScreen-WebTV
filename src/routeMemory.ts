import {clearRecentLines} from './tuning'
import {preference,storePreference} from './preferences'
import type {Item} from './global'

type Station=Pick<Item,'uid'|'urls'> & {aliases?:string[]}
type Hint={line:number;size?:number;at:number}
const legacy='recentLineHints'
const prefix='lastLine.'
const count=16

// A hint can only reorder existing candidates. Never save an additional
// copy of a stream address, which may include private subscription tokens.
function code(value:string){
  let n=0
  for(let i=0;i<value.length;i++)n=(Math.imul(n,31)+value.charCodeAt(i))|0
  return n
}
const bucket=(uid:string)=>prefix+(code(uid)&(count-1))
const cache=new Map<string,{raw:string;entries:Record<string,Hint>}>()
function read(key:string):Record<string,Hint>{
  try{
    const raw=preference(key)||'{}'
    const hit=cache.get(key)
    if(hit?.raw===raw)return hit.entries
    const entries=JSON.parse(raw)
    if(entries&&typeof entries==='object'&&!Array.isArray(entries)){
      cache.set(key,{raw,entries})
      return entries
    }
  }catch{/* Ignore a damaged local preference. */}
  return {}
}
export function preferredLine(item?:Station,now=Date.now()){
  if(!item?.urls.length||preference('record')==='false')return
  const ids=[...new Set([item.uid,...(item.aliases||[])])]
  let latest:Hint|undefined
  for(const id of ids){
    const h=read(bucket(id))[id]
    if(h&&h.at<=now&&Number.isInteger(h.line)&&(!latest||h.at>latest.at))latest=h
  }
  if(!latest){
    try{
      const prior=JSON.parse(preference(legacy)||'[]')
      if(Array.isArray(prior))latest=prior.find(h=>h&&ids.includes(h.uid)&&h.at<=now&&Number.isInteger(h.line))
    }catch{/* Old releases stored an array. */}
  }
  if(!latest)return
  const matches=item.urls.filter(u=>code(u)===latest.line&&(latest.size===undefined||u.length===latest.size))
  if(matches.length===1)return matches[0]
}

// Partition by channel ID so a large catalogue never has to be rewritten
// on every channel change. The recent viewing list has a separate limit.
export function saveLine(uid:string,url:string,now=Date.now()){
  if(!uid||!url||preference('record')==='false')return
  const key=bucket(uid),entries={...read(key)}
  entries[uid]={line:code(url),size:url.length,at:now}
  storePreference(key,JSON.stringify(entries))
}
export function clearLines(){
  cache.clear()
  clearRecentLines()
  storePreference(legacy,'[]')
  for(let i=0;i<count;i++)storePreference(prefix+i,'{}')
}

export function forgetLine(item:Station){
  clearRecentLines(item.urls)
  const ids=new Set([item.uid,...(item.aliases||[])])
  const buckets=new Map<string,Record<string,Hint>>()
  for(const id of ids){
    const key=bucket(id)
    if(!Object.prototype.hasOwnProperty.call(read(key),id))continue
    if(!buckets.has(key))buckets.set(key,{...read(key)})
    delete buckets.get(key)![id]
  }
  for(const [key,entries] of buckets)storePreference(key,JSON.stringify(entries))
  // Older installs can fall back to this array if the per-channel entry is gone.
  try{
    const previous=JSON.parse(preference(legacy)||'[]')
    if(!Array.isArray(previous))return
    const next=previous.filter(h=>h&&!ids.has(h.uid))
    if(next.length!==previous.length)storePreference(legacy,JSON.stringify(next))
  }catch{/* Ignore a damaged legacy preference. */}
}
