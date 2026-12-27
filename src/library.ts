import {storePreference} from './preferences'
import { useEffect, useMemo, useRef, useState } from 'react'
import { directory, preset } from './catalog'
import { accept, due, parse, rejected, webUrl, type Channel, type Source } from './playlist'
import { editionBatch, fileText, read, save, sources, update } from './platform'
import { includeWorld,subscribedSource } from './world'
import {editions,includeEditions} from './regional'
import {religious} from './scope'
import {globalFeeds,includeGlobal,indexChannels,personalSource,selectFeeds,scopedChannel} from './global'
import {chinaFeeds,includeChina} from './mainland'
import { useHealth } from './useHealth'
import {defaultDelivery,type Delivery} from './delivery'
import {countryUpdates,type Maintenance} from './maintenance'
import {needsRetry} from './sourceFilter'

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
type PersonalChange={source?:Source;name?:string;address?:string;file?:File;signal?:AbortSignal}
let nextPersonalId=0

async function startupRead<T>(work:Promise<T>,timeoutMs:number){
  if(!timeoutMs)return work
  let timer=0
  try{
    return await Promise.race([work,new Promise<never>((_,reject)=>{
      timer=window.setTimeout(()=>reject(Error('读取超时')),timeoutMs)
    })])
  }finally{clearTimeout(timer)}
}

function validChannels(channels:Channel[]){
  const strings=(xs:string[])=>Array.isArray(xs)&&xs.every(x=>typeof x==='string')
  return Array.isArray(channels)&&channels.every(c=>c&&typeof c.id==='string'&&
    typeof c.name==='string'&&typeof c.group==='string'&&strings(c.urls)&&
    (c.groups==null||strings(c.groups))&&(c.pages==null||strings(c.pages))&&
    (c.website==null||typeof c.website==='string')&&(c.country==null||typeof c.country==='string'))
}

function validFeeds(value:Source[]){
  return Array.isArray(value)&&value.every(s=>s&&typeof s.id==='string'&&typeof s.name==='string'&&
    typeof s.url==='string'&&validChannels(s.channels))
}

export function useLocal<T>(key:string,initial:T){
  const [value,setValue]=useState(()=>read(key,initial))
  useEffect(()=>{storePreference(key,JSON.stringify(value))},[value,key])
  return [value,setValue] as const
}

