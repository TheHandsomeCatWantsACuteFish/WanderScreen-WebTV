import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {rowRange} from './tuning'

type Props<T>={
  items:T[];resetKey:string;reveal:number;selected:number
  render:(item:T)=>ReactNode;empty:ReactNode
}

// A fixed row pitch also allows a direct jump to the last channel without building previous pages.
export function ChannelRows<T extends {uid:string;aliases:string[]}>({items,resetKey,reveal,selected,render,empty}:Props<T>){
  const root=useRef<HTMLDivElement>(null)
  const [view,setView]=useState({top:0,height:600,pitch:58})
  const revealAt=useRef(selected)
  const previous=useRef({items,resetKey,reveal})
  revealAt.current=selected
  useLayoutEffect(()=>{
    const el=root.current!
    let frame=0
    function read(){
      frame=0
      const pitch=parseFloat(getComputedStyle(el).getPropertyValue('--pitch'))||58
      const height=el.clientHeight,top=el.scrollTop
      setView(prev=>prev.height===height&&prev.top===top&&prev.pitch===pitch?prev:{top,height,pitch})
    }
    function scroll(){if(items.length>100&&!frame)frame=requestAnimationFrame(read)}
    const resize=new ResizeObserver(read)
    resize.observe(el)
    el.addEventListener('scroll',scroll,{passive:true})
    read()
    return ()=>{resize.disconnect();el.removeEventListener('scroll',scroll);cancelAnimationFrame(frame)}
  },[items.length])
  useLayoutEffect(()=>{
    const prior=previous.current
    previous.current={items,resetKey,reveal}
    const el=root.current!
    if(prior.resetKey!==resetKey){
      el.scrollTop=0
      setView(old=>old.top?{...old,top:0}:old)
      return
    }
    // A refreshed source can add hundreds of rows above the visible channel.
    // Respect explicit navigation, otherwise keep the first visible row and
    // its sub-row offset. If removed, use the next surviving neighbour.
    if(prior.items===items||prior.reveal!==reveal||!el.scrollTop)return
    const pitch=parseFloat(getComputedStyle(el).getPropertyValue('--pitch'))||58
    const first=Math.floor(el.scrollTop/pitch)
    for(let i=first;i<Math.min(first+3,prior.items.length);i++){
      const uid=prior.items[i].uid
      const next=items.findIndex(item=>item.uid===uid||item.aliases.includes(uid))
      if(next<0)continue
      if(next!==i){
        el.scrollTop+=(next-i)*pitch
        setView({height:el.clientHeight,top:el.scrollTop,pitch})
      }
      break
    }
  },[items,resetKey,reveal])
  useLayoutEffect(()=>{
    if(!reveal||revealAt.current<0)return
    const el=root.current!
    const pitch=parseFloat(getComputedStyle(el).getPropertyValue('--pitch'))||58
    const y=revealAt.current*pitch
    if(y<el.scrollTop||y+pitch>el.scrollTop+el.clientHeight){
      el.scrollTop=Math.max(0,y-(el.clientHeight-pitch)/2)
      setView({height:el.clientHeight,top:el.scrollTop,pitch})
    }
  },[reveal])
  const {start,end}=rowRange(items.length,view.top,view.height,view.pitch)
  return <div id="channelRows" className="rows" ref={root}>
    {start>0&&<div aria-hidden style={{height:start*view.pitch}}/>}
    {items.slice(start,end).map(render)}
    {end<items.length&&<div aria-hidden style={{height:(items.length-end)*view.pitch}}/>}
    {!items.length&&empty}
  </div>
}
