import {storePreference} from './preferences'
import { useEffect, useMemo, useRef, useState } from 'react'
import { directory, preset } from './catalog'
import { due, rejected, type Source } from './playlist'
import { read, save, sources, update } from './platform'
import { includeWorld,subscribedSource } from './world'
import {includeEditions} from './regional'
import {religious} from './scope'
import {globalFeeds,includeGlobal,indexChannels,selectFeeds,scopedChannel} from './global'
import {chinaFeeds,includeChina} from './mainland'
import { useHealth } from './useHealth'
import {defaultDelivery,type Delivery} from './delivery'

// Changes to retry timestamps and network diagnostics do not change the channel index.
export function useCatalog(list:Source[]){
  const cache=useRef<{sources:Source[];index:ReturnType<typeof indexChannels>}|null>(null)
  const prev=cache.current
  if(prev&&list.length===prev.sources.length&&list.every((s,i)=>{
    const x=prev.sources[i]
    return x.id===s.id&&x.name===s.name&&x.channels===s.channels&&x.lineUpdates===s.lineUpdates&&x.disabled===s.disabled
  }))return prev.index
  const index=indexChannels(list)
  cache.current={sources:list,index}
  return index
}

const initial:Source={id:'public',name:'公共频道',channels:preset,url:directory,updated:0}

export function useLocal<T>(key:string,initial:T){
  const [value,setValue]=useState(()=>read(key,initial))
  useEffect(()=>{storePreference(key,JSON.stringify(value))},[value,key])
  return [value,setValue] as const
}

