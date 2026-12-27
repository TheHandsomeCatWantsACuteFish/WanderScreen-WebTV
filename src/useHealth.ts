import {storePreference} from './preferences'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {batchSize,type Results,type Result} from './health'
import {fresh,gapMs,inspectRoute,inspectionPlan,pending,settleMs,week} from './weekly'
import type {Source} from './playlist'
import type {Item} from './global'
import type {Maintenance} from './maintenance'
import {checkHeaders,get,loadInspections,read,saveInspections,stored} from './platform'

type Progress={id:string;done:number;total:number;selection?:Set<string>}
export function useHealth(sources:Source[],items:Item[],raw:Source[],ready:boolean,updating:boolean,notify:(message:string)=>void,maintenance:Maintenance={}){
  const {waitForIdle,manualByDefault}=maintenance
  const preference=manualByDefault?'tvAutoChecks':'weeklyHealth'
  const [enabled,setEnabled]=useState(()=>read(preference,!manualByDefault))
  const [results,setResults]=useState<Results>()
  const [manual,setManual]=useState<Progress>()
  const [live,setLive]=useState({url:'',since:0,connecting:false})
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
  const onPlayback=useCallback((url:string,connecting=false)=>{
    // Do not lose a manual scan when changing channels. The next probe waits
    // for the playback grace period and skips the active stream.
    if(!url){stop();setManual(job=>job?{...job}:undefined)}
    setLive(old=>old.url===url&&old.connecting===connecting?old:{url,since:Date.now(),connecting})
  },[stop])
  useEffect(()=>{storePreference(preference,JSON.stringify(enabled))},[enabled,preference])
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
    const waiting=pending(feeds.get(id)||[],results)
    if(!waiting.length){notify('这些线路在七天内已检测过');return}
    const count=waiting.filter(url=>url!==live.url).length
    if(!count){notify('已跳过正在播放的线路');return}
    stop()
    setManual({id,total:Math.min(count,batchSize),done:0})
  }
  function runCountries(selected:ReadonlySet<string>){
    if(!selected.size){notify('请先选择国家');return}
    if(!awake||!navigator.onLine){notify('请联网后再检测');return}
    if(!ready||!results||error){notify('检测进度不可用，请稍后重试');return}
    if(manual||updating){notify('请等待当前任务完成');return}
    // Snapshot only eligible routes. A later feed refresh cannot silently expand this job.
    const eligible=inspectionPlan(items,selected).urls
    const selection=new Set(pending(eligible,results).filter(url=>url!==live.url))
    if(!selection.size){notify('没有待检线路，已跳过大陆、在播及七天内检测过的线路');return}
    stop()
    setManual({id:'countries',selection,total:selection.size,done:0})
  }
  function cancel(){stop();setManual(undefined)}
  useEffect(()=>{
    if(!ready||!results||!awake||error||updating||live.connecting||document.hidden||!navigator.onLine)return
    if(!manual&&(!enabled||!live.url))return
    const list=manual&&!manual.selection?pending(feeds.get(manual.id)||[],results):queue
    const url=list.find(u=>u!==live.url&&(!manual?.selection||manual.selection.has(u)))
    if(!url){if(manual)setManual(undefined);return}
    const controller=new AbortController()
    checking.current=controller
    const {signal}=controller
    const now=Date.now()
    const delay=live.url?Math.max(0,live.since+settleMs-now,last.current+gapMs-now):manual?.selection?700:200
    const timer=window.setTimeout(async()=>{
      if(waitForIdle)await waitForIdle()
      if(signal.aborted||document.hidden||!navigator.onLine)return
      last.current=Date.now()
      const result=await inspectRoute(url,plan.pages.has(url),signal,
        (address,token)=>get(address,false,token),checkHeaders)
      if(!result||signal.aborted||document.hidden||!navigator.onLine)return
      last.current=Date.now()
      record(url,manual?{...result,manual:true}:result)
      if(manual){
        if(manual.selection&&manual.done+1>=manual.total)notify('已完成 '+manual.total+' 条线路检测')
        setManual(manual.done+1>=manual.total?undefined:{...manual,done:manual.done+1})
      }
    },delay)
    return ()=>{
      clearTimeout(timer);controller.abort()
      if(checking.current===controller)checking.current=null
    }
  },[enabled,manual,ready,results,awake,updating,error,queue,feeds,plan,live,record,waitForIdle])
  const total=plan.urls.size
  const state=error?'无法保存，检测暂停':!loaded||!ready?'正在读取进度':
    manual?(updating?'检测等待更新完成':live.connecting?'检测等待播放稳定':'手动检测中'):!enabled?'已暂停':
    done===total?'本周已完成':!awake?'等待联网':updating?'等待更新完成':!live.url?'等待播放':queue.length===1&&queue[0]===live.url?'等待换台':'低速检测'
  return {enabled,setEnabled,feeds,results,onPlayback,run,runCountries,progress:manual,cancel,state,done,total,error}
}
