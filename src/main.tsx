import {useState, useEffect, useRef, useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Heart, History, Settings, TvMinimalPlay, Search, RefreshCw, Minus, Square, X, Radio, ListFilter, ChevronLeft, ChevronRight, CirclePlay, Layers3, LoaderCircle, ListVideo, Trash2} from 'lucide-react'
import {useLibrary,useLocal,useCatalog} from './library'
import {Manage,Modal,Schedule} from './Manage'
import { mobile } from './platform'
import Player from './Player'
import {GuideControl,useGuide} from './guide'
import {Globe2,LocateFixed} from 'lucide-react'
import {World} from './WorldMenu'
import {type Item} from './global'
import {Filters} from './Filters'
import {ChannelRows} from './ChannelRows'
import {useViewer} from './viewer'
import {searchMatch,searchTerms,recentCheck} from './tuning'
import type { Results } from './health'
import './style.css'
import './world.css'
import './viewing.css'
import './playback.css'

const tabs=['电视直播','我的收藏','最近观看']
function Brand(){
  return <div className="brand"><img src="./logo.png" alt=""/>此时天涯</div>
}
const tones=['#ff8738','#557dff','#28b5a0','#30a0e8','#996de8','#f2595e','#c268ab','#16a4b3','#de7854','#6282d9']
function Mark({item}:{item:Item}){
  return <span className="mark" style={{backgroundColor:tones[(item.number-1)%tones.length]}}>
    <b>{item.code||item.name.slice(0,2)}</b>
  </span>
}
function LineStatus({urls,results}:{urls:string[];results?:Results}){
  if(!urls.length||!results?.size)return null
  const checks=urls.map(url=>recentCheck(url,results))
  const ok=checks.includes(true)
  if(!ok&&checks.includes(undefined))return null
  const description=ok?'有线路清单可达':'线路清单检测异常'
  return <span role="img" title={description} aria-label={description} className={'lineDot '+(ok?'passed':'accent')}/>
}
function App(){
  const [toast,setToast]=useState('')
  const toastTimer=useRef(0)
  function notify(text:string){
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current=window.setTimeout(()=>setToast(''),3000)
  }
  const lib=useLibrary(notify)
  const [favorites,setFavorites]=useLocal<string[]>('favorites',[])
  const [history,setHistory]=useLocal<string[]>('history',[])
  // Preserve the browsing order until the user leaves Recent. Moving each watched
  // channel to the top immediately would make "next" alternate between two channels.
  const [recentOrder,setRecentOrder]=useState<string[]>([])
  const [record,setRecord]=useLocal('record',true)
  const [big,setBig]=useLocal('big',false)
  const [dialog,setDialog]=useState('')
  const [tab,setTab]=useState(0)
  const [group,setGroup]=useState('')
  const [query,setQuery]=useState('')
  const [scope,setScope]=useState('')
  const [full,setFull]=useState(false)
  const [drawer,setDrawer]=useState(false)
  const [chosen,setChosen]=useState('')
  const [session,setSession]=useState(0)
  const [firstLine,setFirstLine]=useState(-1)
  const [playing,setPlaying]=useState(false)
  const [offset,setOffset]=useState(0)
  const [reveal,setReveal]=useState(0)
  const [country,setCountry]=useState('')
  const [area,setArea]=useState('')
  const search=useRef<HTMLInputElement>(null)

  const [panel,setPanel]=useState<'tools'|'locked'|''>('')
  const [last,setLast]=useState('')
  function stop(){
    setPanel('');setPlaying(false);setSession(0);setFirstLine(-1)
    if(full)fullscreen(false)
  }
  const viewer=useViewer(()=>{stop();notify('定时结束，已停止播放')})
  const {all,map}=useCatalog(lib.list)
  const fav=useMemo(()=>new Set(favorites.map(id=>map.get(id)?.uid||id)),[map,favorites])
  const items=useMemo(()=>{
    const base=tab===0?all:Array.from(new Set((tab===1?favorites:recentOrder)
      .map(id=>map.get(id)).filter((x):x is Item=>!!x)))
    return scope?base.filter(x=>x.sources.includes(scope)):base
  },[map,tab,all,scope,recentOrder,favorites])
  const filtered=useMemo(()=>{
    const terms=searchTerms(query)
    return group||country||terms.length?items.filter(c=>(!country||c.nation===country)&&
      (!area||c.region===area)&&(!group||c.categories.includes(group))&&searchMatch(c.indexText,c.number,terms)):items
  },[items,country,area,group,query])
  const current=map.get(chosen)||map.get(history[0])||all[0]
  const selected=useMemo(()=>filtered.findIndex(c=>c.uid===current?.uid),[filtered,current])
  const guide=useGuide(lib.interval,current)
  const recs=useMemo(()=>all.filter(x=>x.art!=null&&x.uid!==current?.uid),[all,current])
  const display=recs.length?recs:all.slice(0,17).filter(x=>x.uid!==current?.uid).slice(0,16)
  useEffect(()=>{
    if(!lib.ready)return
    if(!map.has(chosen)){
      setChosen(current?.uid||'')
      setSession(0)
      setFirstLine(-1)
      setPlaying(false)
    }
    if(!lib.list.some(x=>!x.disabled && x.id===scope))setScope('')
  },[map,scope,chosen,lib.ready,current])
  function pickCountry(code:string){
    setCountry(code)
    setArea('')
  }
  function reset(){
    pickCountry('');setGroup('');setQuery('');setScope('')
  }
  useEffect(()=>{reset()},[lib.lite])

  const watched=useRef('')
  const previous=map.get(last)
  function choose(c:Item,line=-1){
    if(watched.current&&watched.current!==c.uid)setLast(watched.current)
    setPanel('')
    search.current?.blur()
    setDrawer(false);setPlaying(false);setFirstLine(line)
    setChosen(c.uid);setSession(s=>s+1)
  }
  function locate(){
    if(selected<0)goto(0)
    setReveal(n=>n+1)
  }
  function openChannels(){
    setDrawer(true)
    setReveal(n=>n+1)
  }
  function step(by:number){
    const ordered=filtered.length?filtered:all
    const i=ordered.findIndex(x=>x.uid===current?.uid)
    let pos=i<0?(by<0?0:-1):i
    for(let n=0;n<ordered.length;n++){
      pos=(pos+by+ordered.length)%ordered.length
      if(!ordered[pos].urls.length)continue
      if(ordered[pos]===current&&playing)return notify('当前列表只有一个直连频道')
      choose(ordered[pos]);setReveal(v=>v+1)
      return
    }
    notify('此列表仅有官网入口，请从频道列表选择')
  }
  function heart(c:Item){
    setFavorites(v=>fav.has(c.uid)?v.filter(id=>!c.aliases.includes(id)):[c.uid,...v])
    notify(fav.has(c.uid)?'已取消收藏':'已添加到我的收藏')
  }
  function goto(n:number){
    if(n===2)setRecentOrder(history)
    setTab(n);reset()
  }
  function fullscreen(on:boolean){
    setPanel('');setDrawer(false)
    setFull(on)
    if(mobile) mobile.fullscreen(on)
    else if(window.desktop)window.desktop.action(on?'full':'exitFull')
    else if(on) document.documentElement.requestFullscreen?.().catch(()=>{})
    else if(document.fullscreenElement)document.exitFullscreen()
  }
  useEffect(()=>{
    function back(){
      if(panel)setPanel('')
      else if(dialog)setDialog('')
      else if(drawer){search.current?.blur();setDrawer(false)}
      else if(full)fullscreen(false)
      else if(query)setQuery('')
      else if(tab||group||scope||country)goto(0)
      else return false
      return true
    }
    window.mobileBack=back
    const exit=()=>{setPanel('');setDrawer(false);setFull(false)}
    function key(e:KeyboardEvent){
      if(e.key==='Escape')back()
      if(e.ctrlKey&&e.key.toLowerCase()==='f'&&!dialog&&!panel){
        e.preventDefault()
        if(full)openChannels()
        requestAnimationFrame(()=>{search.current?.focus();search.current?.select()})
      }
    }
    const change=()=>{if(!document.fullscreenElement&&!window.desktop&&!mobile)setFull(false)}
    document.addEventListener('fullscreenchange',change)
    window.addEventListener('exit-full',exit)
    window.addEventListener('keydown',key)
    return ()=>{
      window.removeEventListener('keydown',key)
      window.removeEventListener('exit-full',exit)
      document.removeEventListener('fullscreenchange',change)
    }
  })
  const sources=()=>{if(full)fullscreen(false);setDialog('sources')}
  const showFeed=(id:string)=>{setDialog('');goto(0);setScope(id)}
  const errors=lib.list.some(x=>x.error&&!x.disabled)
  const activeFeeds=lib.list.filter(x=>!x.disabled)
  const narrowed=!!(query.trim()||group||scope||country)
  const heading=tab?tabs[tab]:narrowed?'筛选结果':'全部频道'
  if(!lib.ready)return <div className="splash"><Brand/></div>
  return <div className={'app '+(big?'large ':'')+(mobile?'android ':'')+(full?'isFull ':'')+(drawer?'drawer':'')}>
    <header className="top">
      <Brand/>
      <nav>{[TvMinimalPlay,Heart,History].map((Icon,i)=>
        <button key={i} className={tab===i?'active':''} onClick={()=>goto(i)}>
          <Icon size={19}/>{tabs[i]}</button>)}</nav>
      <div className="spacer"/>
      <button className="worldOpen" title="全球频道库" aria-label="全球频道库" onClick={()=>setDialog('world')}><Globe2 size={19}/><span>全球频道</span></button>
      <button className="sourceOpen" onClick={sources}>
        {lib.busy.length?<LoaderCircle size={17} className="spin"/>:<Layers3 size={18}/>}电视源{errors&&<i/>}
      </button>
      <button title="设置" aria-label="设置" onClick={()=>setDialog('settings')}><Settings size={21}/></button>
      {window.desktop&&<div className="windowBar">
        <button title="最小化" onClick={()=>window.desktop?.action('minimize')}><Minus size={17}/></button>
        <button title="最大化 / 还原" onClick={()=>window.desktop?.action('maximize')}><Square size={13}/></button>
        <button title="关闭窗口" onClick={()=>window.desktop?.action('close')}><X size={18}/></button>
      </div>}
    </header>
    <main>
      <section className="watch">
        <Player key={JSON.stringify([current?.uid,session])} item={current} session={chosen===current?.uid?session:0} step={step}
          results={lib.health.results} firstLine={firstLine} onPlaying={setPlaying} onPlayback={lib.health.onPlayback} openChannels={openChannels}
          onPlay={line=>{if(current)choose(current,line)}} full={full} setFull={fullscreen} onSources={sources}
          panel={panel} setPanel={setPanel} viewer={viewer} onStop={()=>{viewer.sleep(0);stop()}}
          previous={previous&&previous!==current?()=>{choose(previous);setReveal(n=>n+1)}:undefined}
          favorite={!!current&&fav.has(current.uid)} onStar={()=>current&&heart(current)}
          onWatched={()=>{watched.current=current?.uid||'';if(current&&record)setHistory(v=>[current.uid,...v.filter(x=>!current.aliases.includes(x))].slice(0,60))}}/>
        {current&&<div className="now">
          <Mark item={current}/>
          <div className="details"><h1>{current.name}</h1>
            {guide.data?<button className="program" onClick={()=>setDialog('guide')}>
              <span>{guide.playing?.title||'查看节目单'}</span><ChevronRight size={14}/></button>:
              <div>{current.country==='未标注'?current.source:current.country}<span>·</span>{current.group}</div>}</div>
          <div className="spacer"/>
          <button className={'secondary collect '+(fav.has(current.uid)?'liked':'')} aria-label={fav.has(current.uid)?'已收藏':'收藏'} onClick={()=>heart(current)}>
            <Heart size={18} fill={fav.has(current.uid)?'currentColor':'none'}/><span>{fav.has(current.uid)?'已收藏':'收藏'}</span></button>
          <button className="secondary" title="换一个频道" aria-label="换台" onClick={()=>step(1)}><Radio size={18}/><span>换台</span></button>
        </div>}
        {!!display.length&&<section className="discover">
          <div className="bar"><h2>{recs.length?'频道精选':'更多频道'}</h2><div className="spacer"/>
            {display.length>1&&<><button title="上一组" onClick={()=>setOffset(n=>(n+display.length-1)%display.length)}><ChevronLeft size={18}/></button>
            <button title="下一组" onClick={()=>setOffset(n=>(n+1)%display.length)}><ChevronRight size={18}/></button></>}</div>
          <div className="cards">{display.slice(0,4).map((_,i)=>{
            const c=display[(offset+i)%display.length]
            return <button key={c.uid} onClick={()=>choose(c)} className="card">
              {c.art!=null?<span className={'art a'+c.art}/>:<Mark item={c}/>}
              <b>{c.name}</b><CirclePlay size={18}/></button>
          })}</div>
        </section>}
      </section>
      {drawer&&<button className="dismissDrawer" aria-label="关闭选台" onClick={()=>setDrawer(false)}/>}
      <aside aria-label="频道选择">
        <div className="listHead">
          <h2>{heading}</h2><small>{filtered.length}</small>
          <div className="spacer"/>
          {drawer&&tab!==0&&<button className="accent allChannels" onClick={()=>goto(0)}>全部频道</button>}
          {current&&!drawer&&<button title="定位当前频道" onClick={locate}><LocateFixed size={17}/></button>}
          {!drawer&&tab===2&&history.length>0&&<button title="清空观看记录" onClick={()=>setDialog('clear')}><Trash2 size={17}/></button>}
          {activeFeeds.length>1&&<label className={'scope '+(scope?'accent':'')}><ListFilter size={19}/>
            <select aria-label="按电视源筛选" value={scope} onChange={e=>{reset();setScope(e.target.value)}}>
              <option value="">全部电视源</option>{activeFeeds.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
            </select></label>}
          {drawer?<button title="收起频道列表" onClick={()=>setDrawer(false)}><X size={20}/></button>:
            <button title="更新电视源" disabled={!!lib.busy.length || !activeFeeds.some(x=>x.url)} onClick={()=>lib.refresh()}>
              <RefreshCw className={lib.busy.length?'spin':''} size={17}/></button>}
        </div>
        <div className="search"><Search size={17}/><input ref={search} placeholder="搜索频道或 #台号" value={query}
          onChange={e=>setQuery(e.target.value)} aria-label="搜索频道"
          onKeyDown={e=>{
            if(e.key==='Enter'&&query.trim()&&filtered.length&&!e.nativeEvent.isComposing){
              e.preventDefault();choose(filtered[0])
            }
          }}/>
          {query?<button title="清空搜索" onClick={()=>setQuery('')}><X size={16}/></button>:!mobile&&<kbd>Ctrl F</kbd>}
        </div>
        {scope&&<div className="listInfo scoped">
          <button className="scopeName" title="取消电视源筛选" onClick={()=>setScope('')}>
            <span>{activeFeeds.find(s=>s.id===scope)?.name}</span><X size={13}/></button>
          <div className="spacer"/>
          <button className="accent resetScope" onClick={()=>goto(0)}>查看全部 {all.length} 台<ChevronRight size={14}/></button>
        </div>}
        <Filters items={items} country={country} area={area} group={group} active={narrowed}
          pickCountry={pickCountry} pickArea={setArea} pickGroup={setGroup} reset={reset}/>
        <ChannelRows items={filtered} selected={selected} reveal={reveal} resetKey={JSON.stringify([tab,query,scope,group,country,area])}
          render={c=><div key={c.uid} className={'row '+(current?.uid===c.uid?'selected':'')}>
            <button className="channel" title={c.name} onClick={()=>choose(c)}>
              <span className="number">{String(c.number).padStart(2,'0')}</span>
              <Mark item={c}/><span className="channelText"><span className="name">{c.name}</span>
              <small className="region">{c.country!=='未标注'&&c.country+' · '}{group||c.group}</small></span>
              {c.pages?.includes(c.urls[0])?<span className="webBadge">内嵌</span>:<LineStatus urls={c.urls.filter(url=>!c.pages?.includes(url))} results={lib.health.results}/>}
              {c.uid===current?.uid&&<span className={'equalizer '+(playing?'run':'')}><i/><i/><i/><i/></span>}
            </button>
            <button className={fav.has(c.uid)?'liked':''} aria-label={(fav.has(c.uid)?'取消收藏 ':'收藏 ')+c.name} onClick={()=>heart(c)}>
              <Heart size={17} fill={fav.has(c.uid)?'currentColor':'none'}/></button>
          </div>}
          empty={<div className="empty"><ListVideo size={34}/>
            <strong>{narrowed?'没有找到相关频道':tab===1?'还没有收藏的频道':tab===2?'暂无观看记录':'暂无频道'}</strong>
            <button className="accent" onClick={()=>all.length?goto(0):sources()}>{all.length?'查看全部频道':'管理电视源'}</button>
          </div>}
        />
      </aside>
    </main>
    {dialog==='world'&&<World lib={lib} items={all} filter={(code,area)=>{goto(0);setCountry(code);setArea(area);setDialog('')}} close={()=>setDialog('')} show={showFeed}/>}
    {dialog==='sources'&&<Manage lib={lib} show={showFeed} openWorld={()=>setDialog('world')} close={()=>setDialog('')} added={id=>{
      showFeed(id);notify('导入成功，已筛选新电视源')
    }}/>}
    {dialog==='settings'&&<Modal title="设置" close={()=>setDialog('')}>
      <Schedule lib={lib}/>
      <GuideControl guide={guide}/>
      <div className="setting"><strong>大字模式</strong><input type="checkbox" checked={big} onChange={()=>setBig(!big)}/></div>
      <div className="setting"><strong>在本机记录最近观看</strong><input type="checkbox" checked={record} onChange={()=>setRecord(!record)}/></div>
      <div className="setting"><button onClick={()=>setDialog('clear')}>清空观看记录</button><button className="accent" onClick={sources}>管理电视源</button></div>
      <h3>此时天涯</h3>
      <p>版本 0.8.1</p>
      <p>公益播放器，无广告、无需登录。收藏和订阅保存在本机，关闭应用后不在后台更新。封面为 AI 示意图。</p>
      {mobile&&<p>全屏上下滑动换台，点锁形按钮防止误触。搜索时输入 # 加台号可以精确定位。</p>}
      {!mobile&&<p>上下键换台，左右键调节音量，空格播放或暂停。F 全屏，M 静音，L 返回上一台，Ctrl + F 搜索，Esc 返回。</p>}
    </Modal>}
    {dialog==='guide'&&<Modal title={(current?.name||'')+' · 节目单'} close={()=>setDialog('')}>
      {!guide.upcoming.length&&<p>暂未匹配到该频道的后续节目。请检查节目单日期、频道 ID 和名称。</p>}
      {guide.upcoming.map((p,i)=><div className={'slot '+(p.start<=guide.now?'accent':'')} key={i}>
        <time>{new Date(p.start).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
        <span>{p.title}</span></div>)}
    </Modal>}
    {dialog==='clear'&&<Modal title="清空观看记录？" close={()=>setDialog('')}>
      <p>将删除本机的最近观看记录，保留收藏和电视源。</p>
      <button className="primary" onClick={()=>{setHistory([]);setRecentOrder([]);setDialog('');notify('已清空观看记录')}}>确认清空</button>
    </Modal>}
    {toast&&<div className="toast" role="status">{toast}</div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
