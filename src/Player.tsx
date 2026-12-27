import {origin,hostname} from './provenance'
import {storePreference} from './preferences'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, RotateCw, Maximize, Minimize, Volume2, VolumeX, LoaderCircle, TriangleAlert, ChevronLeft, PictureInPicture2, Radio, Heart, LockKeyhole, LockKeyholeOpen, Ellipsis, Timer, Square, X, Undo2 } from 'lucide-react'
import { mobile, read } from './platform'
import type {Item} from './global'
import {preferredLine} from './routeMemory'
import {ListVideo,ChevronDown} from 'lucide-react'
import type { Results } from './health'
import {playOrder,reconcilePlan,rememberLine,lineLabel,rememberFailure,playbackIssue,pageLabel} from './tuning'
import {sizes,sizing,durationName,durations,useNetworkRecovery,type Viewer} from './viewer'

interface Props {
  automatic:boolean
  panel:'tools'|'locked'|'lines'|''
  setPanel:(value:'tools'|'locked'|'lines'|'')=>void
  viewer:Viewer
  onStop:()=>void
  previous?:(()=>void)
  onStar:()=>void
  favorite:boolean
  item:Item | undefined
  session:number
  full:boolean
  setFull:(on:boolean)=>void
  onPlay:(line?:number)=>void
  firstLine:number
  results?:Results
  openChannels:()=>void
  onPlaying:(value:boolean)=>void
  onPlayback:(url:string,connecting?:boolean)=>void
  step:(direction:number)=>void
  onWatched:(url:string)=>void
  onSources:()=>void
}

