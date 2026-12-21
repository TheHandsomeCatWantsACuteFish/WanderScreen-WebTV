import {storePreference} from './preferences'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {batchSize,type Results,type Result} from './health'
import {fresh,gapMs,inspectRoute,inspectionPlan,pending,settleMs,week} from './weekly'
import type {Source} from './playlist'
import type {Item} from './global'
import {checkHeaders,get,loadInspections,read,saveInspections,stored} from './platform'

type Progress={id:string;done:number;total:number}
export function useHealth(sources:Source[],items:Item[],raw:Source[],ready:boolean,updating:boolean,notify:(message:string)=>void){
  const [enabled,setEnabled]=useState(()=>read('weeklyHealth',true))
  const [results,setResults]=useState<Results>()
  const [manual,setManual]=useState<Progress>()
  const [live,setLive]=useState({url:'',since:0})
  const [awake,setAwake]=useState(!document.hidden&&navigator.onLine)
  const [clock,setClock]=useState(Date.now)
  const [error,setError]=useState(false)
  const checking=useRef<AbortController|null>(null)
  const last=useRef(0)
  const plan=useMemo(()=>inspectionPlan(items),[items])
  const feeds=useMemo(()=>{
    const out=new Map<string,string[]>()
    for(const s of sources){
      if(s.disabled)continue
      const links=new Set<string>()
      for(const c of s.channels)for(const u of c.urls)if(plan.urls.has(u))links.add(u)
      out.set(s.id,[...links])
    }
    const extra=new Map<string,Set<string>>()
    for(const c of items){
      const pack='pack/'+c.region
      if(!out.has(pack))continue
      for(const url of c.urls)if(c.origins?.[url]?.reviewed&&plan.urls.has(url)){
        if(!extra.has(pack))extra.set(pack,new Set(out.get(pack)))
        extra.get(pack)!.add(url)
      }
    }
    for(const [id,urls] of extra)out.set(id,[...urls])
    return out
  },[sources,plan,items])
  const stop=useCallback(()=>checking.current?.abort(),[])
  const failed=useCallback(()=>{
    setError(true)
    setManual(undefined)
    stop()
  },[stop])
  const onPlayback=useCallback((url:string)=>{
    if(!url){stop();setManual(undefined)}
    setLive(old=>old.url===url?old:{url,since:Date.now()})
  },[stop])
  useEffect(()=>{storePreference('weeklyHealth',JSON.stringify(enabled))},[enabled])
  useEffect(()=>{
    let cancelled=false
    Promise.all([loadInspections(),stored<Results>('lineHealth')]).then(async([checks,prior])=>{
      if(cancelled)return
      if(prior instanceof Map){
        // Legacy probe errors did not distinguish an outage from an invalid URL.
        for(const [url,r] of prior)if(!checks.has(url))checks.set(url,{...r,weekly:true,uncertain:!r.ok})
        await saveInspections(checks,[],true)
      }
      if(!cancelled)setResults(checks)
    }).catch(failed)
    const pause=()=>{stop();setAwake(false);setManual(undefined)}
    const resume=()=>{
      if(document.hidden||!navigator.onLine)return pause()
      setAwake(true);setClock(Date.now())
      setLive(prev=>({...prev,since:Date.now()}))
    }
    document.addEventListener('visibilitychange',resume)
    for(const key of ['offline','pause','pagehide'])window.addEventListener(key,pause)
    for(const key of ['online','resume','pageshow'])window.addEventListener(key,resume)
    return ()=>{
      cancelled=true;stop()
      document.removeEventListener('visibilitychange',resume)
      for(const key of ['offline','pause','pagehide'])window.removeEventListener(key,pause)
      for(const key of ['online','resume','pageshow'])window.removeEventListener(key,resume)
    }
  },[failed,stop])

  const loaded=!!results
  useEffect(()=>{
    if(!loaded||!ready)return
    // Retain checkpoints of disabled feeds and editions paused in lite mode.
    // Physically delete records for subscriptions removed by the viewer.
    const keep=new Set(plan.urls)
    for(const s of raw)for(const c of s.channels)for(const u of c.urls)keep.add(u)
    const removed=[...results!.keys()].filter(url=>!keep.has(url))
    if(!removed.length)return
    setResults(old=>{
      const copy=new Map(old)
      for(const url of removed)copy.delete(url)
      return copy
    })
    void saveInspections([],removed).catch(failed)
  },[loaded,ready,raw,plan,failed])

  const record=useCallback((url:string,value:Result)=>{
    setResults(old=>new Map(old).set(url,value))
    void saveInspections([[url,value]]).catch(failed)
  },[failed])
  useEffect(()=>{
    if(!results||!ready||!live.url||!plan.urls.has(live.url))return
    const at=Date.now(),prior=results.get(live.url)
    if(!prior||prior.ok)return
    // Correct prior failures immediately. Do not create a viewing log of untested addresses.
    record(live.url,{at,weekly:true,ok:true})
  },[plan,live,results,ready,clock,record])

  const queue=useMemo(()=>pending(plan.urls,results||new Map()),[plan,results,clock])
  const done=plan.urls.size-queue.length
  useEffect(()=>{
    if(!results||!awake)return
    let expires=Infinity
    const now=Date.now()
    for(const url of plan.urls){
      const r=results.get(url)
      if(r&&fresh(r,now))expires=Math.min(expires,r.at+week)
    }
    if(!Number.isFinite(expires))return
    const timer=window.setTimeout(()=>setClock(Date.now()),Math.max(50,expires-now+10))
    return ()=>clearTimeout(timer)
  },[plan,results,clock,awake])

  function run(id:string){
    if(!awake||!navigator.onLine){notify('请联网后再检测');return}
    if(!ready||!results||manual||error)return
    const count=pending(feeds.get(id)||[],results).length
    if(!count){notify('这些线路在七天内已检测过');return}
    stop()
    setManual({id,total:Math.min(count,batchSize),done:0})
  }
  function cancel(){stop();setManual(undefined)}
  useEffect(()=>{
    if(!ready||!results||!awake||error||updating||document.hidden||!navigator.onLine)return
    if(!manual&&(!enabled||!live.url))return
    const list=manual?pending(feeds.get(manual.id)||[],results):queue
    const url=list.find(u=>u!==live.url)
    if(!url){if(manual)setManual(undefined);return}
    const controller=new AbortController()
    checking.current=controller
    const {signal}=controller
    const now=Date.now()
    const delay=live.url?Math.max(0,live.since+settleMs-now,last.current+gapMs-now):200
    const timer=window.setTimeout(async()=>{
      if(signal.aborted||document.hidden||!navigator.onLine)return
      last.current=Date.now()
      const result=await inspectRoute(url,plan.pages.has(url),signal,
        (address,token)=>get(address,false,token),checkHeaders)
      if(!result||signal.aborted||document.hidden||!navigator.onLine)return
      last.current=Date.now()
      record(url,manual?{...result,manual:true}:result)
      if(manual)setManual(manual.done+1>=manual.total?undefined:{...manual,done:manual.done+1})
    },delay)
    return ()=>{
      clearTimeout(timer);controller.abort()
      if(checking.current===controller)checking.current=null
    }
  },[enabled,manual,ready,results,awake,updating,error,queue,feeds,plan,live,record])
  const total=plan.urls.size
  const state=error?'无法保存，检测暂停':!loaded||!ready?'正在读取进度':!enabled?'已暂停':
    done===total?'本周已完成':!awake?'等待联网':updating?'等待更新完成':!live.url?'等待播放':queue.length===1&&queue[0]===live.url?'等待换台':'低速检测'
  return {enabled,setEnabled,feeds,results,onPlayback,run,progress:manual,cancel,state,done,total,error}
}
