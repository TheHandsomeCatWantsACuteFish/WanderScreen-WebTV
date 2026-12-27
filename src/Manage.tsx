import {memo, useEffect, useMemo, useRef, useState} from 'react'
import { Check, CloudDownload, FileUp, ListPlus, LoaderCircle, RefreshCw, Trash2, X, Globe2, ChevronRight, Search } from 'lucide-react'
import {worldId} from './world'
import {liteDescription} from './scope'
import {builtIn,personalSource} from './global'
import {officialId} from './mainland'
import {mirrorRoot,type Mode} from './delivery'
import {webUrl,type Source} from './playlist'
import type { Library } from './library'
import {fresh} from './weekly'
import { batchSize } from './health'
import {recentCheck} from './tuning'
import {useCountrySelection} from './useCountrySelection'
import {countryUpdates} from './maintenance'
import {filterSources,modes,sourceModes,type SourceMode} from './sourceFilter'

export function Modal({title,close,children,action}:{title:string;close:()=>void;children:React.ReactNode;action?:React.ReactNode}){
  return <div className="shade" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section className="dialog" role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2>{action}<button aria-label="关闭" onClick={close}><X/></button></header>
      {children}
    </section>
  </div>
}

function CountryTools({lib}:{lib:Library}){
  const [open,setOpen]=useState(false)
  const [query,setQuery]=useState('')
  const {countries,selected,select}=useCountrySelection(lib.catalog.all,open)
  const {progress,runCountries,cancel,results,error}=lib.health
  const scanning=progress?.id==='countries'
  const updating=!!lib.busy.length
  const needle=query.trim().toLowerCase()
  const visible=countries.filter(c=>c.name.includes(needle)||c.value.includes(needle))
  const targets=useMemo(()=>selected.size?countryUpdates(lib.list,selected,lib.lite).ids.size:0,
    [selected,lib.list,lib.lite])
  function toggle(code:string){
    const next=new Set(selected)
    if(next.has(code))next.delete(code)
    else next.add(code)
    select(next)
  }
  return <div className="countryTools">
    <button className="countryToggle" aria-expanded={open} aria-label="按国家更新与检测" onClick={()=>setOpen(!open)}>
      <Globe2 size={18}/><strong>按国家更新与检测</strong>
      <small>{scanning?progress.done+' / '+progress.total:'可多选'}</small><ChevronRight size={16}/>
    </button>
    {open&&<div className="countryBody">
      <input type="search" aria-label="查找任务国家" placeholder="搜索国家或代码，如美国、US" value={query}
        onChange={e=>setQuery(e.target.value)}/>
      <div className="countryGrid" role="group" aria-label="选择任务国家">
        {visible.map(c=><button key={c.value} aria-pressed={selected.has(c.value)} aria-label={c.name}
          onClick={()=>toggle(c.value)} disabled={scanning} title={c.name+' · '+c.count+' 台'}>
          <span>{c.name}</span>{selected.has(c.value)?<Check size={16}/>:<small>{c.count}</small>}
        </button>)}
        {!visible.length&&<p>未找到匹配的国家</p>}
      </div>
      <div className="countrySummary">
        <span>已选 {selected.size} 个 · {targets} 个源可更新</span>
        <button className="accent" disabled={scanning||!selected.size} onClick={()=>select(new Set())}>清空选择</button>
      </div>
      {selected.size>0&&<div className="countryNames">{countries.filter(c=>selected.has(c.value)).map(c=>c.name).join('、')}</div>}
      <div className="countryActions">
        {updating?<button className="secondary" onClick={lib.stopUpdates}>停止全部更新</button>:
          <button className="primary" disabled={!targets||!!progress} onClick={()=>lib.refresh(selected)}>更新所选国家</button>}
        {scanning?<button className="secondary" onClick={cancel}>停止本轮检测</button>:
          <button className="secondary" disabled={!selected.size||updating||!!progress||!results||error}
            onClick={()=>runCountries(selected)}>检测所选线路</button>}
      </div>
      <p>只更新所选国家的专用清单。检测跳过中国大陆、正在播放及七天内检测过的线路。记住选择，不会自动执行。</p>
      {!lib.lite&&<p>缺少内置分包时，更新会添加该国的独立清单。</p>}
    </div>}
  </div>
}

