import {useMemo,useState} from 'react'
import type {Item} from './global'
import {useLocal} from './library'
import {clearLines,forgetLine,saveLine} from './routeMemory'

// Different providers can refer to the same station. Remove every known
// alias but keep IDs outside the active catalogue (e.g. while in Lite mode).
function without(ids:string[],item:Item){
  const aliases=new Set(item.aliases)
  return ids.filter(id=>!aliases.has(id))
}
function first(ids:string[],item:Item){
  return [item.uid,...without(ids,item)]
}

export function useCollections(map:ReadonlyMap<string,Item>){
  const [favorites,setFavorites]=useLocal<string[]>('favorites',[])
  const [history,setHistory]=useLocal<string[]>('history',[])
  const [record,setRecord]=useLocal('record',true)
  // Freeze the ordering while browsing Recent so Next cannot loop between two stations.
  const [recent,setRecent]=useState<string[]>([])
  // The return key still works without logging the viewing session on disk.
  const [session,setSession]=useState<string[]>([])
  const saved=useMemo(()=>new Set(favorites.map(id=>map.get(id)?.uid??id)),[map,favorites])
  const previous=useMemo(()=>{
    const ids=record?[...session,...history]:session
    return ids.map(id=>map.get(id)).filter((item):item is Item=>!!item?.urls.length)
  },[map,record,session,history])
  function watched(item:Item,url:string){
    setSession(old=>first(old,item).slice(0,2))
    if(!record)return
    if(item.urls.includes(url))saveLine(item.uid,url)
    setHistory(old=>first(old,item).slice(0,60))
  }
  function remove(item:Item){
    setSession(ids=>without(ids,item))
    setHistory(ids=>without(ids,item))
    setRecent(ids=>without(ids,item))
    forgetLine(item)
  }
  function clear(){
    clearLines()
    setSession([])
    setHistory([])
    setRecent([])
  }
  function toggleRecord(){
    if(record)clearLines()
    setSession([])
    setRecord(!record)
  }
  function moveFirst(item:Item){
    setFavorites(ids=>first(ids,item))
  }
  function toggleFavorite(item:Item){
    const remove=saved.has(item.uid)
    setFavorites(ids=>remove?without(ids,item):first(ids,item))
    return !remove
  }
  return {favorites,saved,history,recent,record,toggleRecord,watched,moveFirst,toggleFavorite,
    openRecent:()=>setRecent(history),previousFor:(item?:Item)=>previous.find(c=>c!==item),remove,clear}
}
