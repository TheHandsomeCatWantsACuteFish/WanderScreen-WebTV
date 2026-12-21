import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {Item} from '../src/global'
import type {Library} from '../src/library'
import {mobile} from '../src/platform'
import {useNetworkRecovery} from '../src/viewer'
import {playOrder,rememberLine} from '../src/tuning'

type Status='loading'|'playing'|'paused'|'failed'
type Session={
  item:Item
  plan:ReturnType<typeof playOrder>
  at:number
  request:number
  status:Status
  quality:number
  recorded:boolean
  interrupted?:boolean
  retried?:boolean
}

export function usePlayer(health:Library['health'],record:(item:Item)=>void){
  const frame=useRef<HTMLDivElement>(null)
  const sequence=useRef(0)
  const active=useRef<Session|undefined>(undefined)
  const [current,setCurrent]=useState<Session>()
  const [full,setFull]=useState(false)
  const timeout=useRef(0)

  function show(s?:Session){
    active.current=s
    setCurrent(s)
  }
  useNetworkRecovery(current?.status==='failed'&&!!current.interrupted,()=>{
    if(active.current?.interrupted)tune(active.current.item)
  })
  function stop(){
    clearTimeout(timeout.current)
    show()
    mobile?.transport('stop')
    health.onPlayback('')
    setFull(false)
  }
  function watchdog(request:number,web=false){
    clearTimeout(timeout.current)
    timeout.current=window.setTimeout(()=>signal(request,'network',0),web?21000:12000)
  }
  function attempt(s:Session,at:number){
    clearTimeout(timeout.current)
    health.onPlayback('')
    if(at>=s.plan.length){
      mobile?.transport('stop')
      show({...s,status:'failed',quality:0})
      return
    }
    const request=++sequence.current
    show({...s,at,request,interrupted:false,quality:0,status:'loading'})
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
    const plan=playOrder(item.urls,health.results,first)
    attempt({item,plan,at:0,request:0,quality:0,recorded:false,status:'loading'},0)
  }
  function signal(id:number,kind:string,data:number){
    const s=active.current
    if(!s||s.request!==id||s.status==='failed')return
    if(kind==='quality')return show({...s,quality:data})
    if(kind==='playing'){
      clearTimeout(timeout.current)
      if(!s.recorded)record(s.item)
      rememberLine(s.plan[s.at].url)
      health.onPlayback(s.plan[s.at].url)
      return show({...s,status:'playing',recorded:true})
    }
    if(kind==='paused'){
      clearTimeout(timeout.current)
      return show({...s,status:'paused'})
    }
    if(kind==='loading'){
      if(s.status!=='loading'){
        watchdog(id)
        show({...s,status:'loading'})
      }
      return
    }
    if(!['network','ended','error','unavailable'].includes(kind))return
    if(s.status==='paused'||!navigator.onLine||document.hidden){
      attempt({...s,interrupted:s.status!=='paused'&&!document.hidden},s.plan.length)
    }else if(kind==='network'&&s.at+1===s.plan.length&&!s.retried){
      attempt({...s,retried:true},s.at)
    }else attempt({...s,interrupted:kind==='network'},s.at+1)
  }
  function control(cmd='toggle'){
    const s=active.current
    if(!s)return
    if(s.status==='failed'){
      if(cmd!=='pause')tune(s.item)
      else show({...s,interrupted:false})
    }else if(cmd==='pause'||(cmd==='toggle'&&s.status!=='paused')){
      mobile?.transport('pause')
    }else if(s.status==='paused'){
      watchdog(s.request)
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
    function pause(){clearTimeout(timeout.current)}
    window.addEventListener('pause',pause)
    return ()=>{pause();window.removeEventListener('pause',pause)}
  },[])
  return {frame,full,setFull,current,control,tune,stop}
}
