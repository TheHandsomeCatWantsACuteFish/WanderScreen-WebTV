import {useEffect, useMemo, useRef, useState} from 'react'
import { Check, CloudDownload, FileUp, ListPlus, LoaderCircle, RefreshCw, Trash2, X, Globe2, ChevronRight } from 'lucide-react'
import {worldId} from './world'
import {liteDescription} from './scope'
import {builtIn} from './global'
import {officialId} from './mainland'
import {mirrorRoot,type Mode} from './delivery'
import { fileText, update } from './platform'
import { accept, parse, webUrl, type Source } from './playlist'
import type { Library } from './library'
import {fresh} from './weekly'
import { batchSize } from './health'
import {recentCheck} from './tuning'

export function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
  return <div className="shade" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section className="dialog" role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2><button aria-label="关闭" onClick={close}><X/></button></header>
      {children}
    </section>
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
    <p role="status" className="weeklyState">{state} · {done} / {total} 条</p>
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

export function Manage({lib,close,added,openWorld,show}:{lib:Library;show:(id:string)=>void;close:()=>void;added:(id:string)=>void;openWorld:()=>void}){
  const [name,setName]=useState('')
  const [address,setAddress]=useState('')
  const [error,setError]=useState('')
  const [waiting,setWaiting]=useState(false)
  const [confirm,setConfirm]=useState('')
  const form=useRef<HTMLDivElement>(null)
  const pick=useRef<HTMLInputElement>(null)
  const active=useRef(true)
  useEffect(()=>()=>{active.current=false},[])
  function leave(){active.current=false;close()}
  async function add(file?:File){
    setError('')
    setWaiting(true)
    try{
      const url=file?'':webUrl(address)
      if(!file && !url)throw Error('请填写有效的 HTTP 或 HTTPS 订阅地址')
      const s:Source={id:Date.now().toString(36),name:name.trim()||(file?file.name:new URL(url).hostname),url,updated:0,channels:[]}
      const next=file?accept(s,parse(await fileText(file))):await update(s)
      if(!active.current)return
      await lib.add(next)
      if(!active.current)return
      added(s.id)
    }catch(e){setError((e as Error).message)}
    finally{setWaiting(false)}
  }
  return <Modal title="电视源管理" close={leave}>
    <div className="sourceActions">
      <button className="browse" disabled={waiting} onClick={openWorld}><Globe2 size={18}/>全球频道库</button>
      <button className="secondary" onClick={()=>{form.current?.scrollIntoView({block:'start'});form.current?.querySelector('input')?.focus()}}><ListPlus size={18}/>添加电视源</button>
    </div>
    <Schedule lib={lib}/>
    <div className="bar"><h3>我的电视源 · {lib.list.length}</h3>
      <button className="accent" onClick={()=>lib.refresh()} disabled={!!lib.busy.length||!lib.list.some(x=>x.url&&!x.disabled)}><RefreshCw size={15}/> 全部更新</button></div>
    {lib.list.map(s=><div key={s.id} className="feed">
      <div className="line">
        <button title={s.disabled?'启用':'停用'} className={'checkbox '+(!s.disabled?'checked':'')} onClick={()=>lib.replace({...s,disabled:!s.disabled})}>
          {!s.disabled&&<Check size={14}/>}</button>
        <button className="feedName" title={s.disabled?'此源已停用':'查看频道'} disabled={s.disabled} onClick={()=>show(s.id)}><strong>{s.name}</strong><small>{s.channels.length} 条记录</small><ChevronRight size={14}/></button>
        <div className="spacer"/>
        {s.url&&<button aria-label={'更新 '+s.name} disabled={s.disabled||lib.busy.includes(s.id)} onClick={()=>lib.refresh(s.id)}>
          <RefreshCw size={17} className={lib.busy.includes(s.id)?'spin':''}/></button>}
        {!builtIn(s.id)&&<button title="删除电视源" onClick={()=>setConfirm(confirm===s.id?'':s.id)}><Trash2 size={17}/></button>}
      </div>
      <p>{s.id===officialId?'央视网与央视频 · 内嵌播放':s.id===worldId&&lib.lite?'由地区清单补充线路':s.via?'上次成功 · '+s.via:s.id===worldId?'IPTV-org + Free-TV':s.url?new URL(s.url).host:s.id.startsWith('global-')?'内置快照':'本地文件'} · {s.disabled?'已停用':s.updated?(s.url?'更新于 ':'导入于 ')+new Date(s.updated).toLocaleString('zh-CN'):'内置清单'}</p>
      {s.error&&<p className="warning">{s.error} · 继续使用原清单</p>}
      <LineSummary source={s} health={lib.health}/>
      {confirm===s.id&&<button className="warning" onClick={()=>lib.remove(s.id)}>确认删除此源和缓存</button>}
    </div>)}
    <p>红色台名表示七天内该台所有线路均检测失败，仍可手动播放。超时或无法确认的线路不会导致标红。检测不删除频道。</p>
    <div className="addbox" ref={form}>
      <h3><ListPlus size={18}/> 添加电视源</h3>
      <input aria-label="电视源名称" placeholder="名称（选填）" maxLength={40} value={name} onChange={e=>setName(e.target.value)}/>
      <input aria-label="订阅地址" placeholder="粘贴 M3U、M3U8 或 TXT 订阅地址" type="url" value={address}
        onKeyDown={e=>{if(e.key==='Enter'&&!waiting)add()}} onChange={e=>setAddress(e.target.value)}/>
      <div className="line"><button className="primary" disabled={waiting} onClick={()=>add()}>
        {waiting?<LoaderCircle className="spin"/>:<CloudDownload/>} 添加订阅</button>
        <button className="secondary" disabled={waiting} onClick={()=>pick.current?.click()}><FileUp/> 本地文件</button>
        <input ref={pick} type="file" hidden accept=".m3u,.m3u8,.txt" onChange={e=>{
          const f=e.target.files?.[0];if(f)add(f);e.target.value=''
        }}/>
      </div>
      {error&&<p className="warning" role="alert">{error}</p>}
      <p>请使用可信且有权观看的来源。建议使用 HTTPS，本地文件仅导入一次。</p>
    </div>
    <p>首页合并各来源的兼容频道。标有「官网」的频道仅提供官方网页入口，网页由电视台运营，可能需要登录或受地区限制。</p>
  </Modal>
}