export function Schedule({lib}:{lib:Library}){
  const {enabled,setEnabled,progress,cancel,state,done,total}=lib.health
  const [root,setRoot]=useState(lib.delivery.mirror)
  const [feedback,setFeedback]=useState('')
  return <><div className="setting"><div><strong>精简模式</strong>
    <p>{lib.lite?'仅显示和更新 15 个国家及未标注频道。':'已显示完整频道库。开启后暂停范围外订阅，保留收藏。'}</p>
    <details><summary>查看精简范围</summary><p>{liteDescription}</p></details></div>
    <input type="checkbox" aria-label="精简模式" checked={lib.lite} onChange={e=>lib.setLite(e.target.checked)}/></div>
  <CountryTools lib={lib}/>
  <div className="setting"><div><strong>自动更新</strong><p>启动、回到前台和使用期间检查到期订阅</p></div>
    <select aria-label="自动更新" value={lib.interval} onChange={e=>lib.setIntervalHours(Number(e.target.value))}>
      {[1,6,12,24,0].map(n=><option key={n} value={n}>{n?'每 '+n+' 小时':'关闭'}</option>)}
    </select>
  </div>
  <div className="setting routeSetting"><div><strong>清单更新网络</strong>
    <p>{lib.delivery.mode==='cdn'?'内置清单不直连 GitHub。':lib.delivery.mode==='origin'?'仅使用原始清单地址。':'原站连接失败或清单异常时，自动切换备用地址。'}</p></div>
    <select aria-label="清单更新网络" value={lib.delivery.mode} disabled={!!lib.busy.length} onChange={e=>{
      lib.setDelivery({...lib.delivery,mode:e.target.value as Mode});setFeedback('')
    }}>
      <option value="auto">自动切换</option><option value="cdn">不直连 GitHub</option><option value="origin">仅原站</option>
    </select>
  </div>
  {lib.delivery.mode!=='origin'&&<details className="mirrorOptions">
    <summary>自定义镜像（可选）</summary>
    <p>优先使用你信任的 HTTPS 目录。留空使用默认线路。个人订阅、节目单和视频不经过镜像。</p>
    <div className="line"><input aria-label="镜像目录" placeholder="https://example.org/tv/" value={root} onChange={e=>{setRoot(e.target.value);setFeedback('')}}/>
    <button className="secondary" disabled={!!lib.busy.length} onClick={()=>{
      try{const mirror=mirrorRoot(root);lib.setDelivery({...lib.delivery,mirror});setRoot(mirror);setFeedback('已保存，下次更新时生效')}
      catch{setFeedback('请填写不含参数和账号的 HTTPS 目录地址')}
    }}>保存</button></div>
    {feedback&&<p role="status">{feedback}</p>}
  </details>}
  <div className="setting"><div><strong>自动检测线路</strong>
    <p>播放稳定后逐条检测，跳过中国大陆。每条七天内最多一次，退出后自动续检。只读取清单或响应头，可能产生少量流量。</p>
    <p role="status" className="weeklyState">{state} · 本周 {done} / {total} 条</p>
    {progress&&<button className="accent" onClick={cancel}>检测中 {progress.done}/{progress.total} · 停止</button>}
  </div><input type="checkbox" aria-label="自动检测线路" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/></div></>
}

function LineSummary({source,health}:{source:Source;health:Library['health']}){
  const urls=health.feeds.get(source.id)
  const minute=Math.floor(Date.now()/60000)
  const {ok,failed,uncertain,latest}=useMemo(()=>{
    let ok=0,failed=0,uncertain=0,latest=0
    const now=Date.now()
    if(urls&&health.results?.size)for(const url of urls){
      const status=recentCheck(url,health.results,now)
      if(!fresh(health.results.get(url),now))continue
      if(status===undefined)uncertain++;else if(status)ok++;else failed++
      latest=Math.max(latest,health.results.get(url)!.at)
    }
    return {ok,failed,uncertain,latest}
  },[urls,health.results,minute])
  if(!urls?.length)return null
  const cached=ok+failed+uncertain
  return <div className="lineCheck">
    <div>{cached?<><span className="passed">{ok} 可达</span> · {failed} 异常{uncertain?' · '+uncertain+' 未确认':''} · {urls.length-cached} 未测</>:urls.length+' 条线路'}
    {!!latest&&<small>最近检测 {new Date(latest).toLocaleString('zh-CN')}</small>}</div>
    <button className="accent" aria-label={'检测 '+source.name} disabled={!health.results||!!health.progress||health.error}
      onClick={()=>health.run(source.id)}>{urls.length>batchSize?'轮检 '+batchSize+' 条':'检测线路'}</button>
  </div>
}