export function useLibrary(notify:(s:string)=>void,startupTimeout=0,maintenance:Maintenance={}){
  const {waitForIdle,manualByDefault}=maintenance
  const [raw,setList]=useState<Source[]>([])
  // A timed-out read is not an empty database. Never overwrite subscriptions
  // with the bundled directory, even if the original transaction completes late.
  const temporary=useRef(false)
  const readOnlyMessage='本次使用内置频道，重启后重试读取订阅'
  const [lite,setMode]=useState(()=>read<boolean>('lite',true)!==false)
  const generation=useRef(0)
  const jobs=useRef(new Map<AbortController,{automatic:boolean;ids:Set<string>}>())
  const stoppedAt=useRef(new Map<string,number>())
  function cancelJobs(reason:'user'|'mode'|'automatic'){
    for(const [controller,job] of jobs.current){
      if(reason==='automatic'&&!job.automatic)continue
      if(reason==='user')for(const id of job.ids)stoppedAt.current.set(id,Date.now())
      controller.abort()
    }
    if(reason==='user')notify('已停止更新，已保存的清单继续可用')
  }
  const list=useMemo(()=>selectFeeds(raw,lite),[raw,lite])
  const retryCount=list.filter(needsRetry).length
  async function setLite(value:boolean){
    if(value===lite)return
    if(temporary.current){notify(readOnlyMessage);return}
    if(!value&&current.current.some(s=>s.partial)){
      try{
        const full=await startupRead(fetch('./channels.json').then(r=>r.json()),startupTimeout)
        if(!globalFeeds.every(f=>validChannels(full[f.id])))throw Error('频道库格式异常')
        await commit(items=>items.map(s=>s.partial?{...s,partial:false,channels:full[s.id]}:s))
      }catch{notify('无法载入完整频道库');return}
    }
    generation.current++
    cancelJobs('mode')
    storePreference('lite',JSON.stringify(value))
    setMode(value)
    notify(value?'精简模式已开启，范围外的订阅已暂停':'已恢复完整频道库')
  }
  const [ready,setReady]=useState(false)
  // Older TV builds wrote their automatic defaults even when the user never
  // opened Settings. Store the new TV opt-ins separately on upgrade.
  const [interval,storeInterval]=useLocal(manualByDefault?'tvUpdateHours':'interval',manualByDefault?0:6)
  function setIntervalHours(hours:number){
    if(!hours)cancelJobs('automatic')
    storeInterval(hours)
  }
  const [delivery,setConfig]=useState(()=>read<Delivery>('delivery',defaultDelivery))
  function setDelivery(next:Delivery){
    storePreference('delivery',JSON.stringify(next))
    setConfig(next)
  }
  const [busy,setBusy]=useState<string[]>([])
  const current=useRef<Source[]>([])
  const working=useRef(new Set<string>())
  const writes=useRef(Promise.resolve())
  const editing=useRef(new Set<string>())
  function commit(change:(items:Source[])=>Source[],background=false){
    const next=writes.current.then(async()=>{
      if(background&&waitForIdle)await waitForIdle()
      if(temporary.current)throw Error(readOnlyMessage)
      const items=change(current.current)
      if(items===current.current)return
      try{await save(items)}
      catch{throw Error('本次更改未能保存，请检查剩余空间')}
      current.current=items
      setList(items)
    })
    writes.current=next.catch(e=>notify((e as Error).message))
    return next
  }
  function retireSource(id:string){
    stoppedAt.current.delete(id)
    for(const [controller,job] of jobs.current){
      if(job.ids.size===1&&job.ids.has(id))controller.abort()
    }
  }
  async function replace(s:Source){
    await commit(items=>items.map(x=>x.id===s.id?{...x,disabled:s.disabled}:x))
    if(s.disabled)retireSource(s.id)
  }
  async function remove(id:string){
    await commit(items=>items.filter(x=>x.id!==id))
    retireSource(id)
  }
  function add(s:Source){
    return commit(items=>{
      if(!selectFeeds([s],read('lite',true)).length)throw Error('该清单没有当前模式可用的频道')
      if(items.some(old=>old.id===s.id)||s.url&&subscribedSource(items,s.url))throw Error('该订阅地址已经添加')
      return [s,...items]
    })
  }
  async function savePersonal({source,name,address='',file,signal}:PersonalChange){
    if(!ready)throw Error('正在读取本机频道，请稍候')
    if(temporary.current)throw Error(readOnlyMessage)
    if(source&&!personalSource(source.id))throw Error('只可编辑个人电视源')
    const entered=address.trim()
    const url=entered?webUrl(entered).split('#')[0]:source?.url||''
    if((entered&&!url)||(!source&&!file&&!url))throw Error('请填写有效的 HTTP 或 HTTPS 订阅地址')
    if(file&&url)throw Error('请选择本地文件或填写订阅地址')
    const title=(name??source?.name??'').trim().slice(0,40)
    if(source&&!title)throw Error('请输入电视源名称')
    const id=source?.id||'personal-'+Date.now().toString(36)+'-'+(++nextPersonalId)
    const key=url?'url:'+url:'file:'+id
    const epoch=generation.current
    function check(items:Source[]){
      if(signal?.aborted)throw Error('已取消')
      if(epoch!==generation.current)throw Error('频道范围已改变，请重新操作')
      if(source&&!items.some(s=>s.id===id&&s.url===source.url))throw Error('原订阅已变更，请重新打开')
      if(url&&subscribedSource(items,url,id))throw Error('该订阅地址已经添加')
    }
    check(current.current)
    if(editing.current.has(key)||editing.current.has(id))throw Error('正在处理这份订阅，请稍候')
    editing.current.add(key)
    editing.current.add(id)
    try{
      const label=title||file?.name||new URL(url).hostname
      const base:Source=source?{...source,name:label,url}:{id,name:label,url,channels:[],updated:0}
      const changed=!source||!!file||!!entered&&url!==source.url.split('#')[0]
      let verified:Source|undefined
      if(file)verified=accept(base,parse(await fileText(file)))
      else if(changed){
        const active=()=>!signal?.aborted&&epoch===generation.current
        verified=await update(base,lite,active,signal?editionBatch(signal):undefined)
      }
      if(verified&&!selectFeeds([verified],lite).length)throw Error('该清单没有当前模式可用的频道')
      // Revalidate inside the serialized write. A late response must never
      // revive a removed feed or overwrite a newer enable/disable decision.
      check(current.current)
      await commit(items=>{
        check(items)
        if(!source)return [verified!,...items]
        return items.map(s=>{
          if(s.id!==id)return s
          if(verified)return {...verified,disabled:s.disabled}
          // Name-only edits work offline and preserve out-of-scope channels.
          const first=s.channels[0]
          const direct=s.url&&s.channels.length===1&&first.id==='direct'&&first.urls.length===1&&first.urls[0]===s.url
          const channels=direct?[{...first,name:label}]:s.channels
          return {...s,name:label,channels}
        })
      })
      if(source&&changed)retireSource(id)
      return id
    }finally{
      editing.current.delete(key)
      editing.current.delete(id)
    }
  }
  async function refresh(id?:string|ReadonlySet<string>,force=true,retryOnly=false){
    if(temporary.current){if(force)notify(readOnlyMessage);return}
    if(!navigator.onLine){
      if(force)notify('网络未连接，仍可浏览本地频道')
      return
    }
    const epoch=generation.current
    const controller=new AbortController()
    const active=()=>epoch===generation.current&&!controller.signal.aborted
    const visible=selectFeeds(current.current,lite)
    const scope=typeof id==='object'?countryUpdates(visible,id,lite):undefined
    const extra=scope?.extra??[]
    const available=new Map([...visible,...extra].filter(s=>s.url).map(s=>[s.id,s]))
    const targets=[...current.current,...extra].filter(s=>available.has(s.id)).filter(s=>s.url && !s.disabled && (scope?scope.ids.has(s.id):!id||s.id===id) &&
      (!retryOnly||needsRetry(s)) && (force||due(s,interval)&&Date.now()>=(stoppedAt.current.get(s.id)??0)+interval*3600000) && !working.current.has(s.id))
    if(!targets.length){if(scope)notify('所选国家没有可更新的已启用清单');return}
    const ids=new Set(targets.map(s=>s.id))
    jobs.current.set(controller,{automatic:!force,ids})
    for(const id of ids){working.current.add(id);stoppedAt.current.delete(id)}
    function release(id:string){ids.delete(id);working.current.delete(id)}
    setBusy([...working.current])
    let failures=0,partials=0,completed=0,saveFailed=false
    const pending=[...targets]
    const download=editionBatch(controller.signal)
    // Group near-simultaneous completions into one IndexedDB transaction and one index rebuild.
    // Slow sources must not block faster ones. Identity checks protect removals and edits.
    let staged=new Map<Source,Source>(),timer=0
    const flush=()=>{
      clearTimeout(timer);timer=0
      if(!staged.size)return
      const changes=staged
      staged=new Map()
      void commit(items=>{
        if(!active())return items
        const applied:Source[]=[]
        const next=items.map(item=>{
          const replacement=changes.get(item)
          if(!replacement)return item
          applied.push(replacement)
          return replacement
        })
        for(const source of extra){
          const added=changes.get(source)
          if(!added||next.some(s=>s.id===source.id||s.url===source.url))continue
          if(added.channels.length)next.push(added)
          applied.push(added)
        }
        for(const entry of applied){
          if(entry.error)failures++
          else if(entry.pendingInputs?.length)partials++
          else completed++
        }
        return applied.length?next:items
      },true).catch(()=>{saveFailed=true}).finally(()=>{
        for(const item of changes.keys())release(item.id)
        setBusy([...working.current])
      })
    }
    async function worker(){
      while(pending.length){
        const prev=pending.shift()!
        let next:Source
        const enabled=()=>active()&&(extra.includes(prev)||current.current.includes(prev))
        if(enabled()&&!force&&waitForIdle)await waitForIdle()
        if(!enabled()){release(prev.id);continue}
        try{
          next=await update(available.get(prev.id)!,lite,enabled,(url,timeout)=>{
            if(!enabled())return Promise.reject(Error('更新已停止'))
            return download(url,timeout)
          },retryOnly)
          if(lite&&next.channels!==prev.channels){
            const hidden=prev.channels.filter(ch=>!scopedChannel(ch,prev.id,true))
            if(hidden.length)next={...next,channels:[...next.channels,...hidden]}
          }
        }
        catch(e){
          next=rejected(retryOnly?prev:{...prev,pendingInputs:undefined},(e as Error).message)
        }
        if(!enabled()){release(prev.id);continue}
        // Select the batch after awaiting. A previous batch may have flushed during the request.
        staged.set(prev,next)
        if(!timer)timer=window.setTimeout(flush,waitForIdle?1500:force?350:1200)
      }
    }
    await Promise.all(Array.from({length:Math.min(waitForIdle?2:3,targets.length)},worker))
    flush()
    await writes.current
    setBusy([...working.current])
    jobs.current.delete(controller)
    if(force&&active()&&!saveFailed&&(completed||partials||failures)){
      const issues=[partials&&partials+' 个源部分更新',failures&&failures+' 个源更新失败'].filter(Boolean)
      notify(issues.length?issues.join('，')+'，未更新项保留原数据':'电视源已更新')
    }
    // Release losing mirror downloads after the accepted results are saved.
    controller.abort()
  }
  useEffect(()=>{
    let cancelled=false
    async function load(){
      // The region snapshot is needed in both modes, regardless of saved feeds.
      const regionRead=snapshot(editions,'./regions.json','地区')
      let saved:Source[]|undefined
      try{
        saved=await startupRead(sources(),startupTimeout)
        if(saved!==undefined&&!validFeeds(saved))throw Error('频道库格式异常')
      }catch{
        if(cancelled)return
        temporary.current=true
        saved=undefined
      }
      if(cancelled)return
      const items=includeWorld(saved??[initial])
      async function snapshot(feeds:{id:string}[],path:string,name:string,existing?:Source[]){
        if(existing&&feeds.every(f=>existing.some(s=>s.id===f.id&&!s.partial)))return {}
        // One short retry for locally packaged assets. A transient read failure
        // must not turn empty built-in feeds into the next launch's saved data.
        for(const limit of startupTimeout?[startupTimeout,startupTimeout/2]:[0]){
          if(cancelled)return {}
          try{
            const data=await startupRead(fetch(path).then(r=>r.json()),limit)
            if(feeds.every(f=>validChannels(data[f.id])))return data
          }catch{/* Try once more before using the remaining local sources. */}
        }
        if(!cancelled){
          if(startupTimeout)temporary.current=true
          notify('未能读取'+name+'频道快照')
        }
        return {}
      }
      const [cached,domestic,regional]=await Promise.all([
        lite?Promise.resolve({}):snapshot(globalFeeds,'./channels.json','全球',items),snapshot(chinaFeeds,'./mainland.json','国内',items),
        regionRead
      ])
      if(cancelled)return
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
      if(temporary.current)notify(readOnlyMessage)
      else if(loaded.some((s,i)=>s.channels.length>current.current[i].channels.length))void save(current.current).catch(()=>notify('旧清单清理未能保存'))
      setList(current.current)
      setReady(true)
    }
    void load().catch(()=>{
      if(cancelled)return
      temporary.current=true
      current.current=includeChina(includeWorld([initial]),{})
      setList(current.current)
      setReady(true)
      notify(readOnlyMessage)
    })
    return ()=>{cancelled=true;cancelJobs('mode')}
  },[])
  const firstCheck=useRef(true)
  useEffect(()=>{
    if(!ready||!interval||temporary.current)return
    // Let first paint and initial input finish before starting the public
    // catalogue requests. Explicit refreshes and later checks remain immediate.
    const tick=()=>{
      if(document.hidden||deferred)return
      // A manual, geographically limited update must not start a global pass alongside it.
      if([...jobs.current.values()].some(job=>!job.automatic))return
      void refresh(undefined,false)
    }
    let deferred=0
    if(firstCheck.current&&!manualByDefault){
      deferred=window.setTimeout(()=>{deferred=0;tick()},1800)
    }else tick()
    firstCheck.current=false
    const timer=window.setInterval(tick,60000)
    // Capturing focus would trigger a catalogue check on every button and form field.
    for(const ev of ['resume','online','focus'])window.addEventListener(ev,tick)
    document.addEventListener('visibilitychange',tick)
    return ()=>{
      clearTimeout(deferred)
      window.clearInterval(timer)
      for(const ev of ['resume','online','focus'])window.removeEventListener(ev,tick)
      document.removeEventListener('visibilitychange',tick)
    }
  },[interval,ready,lite])
  const catalog=useCatalog(list)
  const health=useHealth(list,catalog.all,raw,ready&&!temporary.current,!!busy.length,notify,maintenance)
  return {catalog,list,ready,readOnly:temporary.current,lite,setLite,interval,setIntervalHours,refresh,retryCount,busy,
    stopUpdates:()=>cancelJobs('user'),add,savePersonal,remove,replace,health,delivery,setDelivery}
}
export type Library=ReturnType<typeof useLibrary>
