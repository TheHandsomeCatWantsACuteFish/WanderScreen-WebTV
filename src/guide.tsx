import { useEffect, useRef, useState } from 'react'
import { get,save,stored } from './platform'
import { webUrl,type Channel } from './playlist'

type Program={start:number;stop:number;title:string}
type Guide={url:string;updated:number;names:Map<string,string>;entries:Map<string,Program[]>}

function time(raw:string|null){
  const m=raw?.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\s*([+-])(\d\d)(\d\d)|\s*(?:UTC|Z))?$/)
  if(!m)return NaN
  const offset=m[7]?(m[7]==='+'?1:-1)*(+m[8]*60 + +m[9]):0
  return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]-offset,+(m[6]||0))
}
function asKey(text:string){return text.toLowerCase().replace(/\s+/g,'')}
function readGuide(text:string,url:string):Guide {
  if(/<!ENTITY/i.test(text))throw Error('不支持自定义 XML 实体')
  const xml=new DOMParser().parseFromString(text,'application/xml')
  if(xml.documentElement.localName!=='tv'||xml.querySelector('parsererror'))throw Error('无法解析 XMLTV 节目单')
  const names=new Map<string,string>()
  const entries=new Map<string,Program[]>()
  for(const c of xml.querySelectorAll('channel[id]')){
    for(const label of c.querySelectorAll('display-name'))names.set(asKey(label.textContent||''),c.getAttribute('id')!)
  }
  for(const row of xml.querySelectorAll('programme[channel]')){
    const id=row.getAttribute('channel')!
    const title=row.querySelector('title')?.textContent?.trim().slice(0,150)
    const start=time(row.getAttribute('start')),stop=time(row.getAttribute('stop'))
    if(!id||!title||!Number.isFinite(start))continue
    let programs=entries.get(id)
    if(!programs)entries.set(id,programs=[])
    programs.push({title,start,stop})
  }
  if(!entries.size)throw Error('节目单内没有有效节目')
  for(const series of entries.values()){
    series.sort((a,b)=>a.start-b.start)
    series.forEach((p,i)=>{if(!(p.stop>p.start))p.stop=series[i+1]?.start||p.start+3600000})
  }
  return {url,entries,names,updated:Date.now()}
}
export function useGuide(hours:number,channel?:Channel){
  const [data,setData]=useState<Guide>()
  const [error,setError]=useState('')
  const [working,setWorking]=useState(false)
  const [now,setNow]=useState(Date.now)
  const busy=useRef(false), retry=useRef(0)
  useEffect(()=>{stored<Guide>('guide').then(g=>setData(g)).catch(()=>setError('节目单读取失败'))},[])
  async function sync(raw:string){
    if(busy.current)return
    busy.current=true
    setWorking(true)
    try{
      const url=webUrl(raw)
      if(raw&&!url)throw Error('请填写有效的 HTTP 或 HTTPS 地址')
      const guide=raw?readGuide((await get(url,true)).text,url):undefined
      await save(guide??null,'guide')
      setData(guide)
      setError('')
      retry.current=0
    }catch(e){setError((e as Error).message);retry.current=Date.now()+900000}
    finally{setWorking(false);busy.current=false}
  }
  useEffect(()=>{
    if(!data)return
    function tick(){
      const t=Date.now()
      if(document.hidden)return
      setNow(t)
      if(hours&&data&&t>=retry.current&&t-data.updated>=hours*3600000)sync(data.url)
    }
    tick()
    const timer=window.setInterval(tick,30000)
    window.addEventListener('focus',tick)
    window.addEventListener('resume',tick)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',tick);window.removeEventListener('resume',tick)}
  },[data,hours])
  const schedule=channel&&data?data.entries.get(channel.id)||data.entries.get(channel.id.split('@')[0])
    ||data.entries.get(data.names.get(asKey(channel.name))||channel.name):undefined
  const upcoming=schedule?.filter(p=>p.stop>now).slice(0,24)||[]
  return {data,error,working,sync,now,upcoming,playing:upcoming.find(p=>p.start<=now)}
}

export function GuideControl({guide}:{guide:ReturnType<typeof useGuide>}){
  const [url,setURL]=useState(guide.data?.url||'')
  return <section className="guide">
    <h3>节目单</h3>
    <p>可选填 XMLTV 网址，按频道 ID 或名称匹配，跟随电视源的更新频率。</p>
    <div className="line"><input type="url" aria-label="节目单地址" value={url} placeholder="https://…/guide.xml.gz" onChange={e=>setURL(e.target.value)}/>
      <button className="secondary" disabled={guide.working||!url.trim()} onClick={()=>guide.sync(url.trim())}>{guide.working?'同步中':'同步'}</button></div>
    {guide.error&&<p className="warning">{guide.error}</p>}
    {guide.data&&<div className="bar"><small>已载入 {guide.data.entries.size} 个频道的节目单</small>
      <button disabled={guide.working} onClick={()=>{setURL('');guide.sync('')}}>移除</button></div>}
  </section>
}