function PersonalEditor({source,lib,finish}:{source:Source;lib:Library;finish:(saved:boolean)=>void}){
  const [name,setName]=useState(source.name)
  const [address,setAddress]=useState('')
  const [file,setFile]=useState<File>()
  const [error,setError]=useState('')
  const [waiting,setWaiting]=useState(false)
  const request=useRef<AbortController|undefined>(undefined)
  useEffect(()=>()=>request.current?.abort(),[])
  async function save(){
    if(waiting)return
    const controller=new AbortController()
    request.current=controller
    setWaiting(true);setError('')
    try{
      await lib.savePersonal({source,name,address,file,signal:controller.signal})
      if(!controller.signal.aborted)finish(true)
    }catch(e){
      if(!controller.signal.aborted){setWaiting(false);setError((e as Error).message)}
    }
  }
  return <form className="personalEditor" onSubmit={e=>{e.preventDefault();void save()}}>
    <label>电视源名称<input aria-label="修改电视源名称" maxLength={40} value={name}
      disabled={waiting} onChange={e=>setName(e.target.value)}/></label>
    {source.url?<label>新订阅地址<input aria-label="新订阅地址" placeholder="留空保留原地址" type="url" autoComplete="off"
      value={address} disabled={waiting} onChange={e=>setAddress(e.target.value)}/></label>:
      <label>替换本地清单（可选）<input aria-label="替换本地清单" type="file" accept=".m3u,.m3u8,.txt"
        disabled={waiting} onChange={e=>setFile(e.target.files?.[0])}/></label>}
    <small>仅改名无需联网。替换前会先检查清单，频道标识不变时保留收藏。</small>
    {error&&<div className="warning" role="alert">{error}</div>}
    <div className="line">
      <button className="secondary" type="button" onClick={()=>{request.current?.abort();finish(false)}}>取消</button>
      <button className="primary" type="submit" disabled={waiting||(!file&&!address.trim()&&name===source.name)}>
        {waiting?'正在保存…':'保存更改'}</button>
    </div>
  </form>
}

