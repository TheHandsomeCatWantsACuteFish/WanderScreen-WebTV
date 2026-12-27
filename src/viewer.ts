import {storePreference} from './preferences'
import {useEffect,useRef,useState} from 'react'
import {mobile,read} from './platform'

export const sizing={contain:'原比例',cover:'铺满裁切',fill:'拉伸'}
export type Fit=keyof typeof sizing
export const sizes=Object.keys(sizing) as Fit[]
export const durations=[0,15,30,45,60,90,120]
export const durationName=(m:number)=>m?m+' 分钟':'关闭'

// Owned by the app, not a channel. Never carry a running timer into a new launch.
export function useViewer(onStop:()=>void){
  const [fit,setFit]=useState<Fit>(()=>{
    const stored=read<Fit>('videoFit','contain')
    return sizes.includes(stored)?stored:'contain'
  })
  const [until,setUntil]=useState(0)
  const [minutes,setMinutes]=useState(0)
  const stop=useRef(onStop)
  stop.current=onStop
  useEffect(()=>{
    storePreference('videoFit',JSON.stringify(fit))
    mobile?.resizeVideo?.(fit)
  },[fit])
  function sleep(m:number){
    setMinutes(m)
    setUntil(m?Date.now()+60000*m:0)
  }
  useEffect(()=>{
    if(!until)return
    let done=false,timer=0
    const tick=()=>{
      if(done)return
      clearTimeout(timer)
      const left=until-Date.now()
      if(left<=0){
        done=true
        sleep(0)
        stop.current()
      }else{
        setMinutes(Math.ceil(left/60000))
        timer=window.setTimeout(tick,(left-1)%60000+1)
      }
    }
    tick()
    window.addEventListener('resume',tick)
    window.addEventListener('focus',tick)
    document.addEventListener('visibilitychange',tick)
    return ()=>{
      done=true;clearTimeout(timer)
      window.removeEventListener('resume',tick)
      window.removeEventListener('focus',tick)
      document.removeEventListener('visibilitychange',tick)
    }
  },[until])
  return {fit,setFit,minutes,sleep}
}
export type Viewer=ReturnType<typeof useViewer>

// Listen only during an interrupted session. Explicit pause, stop or channel changes disarm it.
export function useNetworkRecovery(interrupted:boolean,restart:()=>void,wasOffline=false){
  const action=useRef(restart)
  action.current=restart
  useEffect(()=>{
    if(!interrupted)return
    let done=false
    const resume=()=>{
      if(done||document.hidden||!navigator.onLine)return
      done=true
      action.current()
    }
    // An online event can arrive while the app is hidden. Do not reconnect
    // on an ordinary focus change after an unrelated server error.
    // The connection can return between the native error and this React effect.
    // Only a confirmed offline failure permits immediate recovery in that case.
    let reconnected=wasOffline&&navigator.onLine
    const online=()=>{reconnected=true;resume()}
    const visible=()=>{if(reconnected)resume()}
    window.addEventListener('online',online)
    document.addEventListener('visibilitychange',visible)
    window.addEventListener('resume',visible)
    if(reconnected)resume()
    return ()=>{
      done=true
      window.removeEventListener('online',online)
      document.removeEventListener('visibilitychange',visible)
      window.removeEventListener('resume',visible)
    }
  },[interrupted,wasOffline])
}
