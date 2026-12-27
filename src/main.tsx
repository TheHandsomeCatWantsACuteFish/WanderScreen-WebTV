import {useCollections} from './collections'
import {useState, useEffect, useRef, useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Heart, History, Settings, TvMinimalPlay, Search, RefreshCw, Minus, Square, X, Radio, ListFilter, ChevronLeft, ChevronRight, CirclePlay, Layers3, LoaderCircle, ListVideo, Trash2} from 'lucide-react'
import {useLibrary,useLocal} from './library'
import {Manage,Modal,Schedule} from './Manage'
import { mobile } from './platform'
import Player from './Player'
import {GuideControl,useGuide} from './guide'
import {ArrowUpToLine,Globe2,LocateFixed} from 'lucide-react'
import {World} from './WorldMenu'
import {type Item} from './global'
import {Filters} from './Filters'
import {ChannelRows} from './ChannelRows'
import {useViewer} from './viewer'
import {allUnavailable} from './weekly'
import {recentCheck} from './tuning'
import {searchChannels,nextChannel} from './browse'
import {version} from '../package.json'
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
  if(!urls.length||!results?.size||!urls.some(u=>results.get(u)?.manual))return null
  const checks=urls.map(url=>recentCheck(url,results))
  const ok=checks.includes(true)
  if(!ok&&checks.includes(undefined))return null
  const description=ok?'有线路可达':'直连检测异常'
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
  const lib=useLibrary(notify,5000)
  const collections=useCollections(lib.catalog.map)
  const {favorites,history,recent:recentOrder,record,saved:fav}=collections
  const [removing,setRemoving]=useState<Item>()
  const [skipRed,setSkipRed]=useLocal('skipRed',false)
  const [autoPlay,setAutoPlay]=useLocal('autoPlay',false)
  const initialised=useRef(false)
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
  const [tier,setTier]=useState('')
  function pickArea(area:string){setArea(area);setTier('')}
  const [cursor,setCursor]=useState('')
  const [favoriteOrder,setFavoriteOrder]=useState(0)
  const search=useRef<HTMLInputElement>(null)

  const [panel,setPanel]=useState<'tools'|'locked'|'lines'|''>('')
  function stop(){
    setPanel('');setPlaying(false);setSession(0);setFirstLine(-1)
    if(full)fullscreen(false)
  }
  const viewer=useViewer(()=>{stop();notify('定时结束，已停止播放')})
  const {all,map}=lib.catalog
  const items=useMemo(()=>{
    const base=tab===0?all:Array.from(new Set((tab===1?favorites:recentOrder)
      .map(id=>map.get(id)).filter((x):x is Item=>!!x)))
    return scope?base.filter(x=>x.sources.includes(scope)):base
  },[map,tab,all,scope,recentOrder,favorites])
  const searched=useMemo(()=>searchChannels(items,query),[items,query])
  const located=useMemo(()=>country?searched.filter(c=>c.nation===country&&
    (!area||c.region===area)&&(!tier||c.mainlandType===tier)):searched,[searched,country,area,tier])
  const filtered=useMemo(()=>group?located.filter(c=>c.categories.includes(group)):located,[located,group])
  const resume=record?history.map(id=>map.get(id)).find(c=>c?.urls.length):undefined
  const highlighted=cursor?map.get(cursor):undefined
  const target=highlighted?filtered.indexOf(highlighted):-1
  const resolved=map.get(chosen)
  const current=resolved||resume||all[0]
  const selected=useMemo(()=>filtered.findIndex(c=>c.uid===current?.uid),[filtered,current])
  const guide=useGuide(lib.interval,current)
  const recs=useMemo(()=>all.filter(x=>x.art!=null&&x.uid!==current?.uid),[all,current])
  const display=recs.length?recs:all.slice(0,17).filter(x=>x.uid!==current?.uid).slice(0,16)
  useEffect(()=>{
    if(!lib.ready)return
    if(!initialised.current){
      initialised.current=true
      if(autoPlay&&resume&&!chosen&&!document.hidden&&!dialog){
        setChosen(resume.uid);setSession(1);setReveal(n=>n+1)
        return
      }
    }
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
    pickArea('')
  }
  function reset(){
    pickCountry('');setGroup('');setQuery('');setScope('')
  }
  useEffect(()=>{reset()},[lib.lite])

  const previous=collections.previousFor(current)
  function choose(c:Item,line=-1){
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
    if(!filtered.length)return notify('当前列表为空，请先调整筛选')
    const index=nextChannel(filtered,selected<0&&by<0?0:selected,by,skipRed,lib.health.results)
    if(index<0)return notify('请从列表中手动选台')
    if(filtered[index]===current&&playing)return notify('当前列表没有其他可切换的频道')
    choose(filtered[index]);setReveal(v=>v+1)
  }
  function heart(c:Item){
    notify(collections.toggleFavorite(c)?'已添加到我的收藏':'已取消收藏')
  }
  function moveFirst(c:Item){
    collections.moveFirst(c)
    setFavoriteOrder(n=>n+1)
    notify('已移到收藏首位')
  }
  function goto(n:number){
    if(n===2)collections.openRecent()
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
      if(e.key==='Escape'&&!e.isComposing){
        if(!drawer&&!dialog&&!panel&&document.activeElement===search.current){setCursor('');search.current?.blur();if(query)setQuery('')}
        else back()
      }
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
  const errors=lib.retryCount>0
  const activeFeeds=lib.list.filter(x=>!x.disabled)
  const narrowed=!!(query.trim()||group||scope||country)
  const heading=tab?tabs[tab]:narrowed?'筛选结果':'全部频道'
  return <div className={'app '+(big?'large ':'')+(mobile?'android ':'')+(full?'isFull ':'')+(drawer?'drawer':'')}>
    <header className="top">
      <Brand/>
      <nav>{[TvMinimalPlay,Heart,History].map((Icon,i)=>
        <button key={i} disabled={!lib.ready} className={tab===i?'active':''} onClick={()=>goto(i)}>
          <Icon size={19}/>{tabs[i]}</button>)}</nav>
      <div className="spacer"/>
      <button className="worldOpen" disabled={!lib.ready} title="全球频道库" aria-label="全球频道库" onClick={()=>setDialog('world')}><Globe2 size={19}/><span>全球频道</span></button>
      <button className="sourceOpen" onClick={sources} title={errors?lib.retryCount+' 个源未完整更新':'电视源管理'}>
        {lib.busy.length?<LoaderCircle size={18} className="spin"/>:<Layers3 size={18}/>}电视源{errors&&<i/>}
      </button>
      <button title="设置" aria-label="设置" disabled={!lib.ready} onClick={()=>setDialog('settings')}><Settings size={21}/></button>
      {window.desktop&&<div className="windowBar">
        <button title="最小化" onClick={()=>window.desktop?.action('minimize')}><Minus size={17}/></button>
        <button title="最大化 / 还原" onClick={()=>window.desktop?.action('maximize')}><Square size={13}/></button>
        <button title="关闭窗口" onClick={()=>window.desktop?.action('close')}><X size={18}/></button>
      </div>}
    </header>
    {!lib.ready?<div className="catalogLoading" role="status"><LoaderCircle className="spin" size={24}/>正在读取本机频道…</div>:<main>
      <section className="watch">
        <Player key={JSON.stringify([resolved?chosen:current?.uid,session])} item={current} session={resolved?session:0} step={step}
          automatic={!!lib.interval} results={lib.health.results} firstLine={firstLine} onPlaying={setPlaying} onPlayback={lib.health.onPlayback} openChannels={openChannels}
          onPlay={line=>{if(current)choose(current,line)}} full={full} setFull={fullscreen} onSources={sources}
          panel={panel} setPanel={setPanel} viewer={viewer} onStop={()=>{viewer.sleep(0);stop()}}
          previous={previous?()=>{if(!filtered.includes(previous))goto(0);choose(previous);setReveal(n=>n+1)}:undefined}
          favorite={!!current&&fav.has(current.uid)} onStar={()=>current&&heart(current)}
          onWatched={url=>{if(current)collections.watched(current,url)}}/>
        {current&&<div className="now">
          <Mark item={current}/>
          <div className="details"><h1 className={allUnavailable(current,lib.health.results)?'unavailable':undefined}>{current.name}</h1>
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
              <b className={allUnavailable(c,lib.health.results)?'unavailable':undefined}>{c.name}</b><CirclePlay size={18}/></button>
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
            lib.busy.length?<button title="停止更新" onClick={lib.stopUpdates}><Square size={15}/></button>:
            <button title="更新电视源" disabled={!activeFeeds.some(x=>x.url)} onClick={()=>lib.refresh()}>
              <RefreshCw size={17}/></button>}
        </div>
        <div className="search"><Search size={17}/><input ref={search} placeholder="搜索频道或 #台号" value={query}
          onChange={e=>{setQuery(e.target.value);setCursor('')}} aria-label="搜索频道"
          onBlur={()=>setCursor('')}
          aria-controls="channelRows" aria-activedescendant={target>=0?'row-'+filtered[target].number:undefined}
          onKeyDown={e=>{
            if(e.key==='Enter'&&query.trim()&&filtered.length&&!e.nativeEvent.isComposing){
              e.preventDefault()
              if(cursor&&target<0){setCursor('');notify('频道列表已更新，请重新选台');return}
              choose(filtered[target<0?0:target])
            }
            if((e.key==='ArrowDown'||e.key==='ArrowUp')&&!e.nativeEvent.isComposing&&filtered.length){
              e.preventDefault()
              const next=e.key==='ArrowDown'?Math.min(filtered.length-1,target+1):Math.max(0,target-1)
              setCursor(filtered[next].uid);setReveal(n=>n+1)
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
        <Filters items={items} located={located} country={country} area={area} group={group} active={narrowed}
          pickCountry={pickCountry} pickArea={pickArea} tier={tier} pickTier={setTier} pickGroup={setGroup} reset={reset}/>
        <ChannelRows items={filtered} selected={target<0?selected:target} reveal={reveal} resetKey={JSON.stringify([tab,query,scope,group,country,area,tier,favoriteOrder])}
          render={c=><div key={c.uid} id={'row-'+c.number} className={'row '+(filtered[target]===c?'cursor ':'')+(current?.uid===c.uid?'selected':'')}>
            <button className="channel" title={allUnavailable(c,lib.health.results)?c.name+' · 所有线路检测失败，仍可尝试播放':c.name} onClick={()=>choose(c)}>
              <span className="number">{String(c.number).padStart(2,'0')}</span>
              <Mark item={c}/><span className="channelText"><span className={allUnavailable(c,lib.health.results)?'name unavailable':'name'}>{c.name}</span>
              <small className="region">{c.country!=='未标注'&&c.country+' · '}{group||c.group}
                {c.urls.length>1&&<span className="lineCount"> · {c.urls.length} 条线路</span>}
                {c.pages?.includes(c.urls[0])&&<span className="webBadge">内嵌</span>}
              </small></span>
              {!c.pages?.includes(c.urls[0])&&<LineStatus urls={c.urls.filter(url=>!c.pages?.includes(url))} results={lib.health.results}/>}
              {c.uid===current?.uid&&<span className={'equalizer '+(playing?'run':'')}><i/><i/><i/><i/></span>}
            </button>
            {tab===1&&<button className="rowAction" title="移到收藏首位" aria-label={'移到收藏首位 '+c.name}
              disabled={favorites[0]===c.uid} onClick={()=>moveFirst(c)}><ArrowUpToLine size={17}/></button>}
            {tab===2&&<button className="rowAction" title="移除这条观看记录" aria-label={'移除观看记录 '+c.name}
              onClick={()=>{setRemoving(c);setDialog('removeRecent')}}><X size={18}/></button>}
            <button className={fav.has(c.uid)?'liked':''} aria-label={(fav.has(c.uid)?'取消收藏 ':'收藏 ')+c.name} onClick={()=>heart(c)}>
              <Heart size={17} fill={fav.has(c.uid)?'currentColor':'none'}/></button>
          </div>}
          empty={<div className="empty"><ListVideo size={34}/>
            <strong>{narrowed?'没有找到相关频道':tab===1?'还没有收藏的频道':tab===2?'暂无观看记录':'暂无频道'}</strong>
            {group&&located.length>0?<button className="accent" onClick={()=>setGroup('')}>清除类别，查看 {located.length} 台</button>:
              narrowed&&<button className="accent" onClick={reset}>清除筛选</button>}
            {(!narrowed||!!tab)&&<button className="accent" onClick={()=>all.length?goto(0):sources()}>{all.length?'查看全部频道':'管理电视源'}</button>}
          </div>}
        />
      </aside>
    </main>}
    {dialog==='world'&&<World lib={lib} items={all} filter={(code,area)=>{goto(0);setCountry(code);pickArea(area);setDialog('')}} close={()=>setDialog('')} show={showFeed}/>}
    {dialog==='sources'&&<Manage lib={lib} show={showFeed} openWorld={()=>setDialog('world')} close={()=>setDialog('')} added={id=>{
      showFeed(id);notify('导入成功，已筛选新电视源')
    }}/>}
    {dialog==='settings'&&<Modal title="设置" close={()=>setDialog('')}>
      <Schedule lib={lib}/>
      <GuideControl guide={guide}/>
      <label className="setting"><strong>大字模式</strong><input type="checkbox" checked={big} onChange={()=>setBig(!big)}/></label>
      <label className="setting"><strong>换台时跳过标红频道</strong><input type="checkbox" checked={skipRed} onChange={()=>setSkipRed(!skipRed)}/></label>
      <label className="setting"><strong>在本机记录最近观看</strong><input type="checkbox" checked={record} onChange={()=>{collections.toggleRecord();if(record)setAutoPlay(false)}}/></label>
      <label className="setting"><strong>启动时自动播放上次频道</strong><input type="checkbox" disabled={!record} checked={autoPlay&&record} onChange={()=>setAutoPlay(!autoPlay)}/></label>
      <p>每个频道默认使用上次播通的线路。关闭记录或清空历史会清除线路记忆。</p>
      <div className="setting"><button onClick={()=>setDialog('clear')}>清空观看记录</button><button className="accent" onClick={sources}>管理电视源</button></div>
      <h3>此时天涯</h3>
      <p>版本 {version}</p>
      <p>公益播放器，无广告、无需登录。收藏和订阅保存在本机，关闭应用后不在后台更新。封面为 AI 示意图。</p>
      {mobile&&<p>全屏上下滑动换台，点锁形按钮防止误触。搜索时输入 # 加台号可以精确定位。</p>}
      {!mobile&&<p>上下键换台，左右键调节音量，空格播放或暂停。F 全屏，M 静音，R 切换线路，L 返回上一台，Ctrl + F 搜索，Esc 返回。</p>}
    </Modal>}
    {dialog==='guide'&&<Modal title={(current?.name||'')+' · 节目单'} close={()=>setDialog('')}>
      {!guide.upcoming.length&&<p>暂未匹配到该频道的后续节目。请检查节目单日期、频道 ID 和名称。</p>}
      {guide.upcoming.map((p,i)=><div className={'slot '+(p.start<=guide.now?'accent':'')} key={i}>
        <time>{new Date(p.start).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
        <span>{p.title}</span></div>)}
    </Modal>}
    {dialog==='removeRecent'&&removing&&<Modal title="移除这条观看记录？" close={()=>setDialog('')}>
      <p>移除「{removing.name}」的观看记录和上次使用的线路，保留收藏和当前播放。</p>
      <div className="line">
        <button className="secondary" onClick={()=>setDialog('')}>取消</button>
        <button className="primary" onClick={()=>{
          collections.remove(map.get(removing.uid)||removing)
          setRemoving(undefined);setDialog('');notify('已移除观看记录')
        }}>确认移除</button>
      </div>
    </Modal>}
    {dialog==='clear'&&<Modal title="清空观看记录？" close={()=>setDialog('')}>
      <p>将删除本机的最近观看记录，保留收藏和电视源。</p>
      <button className="primary" onClick={()=>{collections.clear();setDialog('');notify('已清空观看记录')}}>确认清空</button>
    </Modal>}
    {toast&&<div className="toast" role="status">{toast}</div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