let sequence=0
export default function Player({item,session,full,setFull,onPlay,step,onWatched,onSources,firstLine,results,openChannels,onPlaying,onPlayback,panel,setPanel,viewer,onStop,previous,onStar,favorite,automatic}:Props) {
  const box=useRef<HTMLDivElement>(null)
  const film=useRef<HTMLVideoElement>(null)
  const [state,setState]=useState('idle')
  // A session owns its route order. Background catalog updates cannot interrupt a healthy stream.
  const [{station,plan,position},setAttempt]=useState(()=>({
    station:item,plan:playOrder(item?.urls||[],results,firstLine,preferredLine(item)),position:0
  }))
  const [retried,setRetried]=useState(false)
  const [networkError,setNetworkError]=useState(false)
  const disconnected=useRef(false)
  const [issue,setIssue]=useState('')
  const route=plan[position]
  const choices=useMemo(()=>playOrder(item?.urls||[],results,-1,preferredLine(item)),[item,results,session])
  const upcoming=useMemo(()=>station===item?plan:reconcilePlan(plan,position,item?.urls||[],results,preferredLine(item)),
    [station,item,position,plan,results])
  const live=useRef({upcoming,item})
  useLayoutEffect(()=>{live.current={upcoming,item}},[upcoming,item])
  const [quality,setQuality]=useState(0)
  const [volume,setVolume]=useState(()=>read('volume',0.75))
  const savedVolume=useRef(read('previousVolume',0.75))
  const clickTimer=useRef(0)
  const choosing=useRef(false)
  const [visible,setVisible]=useState(true)
  const [hint,setHint]=useState('')
  const hideTimer=useRef<number>(0)
  const playing=state==='playing', loading=state==='loading', failed=state==='error'
  const userPaused=useRef(false)
  const playbackIntent=useRef<(pause:boolean)=>boolean>(()=>false)
  const locked=panel==='locked'
  const pages=item?.pages
  const inline=!!route&&!!station?.pages?.includes(route.url)
  const webId=useRef(0)
  const show=!panel&&(visible||!playing)
  const showTools=useRef(show)
  showTools.current=show
  const [hasFrame,setHasFrame]=useState(false)
  const swipe=useRef<{x:number;y:number}|null>(null)
  const waiting=networkError&&failed&&!userPaused.current
  const url=route?.url
  useNetworkRecovery(waiting,()=>{
    if(!userPaused.current&&item?.urls.length)onPlay(disconnected.current?item.urls.indexOf(url):undefined)
  },disconnected.current)
  const currentIndex=session?(item?.urls.indexOf(url)??-1):choices[0]?.index
  const canSwitch=choices.length>1||currentIndex===-1&&choices.length>0
  const canAdvance=position+1<upcoming.length
  function advance(){
    const {upcoming:next,item:latestItem}=live.current
    if(!latestItem||position+1>=next.length)return false
    setAttempt({station:latestItem,plan:next,position:position+1})
    setRetried(false)
    return true
  }
  function nextLine(){
    if(!item||!canSwitch||locked)return
    if(session&&!failed&&advance())return
    const at=choices.findIndex(c=>c.index===currentIndex)
    onPlay(choices[(at+1)%choices.length].index)
  }
  const webOnly=!!item?.website&&!item.urls.length
  function visit(external=false){
    if(!item?.website)return
    if(playing)toggle()
    if(loading||waiting)onStop()
    if(mobile)mobile.station(item.website,external)
    else if(window.desktop)window.desktop.station(item.website,external)
    else window.open(item.website,'_blank','noopener,noreferrer')
  }
  const latest=useRef(onWatched)
  latest.current=onWatched
  const start=()=>onPlay()
  function reveal(){
    clearTimeout(hideTimer.current)
    setVisible(true)
    hideTimer.current=window.setTimeout(()=>{if(!choosing.current)setVisible(false)},3300)
  }
  useEffect(()=>{
    onPlaying(playing)
    onPlayback(playing?url:'',loading)
  },[playing,loading,url,onPlaying,onPlayback])
  useEffect(()=>()=>onPlayback(''),[onPlayback])
  useEffect(()=>()=>clearTimeout(clickTimer.current),[])
  useEffect(()=>{reveal();return ()=>clearTimeout(hideTimer.current)},[state,full,panel])
  useEffect(()=>{
    if(!mobile) return
    const update=()=>{
      const r=box.current?.getBoundingClientRect()
      if(!r)return
      const px=(n:number)=>Math.round(n*devicePixelRatio)
      mobile?.bounds(px(r.left),px(r.top),px(r.width),px(r.height))
    }
    const observer=new ResizeObserver(update)
    const watch=box.current?.closest('.watch')
    observer.observe(box.current!)
    update()
    window.addEventListener('resize',update)
    watch?.addEventListener('scroll',update)
    return ()=>{observer.disconnect();window.removeEventListener('resize',update);watch?.removeEventListener('scroll',update)}
  },[full,item])

  useEffect(()=>{
    if(!session||!url){setState('idle');return}
    const id=++sequence
    const video=film.current!
    let dead=false,handled=false,watched=false
    let teardown=()=>{}
    let timer=0,monitor=0,buffering=false,pausePending=false,restartOnPlay=false,reconnecting=false
    setHasFrame(false)
    setNetworkError(false)
    disconnected.current=false
    userPaused.current=false
    setState('loading');setQuality(0);setHint(retried?'正在重新连接':position?'正在尝试备用线路 '+(route.index+1):'')
    const fail=(network=false,reason=playbackIssue(network?'network':'error'))=>{
      if(dead || handled) return
      if(userPaused.current){restartOnPlay=true;return}
      handled=true
      clearTimeout(timer)
      clearInterval(monitor)
      if(navigator.onLine&&!document.hidden&&!userPaused.current)rememberFailure(route.url,reason)
      disconnected.current=!navigator.onLine
      setIssue(disconnected.current?'网络已断开':reason)
      network=network||!navigator.onLine
      if(!userPaused.current&&navigator.onLine&&advance())return
      teardown();teardown=()=>{}
      const canRetry=()=>navigator.onLine&&!document.hidden&&!userPaused.current
      if(network&&!retried&&canRetry()&&live.current.item?.urls.includes(url)){
        reconnecting=true
        setState('loading');setHint('连接中断，即将重试')
        timer=window.setTimeout(()=>{
          reconnecting=false
          if(dead||canRetry()&&advance())return
          if(canRetry()&&live.current.item?.urls.includes(url))setRetried(true)
          else{disconnected.current=!navigator.onLine;setHint('');setNetworkError(true);setState('error')}
        },1000)
      }else{setHint('');setNetworkError(network);setState('error')}
    }
    function pause(pending:boolean){
      if(dead||handled&&!reconnecting)return
      clearTimeout(timer)
      restartOnPlay=restartOnPlay||reconnecting
      pausePending=pending
      buffering=false
      userPaused.current=true
      setState('paused');setHint('')
    }
    function suspend(){if(!userPaused.current)pause(true)}
    playbackIntent.current=paused=>{
      if(paused){pause(true);return false}
      if(restartOnPlay)return true
      userPaused.current=false
      event('loading')
      return false
    }
    function event(kind:string,value=0){
      if(dead||handled)return
      if(kind==='error'||kind==='ended'||kind==='network'||kind==='unavailable') {fail(kind==='network',playbackIssue(kind,value));return}
      if(kind==='paused'){
        if(pausePending){pausePending=false;return}
        pause(false)
        return
      }
      // Media3 and embedded pages may report a queued frame after a pause.
      // Stay paused until a new, explicit play request arrives.
      if(userPaused.current){
        if(kind==='playing'){
          if(mobile)mobile.transport('pause')
          else if(inline)window.desktop?.inlineControl(id,'pause')
          else video.pause()
        }
        return
      }
      if(kind==='quality'){setQuality(value);return}
      if(kind==='playing')pausePending=false
      if(kind==='loading'&&buffering)return
      buffering=kind==='loading'
      clearTimeout(timer)
      setState(kind)
      if(kind==='playing')setHint('')
      if(kind==='playing' && !watched){
        watched=true;setHasFrame(true)
        rememberLine(route.url)
        latest.current(route.url)
      }
      if(kind==='loading')timer=window.setTimeout(()=>fail(true,playbackIssue('timeout')),inline?21000:position+1<live.current.upcoming.length?12500:16000)
    }
    event('loading')
    if(mobile){
      window.addEventListener('pause',suspend)
      window.mobileState=(i,kind,data)=>{if(i===id)event(kind,data)}
      if(inline){
        if(mobile.inlineStart)mobile.inlineStart(id,url)
        else fail()
      }else mobile.start(id,url)
      teardown=()=>{delete window.mobileState;mobile?.transport('stop')}
    }else if(inline){
      const bridge=window.desktop
      if(!bridge?.inlineStart){fail();return}
      webId.current=id
      const receive=(e:Event)=>{
        const data=(e as CustomEvent).detail
        if(data.id===id)event(data.state)
      }
      const layout=()=>{
        const r=box.current?.getBoundingClientRect()
        const obscured=document.querySelector('.shade,.drawer,.toolShade,.playerSheet')
        const above=showTools.current?50:0
        const below=showTools.current?58:0
        bridge.inlineControl(id,'bounds',!r||obscured||!watched?[0,0,0,0]:
          [r.left,r.top+above,r.width,Math.max(1,r.height-above-below)])
      }
      window.addEventListener('broadcast-state',receive)
      window.addEventListener('broadcast-move',reveal)
      bridge.inlineStart(id,url)
      bridge.inlineControl(id,'style',[viewer.fit,volume])
      monitor=window.setInterval(layout,120)
      teardown=()=>{
        window.removeEventListener('broadcast-state',receive)
        window.removeEventListener('broadcast-move',reveal)
        bridge.inlineControl(id,'stop')
        webId.current=0
      }
    }else{
      // Some renderers freeze without a waiting event. Watch media time, not wall-clock playback duration.
      let lastTime=0,changed=performance.now()
      monitor=window.setInterval(()=>{
        if(video.paused||document.hidden||!watched||buffering||userPaused.current||lastTime!==video.currentTime){
          lastTime=video.currentTime;changed=performance.now()
        }else if(performance.now()-changed>15000)fail(true,playbackIssue('timeout'))
      },2500)
      video.onplaying=()=>{event('playing');event('quality',video.videoHeight)}
      video.onresize=()=>event('quality',video.videoHeight)
      video.onpause=()=>{if(!video.ended && !video.error) event('paused')}
      video.onwaiting=()=>{if(!userPaused.current) event('loading')}
      video.onerror=()=>fail(video.error?.code===2)
      video.onended=()=>event('ended')
      const play=()=>{
        if(dead||handled||userPaused.current)return
        video.play().catch(err=>{
          if(err.name==='NotAllowedError')event('paused')
          else if(err.name!=='AbortError')fail()
        })
      }
      if(/\.(mp4|webm|mp3|m4v)(\?|$)/i.test(url)){
        video.src=url
        play()
      } else {
        import('hls.js').then(({default:Hls,Events})=>{
          if(dead||handled)return
          if(!Hls.isSupported()){video.src=url;play();return}
          const hls=new Hls({enableWorker:true,abrEwmaDefaultEstimate:500000,maxBufferLength:18,backBufferLength:15,liveSyncDurationCount:3})
          teardown=()=>hls.destroy()
          hls.on(Events.ERROR,(_,data)=>{
            const status=data.response?.code||0
            const denied=[401,403,404,410,451].includes(status)&&data.details==='manifestLoadError'
            if(!data.fatal&&!(denied&&position+1<live.current.upcoming.length))return
            const network=data.type==='networkError'&&(!status||status>=500)
            fail(network,playbackIssue(network&&!status?'network':'error',status))
          })
          hls.on(Events.MANIFEST_PARSED,play)
          hls.loadSource(url)
          hls.attachMedia(video)
        }).catch(()=>fail())
      }
    }
    return ()=>{
      dead=true; clearTimeout(timer);clearInterval(monitor)
      if(mobile)window.removeEventListener('pause',suspend)
      playbackIntent.current=()=>false
      video.onerror=video.onplaying=video.onwaiting=video.onresize=video.onpause=video.onended=null
      teardown()
      if(!mobile){video.pause(); video.removeAttribute('src');video.load()}
    }
  },[session,url,position,plan,route,retried])

  useEffect(()=>{
    if(webId.current)window.desktop?.inlineControl(webId.current,'style',[viewer.fit,volume])
  },[volume,viewer.fit])
  useEffect(()=>{
    if(failed){
      if(mobile) mobile.transport('stop')
      else film.current?.pause()
    }
  },[failed])

  useEffect(()=>{
    if(mobile)mobile.volume(volume)
    else if(film.current)film.current.volume=volume
    storePreference('volume',String(volume))
    if(volume>0){
      savedVolume.current=volume
      storePreference('previousVolume',String(volume))
    }
  },[volume])

  function toggle(){
    if(!item){onSources();return}
    if(webOnly){visit();return}
    if(state==='idle'||failed){start();return}
    if(loading){onStop();return}
    if(playbackIntent.current(playing)){
      onPlay(currentIndex>=0?currentIndex:undefined)
      return
    }
    if(mobile)mobile.transport(playing?'pause':'play')
    else if(inline)window.desktop?.inlineControl(webId.current,playing?'pause':'play')
    else {
      const v=film.current!
      if(playing)v.pause()
      else{
        if(!Number.isFinite(v.duration)&&v.seekable.length)v.currentTime=Math.max(0,v.seekable.end(v.seekable.length-1)-2)
        v.play().catch(()=>start())
      }
    }
  }
  function mute(){setVolume(volume>0?0:savedVolume.current)}
  function press(){
    if(panel)return
    if(mobile){if(playing){if(show)setVisible(false);else reveal()}else toggle();return}
    clearTimeout(clickTimer.current)
    clickTimer.current=window.setTimeout(toggle,240)
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(panel||mobile||document.querySelector('.shade,.drawer')|| (e.target as HTMLElement)?.matches('input, textarea, select')|| e.altKey || e.ctrlKey || e.metaKey||e.shiftKey)return
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault();setVolume(v=>Math.round(Math.max(0,Math.min(1,v+(e.code==='ArrowLeft'?-.05:.05)))*100)/100);reveal();return
      }
      if(e.repeat)return
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();step(e.code==='ArrowUp'?-1:1);return}
      if(e.code==='KeyL')previous?.()
      if(e.code==='KeyR'&&canSwitch){e.preventDefault();nextLine();reveal()}
      if(e.code==='Space'&&(e.target as HTMLElement)?.matches('.officialPage button,.officialLink'))return
      if(e.code==='Space'){e.preventDefault();toggle()}
      if(e.code==='KeyF') setFull(!full)
      if(e.code==='KeyM'){mute();reveal()}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })

  const sorted=[...choices].sort((a,b)=>a.index-b.index)
  const source=item
  const last=preferredLine(source)
  const lineOptions=canSwitch&&source&&sorted.map(c=>
    <option key={c.url} value={c.index}>线路 {c.index+1}{last===c.url?' · 上次播放':''} · {origin(source,c.url).source} · {lineLabel(c.url,!!pages?.includes(c.url),results)}</option>)
  const failureInfo=failed&&lineOptions&&item?<select className="retryLine" aria-label="失败后选择线路" value=""
    onChange={e=>{
      const chosen=choices.find(c=>c.index===Number(e.target.value))
      if(chosen)onPlay(chosen.index)
    }}>
    <option value="" disabled>{issue} · {waiting?'联网后自动重试':'查看 '+choices.length+' 条线路'}</option>
    {lineOptions}
  </select>:<span>{issue}{source&&url?' · '+origin(source,url).source:''}{waiting?' · 联网后自动重试':''}</span>
  return <div ref={box} className={'screen '+(full?'cinema ':'')+(show?'':'quiet')}
    onMouseMove={e=>{if(!mobile && (e.movementX||e.movementY))reveal()}}>
    <video ref={film} style={{objectFit:viewer.fit}} playsInline className={mobile?'native':''}/>
    {(state==='idle'||(loading&&!hasFrame)||failed)&&<div className={'poster art a'+(item?.art??0)}/>}
    <div className="touch" onClick={press}
      onTouchStart={e=>{
        const t=e.touches[0]
        swipe.current=mobile&&full&&!panel&&e.touches.length===1?{x:t.clientX,y:t.clientY}:null
      }}
      onTouchCancel={()=>{swipe.current=null}}
      onTouchEnd={e=>{
        const origin=swipe.current
        swipe.current=null
        if(!origin||panel)return
        const t=e.changedTouches[0],dy=t.clientY-origin.y
        if(Math.abs(dy)>62&&Math.abs(dy)>Math.abs(t.clientX-origin.x)*1.6)step(dy<0?1:-1)
      }} onDoubleClick={()=>{
      if(!mobile){clearTimeout(clickTimer.current);setFull(!full)}
    }}/>
    {show&&<div className="overhead">
      {full&&<><button title="退出全屏" onClick={()=>setFull(false)}><ChevronLeft/><span>{item?.name||'返回'}</span></button>
        <button className="openList" title="全屏选台" onClick={openChannels}><ListVideo size={19}/>选台</button></>}
      {!full&&item&&!webOnly&&<span className="live"><Radio size={15}/> {playing?'直播中':loading?(canAdvance?'电视直播':'连接中'):failed?'已断开':state==='paused'?'已暂停':'电视直播'}</span>}
      {item?.website&&!webOnly&&!failed&&<button className="officialLink" onClick={()=>visit()}>官网</button>}
      {hint&&<small role="status">{hint}</small>}
      {item&&!webOnly&&!failed&&<div className="playerTools">
        {full&&<button className={favorite?'starred':''} title={favorite?'取消当前收藏':'收藏当前频道'} onClick={onStar}><Heart size={18} fill={favorite?'currentColor':'none'}/></button>}
        {full&&mobile&&<button title="锁定屏幕" onClick={()=>setPanel('locked')}><LockKeyhole size={18}/></button>}
        <button title="播放设置" aria-label="播放设置" onClick={()=>setPanel('tools')}>
          {viewer.minutes>0?<><Timer size={16}/>{viewer.minutes}分</>:<Ellipsis size={22}/>}</button>
      </div>}
    </div>}
    {item?.website&&(webOnly||failed)?<div className="problem officialPage">
      <strong>{item.name}</strong>
      {failed?failureInfo:<span>{pageLabel(item.website)}官方直播页 · 部分节目需登录或有地区限制</span>}
      <div><button className="primary" onClick={()=>visit()}>打开官网直播</button>
        <button className="secondary" onClick={()=>visit(true)}>浏览器打开</button>
        {failed&&<button className="secondary" title={waiting?'取消重试':'重试直连'} onClick={waiting?onStop:start}>{waiting?<Square size={15}/>:<RotateCw size={16}/>}</button>}</div>
    </div>:(!item||failed)&&<div className="problem"><TriangleAlert size={30}/>
      <strong>{!item?'还没有可用频道':'暂时无法播放'}</strong>
      {!item?<span>添加或启用电视源后即可观看</span>:failureInfo}
      <div><button className="primary" onClick={toggle}>{!item?'管理电视源':'重新播放'}</button>
      {waiting?<button className="secondary" onClick={onStop}>取消重试</button>:item&&<button className="secondary" onClick={()=>step(1)}>下一台</button>}</div>
    </div>}
    {loading&&canAdvance&&show&&!webOnly&&item&&<div className="connecting">
      <button title="停止连接" aria-label="取消连接" onClick={toggle}><LoaderCircle className="spin" size={21}/>正在连接</button>
      <button title={mobile?'换下一条线路':'换下一条线路 (R)'} aria-label="换下一条线路" onClick={nextLine}>换线路<SkipForward size={15}/></button>
    </div>}
    {item&&!webOnly&&!failed&&!playing&&(!loading||!canAdvance)&&<button className="bigplay" aria-label={loading?'取消连接':'开始播放'} onClick={toggle}>
      {loading?<LoaderCircle className="spin" size={32}/>:<Play size={30} fill="white"/>}</button>}
    {show&&item&&!webOnly&&!failed&&<div className="controls">
      <button title="上一台" onClick={()=>step(-1)}><SkipBack size={19} fill="currentColor"/></button>
      <button title={playing?'暂停':loading?'取消连接':'播放'} onClick={toggle}>{playing?<Pause fill="currentColor"/>:loading?<Square size={17} fill="currentColor"/>:<Play fill="currentColor"/>}</button>
      <button title="下一台" onClick={()=>step(1)}><SkipForward size={19} fill="currentColor"/></button>
      <button title="静音 / 取消静音" onClick={mute}>{volume===0?<VolumeX/>:<Volume2/>}</button>
      <input type="range" className="volume" aria-label="音量" min="0" max="1" step="0.01" value={volume}
        onChange={e=>setVolume(Number(e.target.value))} style={{background:'linear-gradient(to right, white '+volume*100+'%, #ffffff55 0)'}}/>
      <div className="spacer"/>
      {quality>0&&<span className="quality">{quality}P</span>}
      {canSwitch&&<label className="linePick" title="切换线路">
        {currentIndex<0?'原线路':'线路 '+(currentIndex+1)+'/'+choices.length}<ChevronDown size={14}/>
        <select aria-label="切换线路" value={currentIndex} onFocus={()=>{choosing.current=true}}
          onBlur={()=>{choosing.current=false;reveal()}}
          onChange={e=>{
            const chosen=choices.find(c=>c.index===Number(e.target.value))
            if(chosen)onPlay(chosen.index)
          }}>
          {currentIndex<0&&<option disabled value={-1}>原线路 · 清单已更新</option>}
          {lineOptions}
        </select>
      </label>}
      <button className="retry" title="重新连接" onClick={start}><RotateCw size={19}/></button>
        {!mobile&&!inline&&document.pictureInPictureEnabled&&playing&&<button title="画中画" onClick={async()=>{
        try{if(document.pictureInPictureElement)await document.exitPictureInPicture()
        else await film.current?.requestPictureInPicture()}catch{setHint('当前无法使用画中画')}
      }}><PictureInPicture2/></button>}
      <button title={full?'退出全屏':'全屏'} onClick={()=>setFull(!full)}>{full?<Minimize/>:<Maximize/>}</button>
    </div>}
    {locked&&<div className="lockLayer" onClick={reveal}>
      {visible&&<button title="解锁屏幕" onClick={()=>setPanel('')}><LockKeyholeOpen size={18}/>点击解锁</button>}
    </div>}
    {panel==='lines'&&source&&item&&<div className="toolShade" onClick={()=>setPanel('')}>
      <div className="viewerMenu routeMenu" role="dialog" aria-label="线路详情" onClick={e=>e.stopPropagation()}>
        <div className="viewerHeading">线路详情 · {sorted.length} 条
          <button title="关闭线路详情" onClick={()=>setPanel('')}><X size={18}/></button>
        </div>
        {sorted.map(c=>{
          const info=origin(source,c.url,automatic)
          const current=!!session&&url===c.url
          const index=item.urls.indexOf(c.url)
          return <button className="routeEntry" key={c.url} aria-current={current} disabled={index<0}
            onClick={()=>{setPanel('');if(!current||!playing)onPlay(index)}}>
            <strong>线路 {c.index+1}{current?' · 当前':''}{last===c.url?' · 上次播放':''}</strong>
            <span>{index<0?'清单已更换':lineLabel(c.url,!!pages?.includes(c.url),results)}</span>
            <small>{info.source} · {info.mode}{info.at?' · '+new Date(info.at).toLocaleDateString('zh-CN')+' 核对':''}</small>
            <small>{hostname(c.url)}</small>
          </button>
        })}
      </div>
    </div>}
    {panel==='tools'&&<div className="toolShade" onClick={()=>setPanel('')}>
      <div className="viewerMenu" role="dialog" aria-label="播放设置" onClick={e=>e.stopPropagation()}>
        <div className="viewerHeading">播放设置
          {!!choices.length&&<button className="openRoutes" onClick={()=>setPanel('lines')}>线路详情</button>}
          <button title="关闭播放设置" onClick={()=>setPanel('')}><X size={18}/></button>
        </div>
        <div className="viewerRow"><span>画面</span><div className="segments">{sizes.map(f=>
          <button key={f} aria-pressed={viewer.fit===f} onClick={()=>viewer.setFit(f)}>{sizing[f]}</button>)}</div></div>
        <div className="viewerRow"><label htmlFor="sleep">定时停止</label>
          <select id="sleep" value={viewer.minutes?'-1':'0'} onChange={e=>viewer.sleep(Number(e.target.value))}>
            {viewer.minutes>0&&<option disabled value="-1">剩余 {durationName(viewer.minutes)}</option>}
            {durations.map(m=><option key={m} value={m}>{durationName(m)}</option>)}
          </select>
        </div>
        <div className="viewerActions">
          <button disabled={!previous} onClick={previous}><Undo2 size={16}/>返回上一台</button>
          <button disabled={!session} onClick={onStop}><Square size={13} fill="currentColor"/>停止播放</button>
        </div>
      </div>
    </div>}
  </div>
}
