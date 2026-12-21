import {useMemo,useState,useRef,useEffect} from 'react'
import {ChevronRight, Globe2, Plus, Search, LoaderCircle, Check, X} from 'lucide-react'
import {Modal} from './Manage'
import {options,subscribedSource,worldId,type Kind} from './world'
import {update} from './platform'
import {inScope} from './scope'
import {chinaRegions,countryOptions,labelRegion,type Item} from './global'
import type {Library} from './library'

export function World({lib,items,filter,close,show}:{lib:Library;items:Item[];filter:(country:string,area:string)=>void;close:()=>void;show:(id:string)=>void}){
  const [kind,setKind]=useState<Kind|'browse'>('browse')
  const [q,setQ]=useState('')
  const [busy,setBusy]=useState('')
  const [message,setMessage]=useState('')
  const alive=useRef(true)
  useEffect(()=>()=>{alive.current=false},[])
  const catalog=useMemo(()=>options(kind==='languages'?'languages':'countries').filter(o=>!lib.lite||inScope(o.code)),[kind,lib.lite])
  const counts=useMemo(()=>countryOptions(items),[items])
  const areas=useMemo(()=>chinaRegions.map(code=>({code,name:labelRegion(code),
    count:items.filter(c=>c.region===code).length})),[items])
  const match=(s:string)=>s.toLowerCase().includes(q.toLowerCase().trim())
  const found=catalog.filter(x=>match([x.code,x.name,x.en,x.code==='uk'?'GB 英格兰':''].join(' ')))
  const codes=new Set(found.map(x=>x.code))
  const countries=counts.filter(row=>codes.has(row.value)||match(row.name)||
    (row.value==='cn'&&chinaRegions.some(x=>codes.has(x))))
  const children=found.filter(s=>chinaRegions.includes(s.code))
  const world=lib.list.find(s=>s.id===worldId)
  async function select(id:string,url:string,name:string){
    if(busy)return
    const existing=lib.list.find(s=>s.id===id)??subscribedSource(lib.list,url)
    setMessage('');setBusy(id)
    try{
      if(existing){
        if(existing.disabled)await lib.replace({...existing,disabled:false})
        if(alive.current)show(existing.id)
        return
      }
      const source=await update({id,url,name,updated:0,channels:[]})
      if(!alive.current)return
      await lib.add(source)
      if(alive.current)show(source.id)
    }catch(e){if(alive.current)setMessage(name+' · '+(e as Error).message)}
    finally{if(alive.current)setBusy('')}
  }
  return <Modal title="全球频道库" close={close}>
    {world&&<button className="featuredWorld" disabled={!!busy} onClick={()=>select(worldId,world.url,world.name)}>
      <Globe2 size={26}/><span><strong>国际新闻 · {world.channels.length} 台</strong>
      <small>ABC News Live、BBC News、NHK 等</small></span><div className="spacer"/><ChevronRight size={19}/></button>}
    {lib.lite&&<p>精简模式已开启。关闭后可浏览其他国家和语言订阅。</p>}
    <div className="segments">{(['browse','countries','languages'] as const).filter(k=>!lib.lite||k!=='languages').map(k=>
      <button key={k} aria-pressed={k===kind} onClick={()=>{setKind(k);setQ('');setMessage('')}}>
        {k==='browse'?'按国家选台':k==='countries'?'地区订阅':'语言订阅'}</button>)}</div>
    <div className="search"><Search size={17}/><input aria-label="搜索全球频道库" value={q} onChange={e=>setQ(e.target.value)}
      placeholder={kind==='languages'?'搜索语言，如英语、Japanese':'搜索国家或地区，如中国、日本'}/>
      {q?<button title="清除" onClick={()=>setQ('')}><X size={16}/></button>:<small>{kind==='browse'?counts.length:catalog.length} 项</small>}</div>
    <p>{kind==='browse'?'已合并 '+items.length+' 个频道。点选国家后，可在频道列表继续按类别筛选。':'按需添加 IPTV-org 独立订阅，首页会合并重复的频道。部分节目有地区限制，请确认观看权限。'}</p>
    {message&&<p className="warning" role="alert">{message}</p>}
    <div className="destinations" key={kind+q}>
      {kind==='browse'?<>
        {countries.map(row=>row.value==='cn'?
          <section key="cn" className="chinaBox" aria-label="中国">
            <button onClick={()=>filter('cn','')}><strong>中国</strong><div className="spacer"/>{row.count} 台<ChevronRight size={15}/></button>
            <div>{areas.map(r=><button key={r.code} onClick={()=>filter('cn',r.code)}>
              <strong>{r.name}</strong><small>{r.count} 台</small></button>)}</div>
          </section>:
          <button key={row.value} onClick={()=>filter(row.value,'')}>
            <span className="countryCode">{row.value==='unknown'?'—':row.value.toUpperCase()}</span>
            <span><strong>{row.name}</strong><small>{row.count} 台</small></span>
          </button>)}
        {!countries.length&&<p>没有匹配的频道</p>}
      </>:<>
        {kind==='countries'&&!!children.length&&<section className="chinaBox" aria-label="中国">
          <h3>中国</h3><div>{children.map(subscription)}</div>
        </section>}
        {found.filter(row=>kind!=='countries'||!chinaRegions.includes(row.code)).map(subscription)}
        {!found.length&&<p>没有匹配的清单</p>}
      </>}
    </div>
  </Modal>

  function subscription(row:(typeof catalog)[number]){
    const sub=subscribedSource(lib.list,row.url)
    const verb=sub?(sub.disabled?'启用':'查看'):'订阅'
    const inChina=kind==='countries'&&chinaRegions.includes(row.code)
    return <button key={row.id} disabled={!!busy} aria-label={verb+row.name}
      onClick={()=>select(row.id,row.url,row.name)}>
      {!inChina&&<span className="countryCode">{row.code.toUpperCase()}</span>}
      <span><strong>{row.name}</strong><small>{sub?(sub.disabled?'已停用':'已订阅 · '+sub.channels.length+' 台'):inChina?'添加订阅':row.en}</small></span>
      <div className="spacer"/>
      {busy===row.id?<LoaderCircle size={16} className="spin"/>:sub&&!sub.disabled?<Check size={16} className="accent"/>:<Plus size={16}/>}
    </button>
  }
}
