import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {Item} from '../src/global'
import type {Library} from '../src/library'
import {mobile} from '../src/platform'
import {preferredLine} from '../src/routeMemory'
import {useNetworkRecovery} from '../src/viewer'
import {playOrder,reconcilePlan,rememberLine,rememberFailure,playbackIssue} from '../src/tuning'

type Status='loading'|'playing'|'paused'|'failed'
type Session={
  item:Item
  plan:ReturnType<typeof playOrder>
  at:number
  request:number
  status:Status
  quality:number
  recorded:boolean
  disconnected?:boolean
  interrupted?:boolean
  retried?:boolean
  restartOnPlay?:boolean
  pausePending?:boolean
  issue?:string
}

export function usePlayer(health:Library['health'],map:ReadonlyMap<string,Item>,record:(item:Item,url:string)=>void){
  const frame=useRef<HTMLDivElement>(null)
  const sequence=useRef(0)
  const active=useRef<Session|undefined>(undefined)
  const [current,setCurrent]=useState<Session>()
  const [full,setFull]=useState(false)
  const timeout=useRef(0)
  const latest=useRef({map,results:health.results})
  useLayoutEffect(()=>{latest.current={map,results:health.results}},[map,health.results])
  function refreshPlan(s:Session,catalog=latest.current.map){
    const item=catalog.get(s.item.uid)
    if(!item||item===s.item)return s
    return {...s,item,plan:reconcilePlan(s.plan,s.at,item.urls,latest.current.results,preferredLine(item))}
  }
  const canAdvance=!!current&&current.status==='loading'&&current.at+1<refreshPlan(current,map).plan.length

  function show(s?:Session){
    active.current=s
    setCurrent(s)
  }
  useNetworkRecovery(current?.status==='failed'&&!!current.interrupted,()=>{
    const s=active.current
    if(!s?.interrupted)return
    const item=latest.current.map.get(s.item.uid)
    if(item)tune(item,s.disconnected?item.urls.indexOf(s.plan[s.at].url):-1)
  },current?.disconnected)
  function stop(){
    clearTimeout(timeout.current)
    show()
    mobile?.transport('stop')
    health.onPlayback('')
    setFull(false)
  }
  function watchdog(request:number,web=false){
    clearTimeout(timeout.current)
    timeout.current=window.setTimeout(()=>signal(request,'timeout',0),web?21000:15000)
  }
  function attempt(s:Session,at:number){
    clearTimeout(timeout.current)
    health.onPlayback('',at<s.plan.length)
    if(at>=s.plan.length){
      mobile?.transport('stop')
      show({...s,status:'failed',quality:0})
      return
    }
    const request=++sequence.current
    show({...s,at,request,recorded:false,disconnected:false,interrupted:false,restartOnPlay:false,pausePending:false,quality:0,status:'loading'})
    const url=s.plan[at].url
    const web=s.item.pages?.includes(url)
    watchdog(request,web)
    if(web){
      if(mobile?.inlineStart)mobile.inlineStart(request,url)
      else signal(request,'error',0)
    }else mobile?.start(request,url)
  }
  function tune(item:Item,first=-1){
    if(!item.urls.length)return
    const plan=playOrder(item.urls,health.results,first,preferredLine(item))
    attempt({item,plan,at:0,request:0,quality:0,recorded:false,status:'loading'},0)
  }
  function pause(s:Session,pausePending=false){
    clearTimeout(timeout.current)
    health.onPlayback('')
    show({...s,status:'paused',pausePending})
  }
  function signal(id:number,kind:string,data:number){
    let s=active.current
    if(!s||s.request!==id||s.status==='failed')return
    if(kind==='quality')return show({...s,quality:data})
    // Pause and play may arrive in the same frame. Ignore the acknowledgement
    // for the old command when the viewer has already asked to resume.
    if(kind==='paused'&&s.pausePending)return show({...s,pausePending:false})
    if(s.status==='paused'){
      // A delayed frame or network error must never undo a deliberate pause.
      if(kind==='playing')mobile?.transport('pause')
      if(['network','ended','error','unavailable'].includes(kind))show({...s,restartOnPlay:true})
      return
    }
    if(kind==='playing'){
      clearTimeout(timeout.current)
      const item=latest.current.map.get(s.item.uid)
      if(!s.recorded){
        if(item)record(item,s.plan[s.at].url)
        rememberLine(s.plan[s.at].url)
      }
      health.onPlayback(s.plan[s.at].url)
      return show({...s,status:'playing',recorded:true,pausePending:false})
    }
    if(kind==='paused')return pause(s)
    if(kind==='loading'){
      if(s.status!=='loading'){
        health.onPlayback('',true)
        watchdog(id,!!s.item.pages?.includes(s.plan[s.at].url))
        show({...s,status:'loading'})
      }
      return
    }
    if(!['network','timeout','ended','error','unavailable'].includes(kind))return
    if(navigator.onLine&&!document.hidden){
      const issue=playbackIssue(kind,data)
      rememberFailure(s.plan[s.at].url,issue)
      s={...s,issue}
    }
    s=refreshPlan(s)
    if(kind==='timeout')kind='network'
    if(!navigator.onLine||document.hidden){
      attempt({...s,interrupted:!document.hidden,disconnected:!navigator.onLine,
        issue:navigator.onLine?s.issue:'网络已断开'},s.plan.length)
    }else if(kind==='network'&&s.at+1===s.plan.length&&!s.retried&&s.item.urls.includes(s.plan[s.at].url)){
      attempt({...s,retried:true},s.at)
    }else attempt({...s,interrupted:kind==='network',retried:false},s.at+1)
  }
  function nextLine(){
    const s=active.current&&refreshPlan(active.current)
    if(s&&s.at+1<s.plan.length)attempt({...s,retried:false},s.at+1)
  }
  function control(cmd='toggle'){
    const s=active.current
    if(!s)return
    if(s.status==='failed'){
      if(cmd!=='pause')tune(refreshPlan(s).item)
      else show({...s,interrupted:false})
    }else if(cmd==='pause'||(cmd==='toggle'&&s.status!=='paused')){
      if(s.status==='paused')return
      pause(s,true)
      mobile?.transport('pause')
    }else if(s.status==='paused'){
      if(s.restartOnPlay){
        const next=refreshPlan(s)
        if(!next.item.urls.includes(s.plan[s.at].url))return tune(next.item)
        return attempt({...next,retried:false},s.at)
      }
      health.onPlayback('',true)
      show({...s,status:'loading'})
      watchdog(s.request,!!s.item.pages?.includes(s.plan[s.at].url))
      mobile?.transport('play')
    }
  }
  useLayoutEffect(()=>{
    window.mobileState=signal
    return ()=>{delete window.mobileState}
  })
  useLayoutEffect(()=>{
    function resize(){
      const rect=frame.current?.getBoundingClientRect()
      const px=(size:number)=>Math.round(size*devicePixelRatio)
      if(rect)mobile?.bounds(px(rect.left),px(rect.top),px(rect.width),px(rect.height))
    }
    resize()
    window.addEventListener('resize',resize)
    return ()=>window.removeEventListener('resize',resize)
  },[full])
  useEffect(()=>{
    // On Android the player is paused natively. A web page with no video yet
    // cannot send a pause acknowledgement, so transition locally as well.
    function suspend(){
      const s=active.current
      if(s&&(s.status==='loading'||s.status==='playing'))pause(s,true)
    }
    window.addEventListener('pause',suspend)
    return ()=>{clearTimeout(timeout.current);window.removeEventListener('pause',suspend)}
  },[])
  return {frame,full,setFull,current,control,tune,stop,nextLine,canAdvance}
}