export function useLibrary(notify:(s:string)=>void){
  const [raw,setList]=useState<Source[]>([])
  const [lite,setMode]=useState(()=>read<boolean>('lite',true)!==false)
  const generation=useRef(0)
  const list=useMemo(()=>selectFeeds(raw,lite),[raw,lite])
  async function setLite(value:boolean){
    if(value===lite)return
    if(!value&&current.current.some(s=>s.partial)){
      try{
        const full=await (await fetch('./channels.json')).json()
        await commit(items=>items.map(s=>s.partial?{...s,partial:false,channels:full[s.id]}:s))
      }catch{notify('无法载入完整频道库');return}
    }
    generation.current++
    storePreference('lite',JSON.stringify(value))
    setMode(value)
    notify(value?'精简模式已开启，范围外的订阅已暂停':'已恢复完整频道库')
  }
  const [ready,setReady]=useState(false)
  const [interval,setIntervalHours]=useLocal('interval',6)
  const [delivery,setConfig]=useState(()=>read<Delivery>('delivery',defaultDelivery))
  function setDelivery(next:Delivery){
    storePreference('delivery',JSON.stringify(next))
    setConfig(next)
  }
  const [busy,setBusy]=useState<string[]>([])
  const current=useRef<Source[]>([])
  const working=useRef(new Set<string>())
  const writes=useRef(Promise.resolve())
  function commit(change:(items:Source[])=>Source[]){
    const next=writes.current.then(async()=>{
      const items=change(current.current)
      await save(items)
      current.current=items
      setList(items)
    })
    writes.current=next.catch(()=>notify('本次更改未能保存，请检查剩余空间'))
    return next
  }
  function replace(s:Source){
    return commit(items=>items.map(x=>x.id===s.id?{...x,disabled:s.disabled}:x))
  }
  function remove(id:string){return commit(items=>items.filter(x=>x.id!==id))}
  function add(s:Source){
    if(!selectFeeds([s],read('lite',true)).length)throw Error('该清单没有当前模式可用的频道')
    if(s.url && subscribedSource(current.current,s.url))throw Error('该订阅地址已经添加')
    return commit(items=>[s,...items])
  }
  async function refresh(id?:string,force=true){
    if(!navigator.onLine){
      if(force)notify('网络未连接，仍可浏览本地频道')
      return
    }
    const epoch=generation.current
    const active=()=>epoch===generation.current
    const available=new Map(selectFeeds(current.current,lite).filter(s=>s.url).map(s=>[s.id,s]))
    const targets=current.current.filter(s=>available.has(s.id)).filter(s=>s.url && !s.disabled && (!id||s.id===id) &&
      (force||due(s,interval)) && !working.current.has(s.id))
    if(!targets.length)return
    targets.forEach(s=>working.current.add(s.id))
    setBusy([...working.current])
    let failures=0
    const pending=[...targets]
    // Group near-simultaneous completions into one IndexedDB transaction and one index rebuild.
    // Slow sources must not block faster ones. Identity checks protect removals and edits.
    let staged=new Map<Source,Source>(),timer=0
    const flush=()=>{
      clearTimeout(timer);timer=0
      if(!staged.size)return
      const changes=staged
      staged=new Map()
      void commit(items=>active()?items.map(item=>changes.get(item)??item):items).catch(()=>{
        failures+=changes.size
      }).finally(()=>{
        for(const item of changes.keys())working.current.delete(item.id)
        setBusy([...working.current])
      })
    }
    async function worker(){
      while(pending.length){
        const prev=pending.shift()!
        let next:Source
        if(!active()){working.current.delete(prev.id);continue}
        try{
          next=await update(available.get(prev.id)!,lite,active)
          if(lite&&next.channels!==prev.channels){
            const hidden=prev.channels.filter(ch=>!scopedChannel(ch,prev.id,true))
            if(hidden.length)next={...next,channels:[...next.channels,...hidden]}
          }
        }
        catch(e){failures++;next=rejected(prev,(e as Error).message)}
        // Select the batch after awaiting. A previous batch may have flushed during the request.
        staged.set(prev,next)
        if(!timer)timer=window.setTimeout(flush,350)
      }
    }
    await Promise.all(Array.from({length:Math.min(3,targets.length)},worker))
    flush()
    await writes.current
    setBusy([...working.current])
    if(force&&active())notify(failures?failures+' 个源更新失败，已保留原频道':'电视源已更新')
  }
  useEffect(()=>{
    async function load(){
      const items=includeWorld(await sources().catch(()=>{notify('读取本地数据失败');return undefined})??[initial])
      async function snapshot(feeds:{id:string}[],path:string,name:string){
        if(!feeds.some(f=>!items.some(s=>s.id===f.id&&!s.partial)))return {}
        try{return await (await fetch(path)).json()}
        catch{notify('未能读取'+name+'频道快照，请更新电视源');return {}}
      }
      const [cached,domestic,regional]=await Promise.all([
        lite?Promise.resolve({}):snapshot(globalFeeds,'./channels.json','全球'),snapshot(chinaFeeds,'./mainland.json','国内'),
        fetch('./regions.json').then(r=>r.json()).catch(()=>({}))
      ])
      const base=includeGlobal(items,lite?regional:cached).map(s=>{
        if(!globalFeeds.some(f=>s.id===f.id))return s
        if(lite&&!items.includes(s))return {...s,partial:true}
        if(!lite&&s.partial&&cached[s.id])return {...s,partial:false,channels:cached[s.id]}
        return s
      })
      const loaded=includeEditions(includeChina(base,domestic),regional)
      current.current=loaded.map(source=>{
        const channels=source.channels.filter(c=>!religious(c))
        return channels.length===source.channels.length?source:{...source,channels}
      })
      if(loaded.some((s,i)=>s.channels.length>current.current[i].channels.length))void save(current.current).catch(()=>notify('旧清单清理未能保存'))
      setList(current.current)
      setReady(true)
    }
    void load()
  },[])
  useEffect(()=>{
    if(!ready||!interval)return
    const tick=()=>{if(!document.hidden)void refresh(undefined,false)}
    tick()
    const timer=window.setInterval(tick,60000)
    for(const ev of ['resume','online','focus','visibilitychange'])window.addEventListener(ev,tick,true)
    return ()=>{
      window.clearInterval(timer)
      for(const ev of ['resume','online','focus','visibilitychange'])window.removeEventListener(ev,tick,true)
    }
  },[interval,ready,lite])
  const catalog=useCatalog(list)
  const health=useHealth(list,catalog.all,raw,ready,!!busy.length,notify)
  return {catalog,list,ready,lite,setLite,interval,setIntervalHours,refresh,busy,add,remove,replace,health,delivery,setDelivery}
}
export type Library=ReturnType<typeof useLibrary>
