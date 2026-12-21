import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {batch,check,lines,type Results} from './health'
import type {Source} from './playlist'
import {get,read,save,stored} from './platform'

type Progress={id:string;done:number;total:number}
export function useHealth(sources:Source[],ready:boolean,hours:number,updating:boolean,notify:(message:string)=>void){
  const [enabled,setEnabled]=useState(()=>read('autoHealth',false))
  const [results,setResults]=useState<Results>()
  const [progress,setProgress]=useState<Progress>()
  const running=useRef<{controller:AbortController;urls:string[];id:string}|null>(null)
  const lastAuto=useRef(read('lastAutoHealth',0))
  const live=useRef('')
  const onPlayback=useCallback((url:string)=>{
    live.current=url
    if(!url)return
    // A decoded stream is stronger evidence than a failed probe. Do not record untested URLs.
    setResults(previous=>{
      const check=previous?.get(url)
      return check&&!check.ok?new Map(previous).set(url,{...check,ok:true}):previous
    })
  },[])
  const feeds=useMemo(()=>new Map(sources.filter(source=>!source.disabled)
    .map(source=>[source.id,lines(source)])),[sources])
  const active=useMemo(()=>new Set([...feeds.values()].flat()),[feeds])
  const stop=()=>running.current?.controller.abort()
  function markCycle(){
    lastAuto.current=Date.now()
    localStorage.setItem('lastAutoHealth',String(lastAuto.current))
  }
  function cancel(){
    if(progress?.id==='')markCycle()
    stop()
  }

  useEffect(()=>{
    stored<Results>('lineHealth').then(saved=>setResults(saved instanceof Map?saved:new Map()))
      .catch(()=>setResults(new Map()))
    const pause=()=>{if(document.hidden)stop()}
    document.addEventListener('visibilitychange',pause)
    window.addEventListener('offline',stop)
    window.addEventListener('pause',stop)
    return ()=>{
      stop()
      document.removeEventListener('visibilitychange',pause)
      window.removeEventListener('offline',stop)
      window.removeEventListener('pause',stop)
    }
  },[])

  // Discard results for removed lines. No extra copy of a removed subscription URL is kept.
  useEffect(()=>{
    if(!results||!ready)return
    const retained:Results=new Map()
    for(const [url,result] of results)if(active.has(url))retained.set(url,result)
    if(retained.size!==results.size){setResults(retained);return}
    save(retained,'lineHealth').catch(()=>notify('未能保存线路检测结果'))
  },[active,results,ready])
  useEffect(()=>{
    const current=running.current
    if(current&&((current.id&&!feeds.has(current.id))||current.urls.some(url=>!active.has(url))))stop()
  },[feeds,active])

  async function run(id=''){
    if(!results||!ready||running.current||document.hidden)return
    if(!navigator.onLine){if(id)notify('请联网后再检测');return}
    const now=Date.now()
    if(!id&&(!enabled||!hours||updating||
      (lastAuto.current<=now&&now-lastAuto.current<hours*3600000)))return
    const urls=batch(id?feeds.get(id)||[]:[...active],results,id?0:hours,now)
    if(!urls.length)return
    const controller=new AbortController()
    running.current={controller,urls,id}
    const update=(done:number)=>setProgress({id,done,total:urls.length})
    update(0)
    try{
      const checked=await check(urls,(url,signal)=>get(url,false,signal),controller.signal,update)
      const current=checked.get(live.current)
      if(current&&!current.ok)checked.set(live.current,{...current,ok:true})
      if(checked.size)setResults(previous=>new Map([...(previous||[]),...checked]))
      if(!id&&!controller.signal.aborted)markCycle()
    }finally{
      running.current=null
      setProgress(undefined)
    }
  }
  useEffect(()=>{
    localStorage.setItem('autoHealth',JSON.stringify(enabled))
    if(!enabled||!hours){
      if(running.current?.id==='')stop()
      return
    }
    // Give due catalog updates a chance to finish first.
    let pending=0
    const tick=()=>{
      clearTimeout(pending)
      pending=window.setTimeout(()=>void run(),750)
    }
    tick()
    const timer=window.setInterval(tick,60000)
    window.addEventListener('resume',tick)
    window.addEventListener('online',tick)
    window.addEventListener('focus',tick)
    document.addEventListener('visibilitychange',tick)
    return ()=>{
      clearTimeout(pending);clearInterval(timer)
      window.removeEventListener('resume',tick)
      window.removeEventListener('online',tick)
      window.removeEventListener('focus',tick)
      document.removeEventListener('visibilitychange',tick)
    }
  },[enabled,hours,results,ready,feeds,updating])
  return {enabled,setEnabled,feeds,results,run,progress,cancel,onPlayback}
}