export function Manage({lib,close,added,openWorld,show}:{lib:Library;show:(id:string)=>void;close:()=>void;added:(id:string)=>void;openWorld:()=>void}){
  const [name,setName]=useState('')
  const [address,setAddress]=useState('')
  const [error,setError]=useState('')
  const [waiting,setWaiting]=useState(false)
  const locked=waiting||!lib.ready||lib.readOnly
  const form=useRef<HTMLDivElement>(null)
  const pick=useRef<HTMLInputElement>(null)
  function findSource(){
    const dialog=form.current?.closest('.dialog')
    const input=dialog?.querySelector<HTMLInputElement>('.personalEditor input, .sourceFilters input:enabled')
    input?.scrollIntoView({block:'start'})
    input?.focus({preventScroll:true})
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(e.ctrlKey&&e.key.toLowerCase()==='f'&&!e.isComposing){
        e.preventDefault();findSource()
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[])
  const request=useRef<AbortController|undefined>(undefined)
  useEffect(()=>()=>request.current?.abort(),[])
  function leave(){request.current?.abort();close()}
  async function add(file?:File){
    if(locked)return
    const controller=new AbortController()
    request.current=controller
    setError('')
    setWaiting(true)
    try{
      const id=await lib.savePersonal({name,address:file?'':address,file,signal:controller.signal})
      if(!controller.signal.aborted)added(id)
    }catch(e){if(!controller.signal.aborted)setError((e as Error).message)}
    finally{if(!controller.signal.aborted)setWaiting(false)}
  }
  return <Modal title="电视源管理" close={leave} action={
    <button className="findSource" disabled={!lib.ready} aria-label="查找电视源" title="查找电视源 (Ctrl+F)" onClick={findSource}><Search size={19}/></button>}>
    <div className="sourceActions">
      <button className="browse" disabled={waiting||!lib.ready} onClick={openWorld}><Globe2 size={18}/>全球频道库</button>
      <button className="secondary" onClick={()=>{form.current?.scrollIntoView({block:'start'});form.current?.querySelector('input')?.focus()}}><ListPlus size={18}/>添加电视源</button>
    </div>
    {/* Keep the form above cards whose heights change as updates complete. */}
    <div className="addbox" ref={form}>
      <input aria-label="电视源名称" placeholder="名称（选填）" maxLength={40} value={name} disabled={waiting} onChange={e=>setName(e.target.value)}/>
      <input aria-label="订阅地址" placeholder="粘贴 M3U、M3U8 或 TXT 订阅地址" type="url" autoComplete="off" disabled={waiting} value={address}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!waiting)add()}} onChange={e=>setAddress(e.target.value)}/>
      <div className="line"><button className="primary" disabled={locked} onClick={()=>add()}>
        {waiting?<LoaderCircle className="spin"/>:<CloudDownload/>} 添加订阅</button>
        <button className="secondary" disabled={locked} onClick={()=>pick.current?.click()}><FileUp/> 本地文件</button>
        <input ref={pick} type="file" disabled={locked} hidden accept=".m3u,.m3u8,.txt" onChange={e=>{
          const f=e.target.files?.[0];if(f)add(f);e.target.value=''
        }}/>
      </div>
      {error&&<p className="warning" role="alert">{error}</p>}
      {!lib.ready?<p role="status">正在读取本机频道，读取完成后可以保存。</p>:
        lib.readOnly&&<p className="warning" role="status">本次仅可浏览内置频道，请重启后再试。</p>}
      <p>请使用可信且有权观看的来源。建议使用 HTTPS，本地文件仅导入一次。</p>
    </div>
    {lib.ready&&<SourceList lib={lib} show={show}/>}
  </Modal>
}

const pageSize=32
const SourceList=memo(function SourceList({lib,show}:{lib:Library;show:(id:string)=>void}){
  const [confirm,setConfirm]=useState('')
  const [editing,setEditing]=useState<Source>()
  const [saved,setSaved]=useState('')
  const [query,setQuery]=useState('')
  const [mode,setMode]=useState<SourceMode>('all')
  const [limit,setLimit]=useState(pageSize)
  const matches=useMemo(()=>filterSources(lib.list,mode,query),[lib.list,mode,query])
  const visible=matches.slice(0,limit)
  // A successful background retry can take the edited source out of the filter.
  if(editing&&!visible.some(s=>s.id===editing.id))visible.push(lib.list.find(s=>s.id===editing.id)??editing)
  function filter(next:SourceMode,text:string){
    setConfirm('');setMode(next);setQuery(text);setLimit(pageSize)
  }
  const filtered=mode!=='all'||!!query.trim()
  return <>
    <Schedule lib={lib}/>
    <div className="bar"><h3>我的电视源 · {lib.list.length}</h3>
      {lib.busy.length?<button className="secondary" onClick={lib.stopUpdates}><X size={15}/>停止更新（{lib.busy.length}）</button>:
        <button className="accent" onClick={()=>lib.refresh()} disabled={!lib.list.some(x=>x.url&&!x.disabled)}><RefreshCw size={15}/> 全部更新</button>}</div>
    {lib.retryCount>0&&<div className="retrySummary">
      <span>{lib.retryCount} 个源未完整更新</span>
      <button className="secondary" disabled={!!lib.busy.length} onClick={()=>lib.refresh(undefined,true,true)}>只重试未更新项</button>
    </div>}
    <div className="sourceFilters">
      <input type="search" aria-label="搜索电视源" placeholder="搜索名称或域名" autoComplete="off" value={query}
        disabled={!!editing} onChange={e=>filter(mode,e.target.value)}/>
      <div role="group" aria-label="筛选电视源">
        {modes.map(m=><button key={m} aria-pressed={m===mode} disabled={!!editing}
          onClick={()=>filter(m,query)}>{sourceModes[m]}</button>)}
      </div>
      {filtered&&<div className="bar">
        <span role="status">{matches.length?'匹配 '+matches.length+' 个源':'没有匹配的电视源'}</span>
        <button className="accent" disabled={!!editing} onClick={()=>filter('all','')}>清除筛选</button>
      </div>}
      {filtered&&<small>筛选仅影响列表，批量更新范围不变。</small>}
    </div>
    {visible.map(s=><div key={s.id} className="feed">
      <div className="line">
        <button title={s.disabled?'启用':'停用'} disabled={lib.readOnly} className={'checkbox '+(!s.disabled?'checked':'')} onClick={()=>lib.replace({...s,disabled:!s.disabled}).catch(()=>{})}>
          {!s.disabled&&<Check size={14}/>}</button>
        <button className="feedName" title={s.disabled?'此源已停用':'查看频道'} disabled={s.disabled} onClick={()=>show(s.id)}><strong>{s.name}</strong><small>{s.channels.length} 条记录</small><ChevronRight size={14}/></button>
        <div className="spacer"/>
        {s.url&&<button aria-label={'更新 '+s.name} disabled={s.disabled||lib.busy.includes(s.id)} onClick={()=>lib.refresh(s.id)}>
          <RefreshCw size={17} className={lib.busy.includes(s.id)?'spin':''}/></button>}
        {!builtIn(s.id)&&<button title="删除电视源" disabled={editing?.id===s.id} onClick={()=>setConfirm(confirm===s.id?'':s.id)}><Trash2 size={17}/></button>}
      </div>
      <p>{s.id===officialId?'央视网与央视频 · 内嵌播放':s.id===worldId&&lib.lite?'由地区清单补充线路':s.via?(s.pendingInputs?.length?'部分更新 · ':'上次成功 · ')+s.via:s.id===worldId?'IPTV-org + Free-TV':s.url?(webUrl(s.url)?new URL(s.url).host:'订阅地址无效'):s.id.startsWith('global-')?'内置快照':'本地文件'} · {s.disabled?'已停用':s.updated?(s.url?'更新于 ':'导入于 ')+new Date(s.updated).toLocaleString('zh-CN'):'内置清单'}</p>
      {personalSource(s.id)&&(editing?.id===s.id?<PersonalEditor lib={lib} source={editing}
        finish={ok=>{setEditing(undefined);if(ok)setSaved(s.id)}}/>:
        <div className="editAction"><button className="accent" aria-label={'编辑 '+s.name} disabled={!!editing}
          onClick={()=>{setSaved('');setConfirm('');setEditing(s)}}>{s.url?'改名或更换地址':'改名或替换文件'}</button>
          {saved===s.id&&<small role="status">已保存更改</small>}</div>)}
      {!!s.pendingInputs?.length&&!s.disabled&&s.url&&<button className="retryInputs" disabled={lib.busy.includes(s.id)}
        onClick={()=>lib.refresh(s.id,true,true)}>重试未更新项（{s.pendingInputs.length}）</button>}
      {s.error&&<p className="warning">{s.error} · 继续使用原清单</p>}
      <LineSummary source={s} health={lib.health}/>
      {confirm===s.id&&<button className="warning" onClick={()=>lib.remove(s.id).catch(()=>{})}>确认删除此源和缓存</button>}
    </div>)}
    {matches.length>limit&&<button className="secondary moreSources" onClick={()=>setLimit(n=>n+pageSize)}>
      显示更多（已显示 {limit} / {matches.length}）</button>}
    <p>红色台名表示七天内该台所有线路均检测失败，仍可手动播放。超时或无法确认的线路不会导致标红。检测不删除频道。</p>
    <p>首页合并各来源的兼容频道。标有「官网」的频道仅提供官方网页入口，网页由电视台运营，可能需要登录或受地区限制。</p>
  </>
})
