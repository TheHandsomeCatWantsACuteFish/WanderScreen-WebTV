// Run before importing the catalogue. Older embedded browsers lack these built-ins.
import 'core-js/modules/es.object.from-entries'
import 'core-js/modules/es.array.flat-map'
import 'core-js/modules/es.string.replace-all'
import 'core-js/modules/es.string.trim-start'
import 'core-js/modules/es.promise.finally'
import 'abortcontroller-polyfill/dist/polyfill-patch-fetch'
import {origin,hostname} from '../src/provenance'
import {preferredLine} from '../src/routeMemory'
import {useCollections} from '../src/collections'
import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import {Check,ChevronDown,ChevronRight,Globe2,Heart,History,House,Grid3X3,Pause,Play,Radio,Search,Settings,Signal,SlidersHorizontal} from 'lucide-react'
import {useLibrary,useLocal} from '../src/library'
import {useCountrySelection} from '../src/useCountrySelection'
import {allUnavailable} from '../src/weekly'
import {mainlandTypes} from '../src/mainland'
import {chinaRegions,countryOptions,labelNation,labelRegion,type Item} from '../src/global'
import {mobile} from '../src/platform'
import type {Source} from '../src/playlist'
import {mirrorRoot} from '../src/delivery'
import {durationName,durations,sizes,sizing,useViewer} from '../src/viewer'
import {lineLabel} from '../src/tuning'
import {searchChannels,nextChannel} from '../src/browse'
import {clamp,keys,noteInput,step,waitForRemote,windowStart,type Field} from './remote'
import {usePlayer} from './player'
import {settings,choice,countryTasks,feedBrowser,type Panel,type SettingsPage} from './settings'
import type {SourceMode} from '../src/sourceFilter'
import './style.css'

type Page=SettingsPage|'feedFilter'|'fit'|'sleep'|'clearHistory'|'country'|'region'|'tier'|'genre'|'quick'|'lines'|'maintenance'|'organize'|'removeRecent'
type Focus='head'|'filter'|'list'|'actions'
const tabs=['电视直播','我的收藏','最近观看','选号','搜索','设置']
const icons=[House,Heart,History,Grid3X3,Search,Settings]
const keypad=['1','2','3','4','5','6','7','8','9','删除','0','选台']
const rows=6
const fmt=(v:number)=>String(v).padStart(3,'0')
const time=()=>new Date().toTimeString().slice(0,5)
const pos=(i:number,n:number)=>n?(i+n)%n:0
const ChannelRow=memo(function ChannelRow({item:c,focus,active,loved,red}:{
  item:Item;focus:string;active:boolean;loved:boolean;red:boolean
}){
  return <div className={'channel'+focus+(active?' active':'')}>
    <span className="number">{fmt(c.number)}</span>
    <b className={red?'unavailable':undefined}>{c.name}</b>
    {loved&&<Heart className="loved"/>}
    {c.urls.length>1?<em>{c.urls.length} 线</em>:c.pages?.includes(c.urls[0])&&<em>内嵌</em>}
    {active?<Signal/>:<small>{c.country}</small>}
  </div>
})
const Poster=memo(function Poster({art}:{art:number}){
  const [scene,setScene]=useState(art)
  useEffect(()=>{
    if(art===scene)return
    const timer=window.setTimeout(()=>setScene(art),180)
    return ()=>clearTimeout(timer)
  },[art,scene])
  return <div className={'poster scene'+scene}><div className="play"><Play fill="currentColor"/></div></div>
})
function App(){
  const [clock,setClock]=useState(time)
  const [message,setMessage]=useState('')
  const hideMessage=useRef(0)
  function notify(text:string){
    setMessage(text)
    clearTimeout(hideMessage.current)
    hideMessage.current=window.setTimeout(()=>setMessage(''),2300)
  }
  const lib=useLibrary(notify,3000,{manualByDefault:true,waitForIdle:waitForRemote})
  const {all,map}=lib.catalog
  const collections=useCollections(map)
  const {favorites:faves,history,recent,record,saved:favSet}=collections
  const [organizeId,setOrganizeId]=useState('')
  const [autoplay,setAutoplay]=useLocal('tvAutoplay',false)
  const [skipRed,setSkipRed]=useLocal('skipRed',false)
  const [reverse,setReverse]=useLocal('tvReverse',false)
  const [lowEffects,setLowEffects]=useLocal('tvLowEffects',false)
  const saved=(item:Item)=>favSet.has(item.uid)
  function star(item?:Item){
    if(!item)return
    notify((collections.toggleFavorite(item)?'已收藏  ':'已取消收藏  ')+item.name)
  }
  const player=usePlayer(lib.health,map,collections.watched)
  const viewer=useViewer(()=>{stopViewing();notify('定时结束，已停止播放')})
  function stopViewing(){
    viewer.sleep(0);cancelZap()
    clearTimeout(digitTimer.current);setDigits('');setPad(undefined)
    home();player.stop()
  }
  const {current,full,setFull}=player
  const active=current?.item
  const playing=active&&(map.get(active.uid)||active)
  const [area,setArea]=useState<Focus>('list')
  const [tab,setTab]=useState(0)
  const [nav,setNav]=useState(0)
  const [filter,setFilter]=useState(0)
  const [action,setAction]=useState(0)
  const [cursor,setCursor]=useState(0)
  const [country,setCountry]=useState('')
  const [region,setRegion]=useState('')
  const [tier,setTier]=useState('')
  const [genre,setGenre]=useState('')
  const [query,setQuery]=useState('')
  const [drawer,setDrawer]=useState(false)
  const [stack,setStack]=useState<{key:Page;at:number}[]>([])
  const [feedId,setFeedId]=useState('')
  const [sourceMode,setSourceMode]=useState<SourceMode>('all')
  const [sourceQuery,setSourceQuery]=useState('')
  const [digits,setDigits]=useState('')
  const [pad,setPad]=useState<number>()
  const padChoice=all[Number(digits)-1]
  const [hud,setHud]=useState(false)
  const [zapping,setZapping]=useState<Item>()
  const tuneTimer=useRef(0)
  const heldKey=useRef('')
  const confirmZap=useRef(()=>{})
  const move=useRef<{frame:number;index:number;items:Item[]}|undefined>(undefined)
  const digitTimer=useRef(0)
  const hudTimer=useRef(0)
  const initialised=useRef(false)
  const page=stack[stack.length-1]
  const base=useMemo(()=>{
    if(!tab)return all
    return Array.from(new Set((tab===1?faves:recent).map(uid=>map.get(uid)).filter((i):i is Item=>!!i)))
  },[all,map,tab,recent,faves])
  const searched=useMemo(()=>searchChannels(base,query),[base,query])
  const regional=useMemo(()=>country?searched.filter(c=>c.nation===country&&(!region||c.region===region)):searched,[searched,country,region])
  const located=useMemo(()=>tier?regional.filter(c=>c.mainlandType===tier):regional,[regional,tier])
  const choices=useMemo(()=>genre?located.filter(c=>c.categories.includes(genre)):located,[located,genre])
  const index=clamp(cursor,choices.length)
  const focus=choices[index]
  // Keep the same station under the cursor after background updates or recent-list reordering.
  const anchor=useRef<{uid?:string;map:typeof map;history:string[]}>({map,history})
  useLayoutEffect(()=>{
    const prior=anchor.current
    anchor.current={uid:focus?.uid,map,history}
    if((prior.map!==map||tab===2&&prior.history!==history)&&prior.uid){
      const target=map.get(prior.uid)
      const n=target?choices.indexOf(target):-1
      if(n>=0&&n!==index){anchor.current.uid=prior.uid;setCursor(n)}
    }
  },[map,history,focus,choices,tab,index])
  const featured=playing||focus
  const filters:{name:string;key:Page}[]=[{name:country?labelNation(country):'全部国家',key:'country'}]
  if(country==='cn')filters.push({name:region?labelRegion(region):'全部地区',key:'region'})
  filters.push({name:genre||'全部类别',key:'genre'})
  if(country==='cn'&&region==='cn')filters.push({name:tier||'大陆分组',key:'tier'})
  if(tab&&focus)filters.push({name:'整理',key:'organize'})
  const filterAt=clamp(filter,filters.length)
  const narrowed=!!(query||country||genre)
  const onAir=full&&!drawer
  const line=current?.plan[current.at]
  // On slower TVs keep the six rows in place until the cursor crosses a page.
  const start=lowEffects?Math.floor(index/rows)*rows:windowStart(index,choices.length,rows)
  const isLive=current?.status==='playing'
  const paused=current?.status==='paused'
  const failed=current?.status==='failed'
  const waiting=current?.status==='loading'
  const canAdvance=player.canAdvance
  const lineIndex=playing&&line?playing.urls.indexOf(line.url):-1
  const lineText=line&&playing?(lineIndex<0?'原线路 · 清单已更新':'线路 '+(lineIndex+1)+' / '+playing.urls.length):''
  const status=failed?(current.interrupted?'连接中断，等待网络恢复':'暂时无法播放'):paused?'已暂停':waiting?(current.at?'正在切换线路':'正在连接'):'直播中'
  const controlText=failed?'重试':paused?'继续播放':'暂停'
  const prev=collections.previousFor(playing)
  const marked=(zone:Focus,n?:number)=>pad===undefined&&!page&&!onAir&&area===zone&&(
    n===undefined||n===({head:nav,filter:filterAt,actions:action,list:index}[zone]))?' focus':''
  function reveal(){
    setHud(true)
    clearTimeout(hudTimer.current)
    hudTimer.current=window.setTimeout(()=>setHud(false),3600)
  }
  function clear(){
    setCountry('');setRegion('');setTier('');setGenre('');setQuery('');setFilter(0);setCursor(0)
  }
  function home(){
    setFull(false);setDrawer(false);setStack([]);setArea('list')
  }
  function chooseTab(n:number){
    if(n===2)collections.openRecent()
    setTab(n);setNav(n);setArea('list');clear()
  }
  function organize(){
    if(!focus||!tab)return
    setOrganizeId(focus.uid)
    setArea('list')
    open('organize')
  }
  function open(key:Page,id?:string){
    if(id)setFeedId(id)
    if(key==='feeds'&&!stack.some(p=>p.key==='feeds')){
      setSourceMode('all');setSourceQuery('')
    }
    const initial=key==='lines'?Math.max(0,lineIndex):key==='maintenance'?3:undefined
    setStack(old=>{
      if(key==='feeds'&&old.some(p=>p.key==='feeds'))return old.slice(0,old.findIndex(p=>p.key==='feeds')+1)
      return [...old,{key,at:initial??-1}]
    })
  }
  function pop(){setStack(old=>old.slice(0,-1))}
  function applyFilter(mode:SourceMode,text:string){
    if(page?.key!=='feedFilter'&&page?.key!=='feeds')return
    setSourceMode(mode);setSourceQuery(text)
    setStack(old=>[...old.slice(0,old.findIndex(p=>p.key==='feeds')),{key:'feeds',at:0}])
  }
  const editTarget=useRef<Source|undefined>(undefined)
  function edit(field:Field){
    const target=field==='feedName'||field==='feedAddress'?lib.list.find(s=>s.id===feedId):undefined
    editTarget.current=target
    window.LivingRoom?.edit(field,field==='mirror'?lib.delivery.mirror:field==='search'?query:field==='sourceSearch'?sourceQuery:field==='feedName'?target?.name||'':'')
  }
  function entered(field:Field,raw:string){
    const value=raw.trim()
    if(field==='sourceSearch')applyFilter(sourceMode,value)
    else if(field==='search'){
      if(full)setDrawer(true)
      chooseTab(0);setQuery(value);setStack([])
    }else if(field==='mirror'){
      try{
        lib.setDelivery({...lib.delivery,mirror:mirrorRoot(value)})
        notify('镜像设置已保存')
      }catch{notify('请输入有效的 HTTPS 镜像目录')}
    }else if(field==='feedName'||field==='feedAddress'){
      const source=editTarget.current
      editTarget.current=undefined
      if(!source||source.id!==feedId||page?.key!=='feed')return notify('请重新打开电视源')
      if(!value)return notify(field==='feedName'?'请输入电视源名称':'请输入新订阅地址')
      if(field==='feedAddress')notify('正在检查新清单')
      void lib.savePersonal(field==='feedName'?{source,name:value}:{source,address:value})
        .then(()=>notify('已保存更改')).catch(e=>notify(e.message))
    }else if(field==='feed'&&value){
      notify('正在读取订阅')
      void lib.savePersonal({address:value}).then(()=>notify('订阅已添加')).catch(e=>notify(e.message))
    }
  }
  function cancelZap(){
    clearTimeout(tuneTimer.current);heldKey.current='';setZapping(undefined)
  }
  function scheduleZap(held=''){
    clearTimeout(tuneTimer.current)
    heldKey.current=held
    // A native hold may take much longer than 200 ms before its first repeat.
    // Wait for release, with a fallback for remotes that occasionally omit key-up.
    tuneTimer.current=window.setTimeout(()=>flushSync(()=>confirmZap.current()),held?1200:200)
  }
  useEffect(()=>{
    clear();cancelZap()
  },[lib.lite])
  useEffect(()=>{
    // A feed can disappear without changing the current catalogue mode.
    if(!active||map.has(active.uid))return
    player.stop()
    setDrawer(false)
    setStack(pages=>pages.filter(p=>p.key!=='lines'&&p.key!=='quick'))
    notify('当前频道已移出列表，已停止播放')
  },[map,active])
  function watch(item:Item){
    cancelZap()
    if(!item.urls.length){
      if(item.website)mobile?.station(item.website,false)
      return
    }
    if(playing!==item||failed)player.tune(item)
    else if(paused)player.control('play')
    setFull(true);setDrawer(false);setArea('list');setStack([]);reveal()
  }
  function locate(item:Item){
    const n=choices.indexOf(item)
    if(n>=0)setCursor(n)
    else{chooseTab(0);setCursor(item.number-1)}
  }
  function jump(delta:number,held:string){
    if(!choices.length)return notify('当前列表为空')
    const base=zapping||playing
    let n=base?choices.indexOf(base):-1
    if(n<0)n=index-delta
    n=nextChannel(choices,n,delta,skipRed,lib.health.results)
    if(n<0)return notify('请从列表中手动选台')
    const item=choices[n]
    setCursor(n)
    setZapping(item)
    scheduleZap(held)
  }
  function byNumber(value:string){
    clearTimeout(digitTimer.current);setDigits('')
    const item=all[Number(value)-1]
    if(!item)return notify('没有这个频道号')
    locate(item)
    if(item.urls.length)watch(item)
    else{
      if(full)setDrawer(true)
      setArea('list')
      notify('官网频道，按确定打开')
    }
  }
  function last(){
    if(prev){locate(prev);watch(prev)}
    else notify('还没有上一频道')
  }
  const {countries,selected:selectedCountries,select:selectCountries}=useCountrySelection(all,page?.key==='maintenance')
  const panel=useMemo<Panel|undefined>(()=>{
    if(!page)return
    const key=page.key
    if(key==='feeds'||key==='feedFilter')return feedBrowser(lib,key==='feedFilter',sourceMode,sourceQuery,applyFilter,open,edit)
    if(key==='organize'||key==='removeRecent'){
      // Resolve the station selected when the menu opened, even after a refresh.
      const item=map.get(organizeId)
      if(!item)return {title:'频道已移出列表',entries:[choice('返回',()=>setStack([]))]}
      if(key==='removeRecent')return {title:'移除这条观看记录？',entries:[
        choice('取消',pop),choice('确认移除',()=>{
          collections.remove(item);setStack([]);notify('已移除观看记录')
        })
      ],note:item.name+' · 同时移除上次使用的线路，保留收藏和当前播放。'}
      return {title:item.name,entries:[
        tab===1?choice('移到收藏首位',()=>{
          collections.moveFirst(item);setCursor(0);pop();notify('已移到收藏首位')
        }):choice('移除这条观看记录',()=>open('removeRecent')),
        choice('设置',()=>open('settings'))
      ]}
    }
    if(key==='maintenance')return countryTasks(lib,countries,selectedCountries,selectCountries,notify)
    if(key==='fit')return {title:'画面比例',note:'原比例保留完整画面。铺满裁切会裁掉边缘，拉伸会改变画面比例。',entries:sizes.map(f=>
      choice(sizing[f],()=>{viewer.setFit(f);pop()},'',viewer.fit===f))}
    if(key==='sleep')return {title:'定时停止',note:'切换频道后继续计时。到时只停止应用内直播，不关闭电视。',entries:durations.map(m=>
      choice(durationName(m),()=>{viewer.sleep(m);pop();notify(m?'已设置 '+durationName(m)+'后停止':'定时已关闭')},'',viewer.minutes===m))}
    if(key==='clearHistory')return {title:'清空观看记录',entries:[choice('取消',pop),
      choice('确认清空',()=>{collections.clear();pop();notify('已清空观看记录')})]}
    const screenControls=[
      choice('画面比例',()=>open('fit'),sizing[viewer.fit]),
      choice('定时停止',()=>open('sleep'),viewer.minutes?'剩余 '+durationName(viewer.minutes):'关闭')
    ]
    if(key==='country'||key==='region'||key==='genre'||key==='tier'){
      const pick=(value:string)=>{
        if(key==='country'){setCountry(value);setRegion('');setTier('')}
        if(key==='region'){setRegion(value);setTier('')}
        if(key==='tier')setTier(value)
        if(key==='genre')setGenre(value)
        setCursor(0);setArea('list');pop()
      }
      const options=key==='country'?countryOptions(searched):
        key==='tier'?mainlandTypes.map(value=>({name:value,value,count:regional.filter(c=>c.mainlandType===value).length})):
        key==='region'?chinaRegions.map(value=>({name:labelRegion(value),value,count:searched.filter(c=>c.region===value).length})):
        (()=>{
          const counts=new Map<string,number>()
          for(const c of located)for(const g of c.categories)counts.set(g,(counts.get(g)||0)+1)
          return Array.from(counts,([name,count])=>({name,value:name,count})).sort((a,b)=>b.count-a.count)
        })()
      const selected=key==='country'?country:key==='region'?region:key==='tier'?tier:genre
      const title=key==='country'?'国家':key==='region'?'中国地区':key==='tier'?'大陆分组':'类别'
      return {title,entries:[choice(key==='region'?'全部地区':'全部'+title,()=>pick(''),'',!selected),
        ...options.map(o=>choice(o.name,()=>pick(o.value),o.count+' 台',selected===o.value))]}
    }
    if(key==='lines'&&playing){
      const last=record?preferredLine(playing):undefined
      return {title:'选择线路',entries:playing.urls.map((url,i)=>{
      return choice('线路 '+(i+1)+(url===last?' · 上次播放':''),()=>{player.tune(playing,i);setStack([]);reveal()},
        lineLabel(url,!!playing.pages?.includes(url),lib.health.results),line?.url===url)
    }),note:'播放失败时自动尝试其他线路。'}
    }
    if(key==='quick'&&featured){
      const item=featured
      return {title:item.name,entries:[
        ...(active?[choice(controlText,()=>{player.control();pop();reveal()}),
          choice('选择线路',()=>open('lines'),lineText),choice('重新连接',()=>{player.tune(playing||item);pop();reveal()})]:
          [choice(item.urls.length?'播放频道':'打开官网',()=>{pop();watch(item)})]),
        ...screenControls,
        choice('按台号选台',()=>setPad(0)),
        choice(saved(item)?'取消收藏':'收藏频道',()=>star(item)),
        ...(active&&item.website?[choice('打开官方直播页',()=>{pop();mobile?.station(item.website!,false)})]:[]),
        ...(prev?[choice('返回上一频道',last,prev.name)]:[]),
        choice('设置',()=>open('settings')),
        ...(active?[choice('停止播放',stopViewing)]:[])
      ]}
    }
    const result=settings(key as SettingsPage,lib,feedId,record&&autoplay,value=>{if(value&&!record)notify('请先开启记录最近观看');else setAutoplay(value)},reverse,setReverse,open,pop,edit,notify)
    if(key==='settings')result.entries.push(...screenControls,
      choice('记录最近观看',()=>{if(record)setAutoplay(false);collections.toggleRecord()},record?'已开启':'已关闭'),
      choice('清空观看记录',()=>open('clearHistory'),history.length+' 条'),
      choice('换台时跳过标红频道',()=>setSkipRed(!skipRed),skipRed?'已开启':'已关闭'),
      choice('轻量渲染',()=>setLowEffects(!lowEffects),lowEffects?'已开启':'已关闭'),
      ...(window.LivingRoom?.openDirect?[choice('进入兼容模式',()=>window.LivingRoom?.openDirect?.(),'仅内置直连频道')]:[]))
    return result
  },[viewer.fit,viewer.minutes,history,record,page?.key,active,playing,featured,prev,feedId,sourceMode,sourceQuery,favSet,controlText,isLive,line,lib.list,lib.busy,lib.health.progress,countries,selectedCountries,organizeId,tab,map,
     lib.health.enabled,lib.health.state,lib.health.done,lib.health.total,lib.health.results,lib.delivery,lib.interval,lib.lite,autoplay,reverse,skipRed,lowEffects,located,regional,searched,country,region,tier,genre])
  const options=panel?.entries||[]
  const pointer=clamp(page?.at===-1?options.findIndex(o=>o.selected):page?.at||0,options.length)
  const focusedUrl=page?.key==='lines'&&playing?.urls[pointer]
  const details=focusedUrl&&playing?origin(playing,focusedUrl,!!lib.interval):undefined
  const top=windowStart(pointer,options.length,7)
  function handle(key:string,repeat=0,held=false){
    if(!lib.ready){if(key==='back')mobile?.transport('exit');return}
    // Physical media keys must still work when a menu or the number pad covers the video.
    if(key==='stop'){stopViewing();return}
    if(active&&['toggle','play','pause'].includes(key)){
      cancelZap()
      if(pad===undefined){clearTimeout(digitTimer.current);setDigits('')}
      player.control(key);reveal()
      return
    }
    if(pad!==undefined){
      if(key==='back'||key==='menu'){setDigits('');setPad(undefined)}
      else if(key==='up'||key==='down')setPad(pos(pad+(key==='down'?3:-3),12))
      else if(key==='left'||key==='right')setPad(pad-pad%3+pos(pad%3+(key==='right'?1:-1),3))
      else if(key==='ok'||/^\d$/.test(key)){
        const label=key==='ok'?keypad[pad]:key
        if(label==='删除')setDigits(digits.slice(0,-1))
        else if(label==='选台'){
          if(!padChoice)return notify('请输入有效台号')
          setPad(undefined);setStack([]);setArea('list');byNumber(digits)
        }else setDigits((digits+label).slice(-Math.max(3,String(all.length).length)))
      }
      return
    }
    if(page){
      const delta=step(key,repeat,7)
      if(page.key==='maintenance'&&key==='menu')setStack(s=>[...s.slice(0,-1),{key:page.key,at:0}])
      else if(page.key==='feeds'&&key==='right')open('feedFilter')
      else if((page.key==='feeds'||page.key==='feedFilter')&&key==='search')edit('sourceSearch')
      else if(delta)setStack(s=>[...s.slice(0,-1),{key:page.key,at:clamp(pointer+delta,options.length)}])
      else if(key==='back'||key==='left'||key==='menu')pop()
      else if(key==='ok')options[pointer]?.act()
      return
    }
    if(zapping&&key==='ok')return confirmZap.current()
    if(zapping&&!(key==='next'||key==='prev'||onAir&&(key==='up'||key==='down'))){
      cancelZap()
      if(key==='back'){
        if(playing)locate(playing)
        return
      }
    }
    if(/^\d$/.test(key)){
      const value=(digits+key).slice(-Math.max(3,String(all.length).length))
      setDigits(value)
      clearTimeout(digitTimer.current)
      digitTimer.current=window.setTimeout(()=>byNumber(value),1600)
      return
    }
    if(digits){
      if(key==='ok')return byNumber(digits)
      clearTimeout(digitTimer.current);setDigits('')
      if(key==='back')return
    }
    if(key==='back'){
      if(drawer){setDrawer(false);reveal()}
      else if(full)home()
      else if(area!=='list')setArea('list')
      else if(narrowed)clear()
      else if(tab)chooseTab(0)
      else mobile?.transport('exit')
      return
    }
    if(key==='menu'){
      if(!onAir&&area==='list'&&tab&&focus)return organize()
      return open(onAir?'quick':'settings')
    }
    if(key==='search')return edit('search')
    if(key==='hold'){
      if(onAir||area==='actions')star(featured)
      else if(area==='list')star(focus)
      return
    }
    if(key==='last')return last()
    if(['toggle','play','pause'].includes(key)){
      if(focus&&key!=='pause')watch(focus)
      return
    }
    if(key==='next'||key==='prev')return jump(key==='next'?1:-1,held?key:'')
    if(onAir){
      if(key==='up'||key==='down')jump((key==='up'?-1:1)*(reverse?-1:1),held?key:'')
      else if(key==='right'&&canAdvance){player.nextLine();reveal()}
      else if(key==='ok'&&failed&&playing)watch(playing)
      else if(key==='right')open('quick')
      else if(key==='ok'||key==='left'||key==='pageDown'||key==='pageUp'){
        setDrawer(true);setArea('list')
        if(playing&&choices.includes(playing))setCursor(choices.indexOf(playing))
      }
      return
    }
    const horizontal=key==='left'?-1:key==='right'?1:0
    if(key==='pageUp'||key==='pageDown'){
      setArea('list');setCursor(clamp(index+step(key,repeat,rows),choices.length))
      return
    }
    if(area==='head'){
      if(horizontal)setNav(clamp(nav+horizontal,tabs.length))
      else if(key==='down')setArea('filter')
      else if(key==='ok'){
        if(nav===5)open('settings')
        else if(nav===4)edit('search')
        else if(nav===3)setPad(0)
        else chooseTab(nav)
      }
    }else if(area==='filter'){
      if(horizontal)setFilter(clamp(filterAt+horizontal,filters.length))
      else if(key==='down')setArea('list')
      else if(key==='up'){setArea('head');setNav(tab)}
      else if(key==='ok'){
        const selected=filters[filterAt].key
        if(selected==='organize')organize()
        else open(selected)
      }
    }else if(area==='actions'){
      if(key==='up'){setArea('head');setNav(tab)}
      else if(key==='down'||(key==='right'&&action===2))setArea('list')
      else if(horizontal)setAction(clamp(action+horizontal,3))
      else if(key==='ok'&&featured){
        if(action===0){if(playing)locate(playing);watch(playing||featured)}
        if(action===1)star(featured)
        if(action===2)open('quick')
      }
    }else{
      const delta=step(key,repeat,rows)
      if(key==='right'||(key==='up'&&index===0&&!repeat))setArea('filter')
      else if(key==='left'){
        if(drawer){setDrawer(false);reveal()}
        else if(featured){setAction(0);setArea('actions')}
        else setArea('head')
      }else if(delta)setCursor(clamp(index+delta,choices.length))
      else if(key==='ok'){
        if(focus)watch(focus)
        else if(narrowed&&tab)clear()
        else if(narrowed||tab)chooseTab(0)
        else open('feeds')
      }
    }
  }
  function flushMove(){
    const pending=move.current
    if(!pending)return
    cancelAnimationFrame(pending.frame)
    move.current=undefined
    flushSync(()=>setCursor(pending.index))
  }
  useLayoutEffect(()=>{
    // A feed refresh can reorder the list between two input events.
    const pending=move.current
    if(pending&&pending.items!==choices){
      const item=map.get(pending.items[pending.index]?.uid)
      const at=item?choices.indexOf(item):-1
      if(at<0){cancelAnimationFrame(pending.frame);move.current=undefined}
      else{pending.items=choices;pending.index=at}
    }
    confirmZap.current=()=>{
      const item=zapping&&map.get(zapping.uid)
      if(!item?.urls.length||document.hidden||playing===item&&!failed&&onAir)return cancelZap()
      locate(item);watch(item)
    }
    window.remoteRelease=(key,cancelled)=>{
      if(key==='ok'||key==='all')document.documentElement.classList.remove('ok-down')
      if(key==='all'){
        if(move.current)cancelAnimationFrame(move.current.frame)
        move.current=undefined
        cancelZap()
      }else if(heldKey.current===key){
        if(cancelled)cancelZap()
        else scheduleZap()
      }
    }
    window.remoteKey=(key,repeat=0,held=false)=>{
      noteInput()
      // Accumulate list positions, not raw events. Commit once per frame and
      // always drain before a command that acts on the current selection.
      if(lib.ready&&!onAir&&!page&&!digits&&!zapping&&pad===undefined&&area==='list'&&choices.length&&
        (key==='up'||key==='down'||key==='pageUp'||key==='pageDown')){
        const at=move.current?.index??index
        if(key!=='up'||at>0||repeat){
          const next=clamp(at+step(key,repeat,rows),choices.length)
          if(move.current)move.current.index=next
          else if(next!==index)move.current={frame:requestAnimationFrame(flushMove),index:next,items:choices}
          return
        }
      }
      if(move.current){
        flushMove()
        return window.remoteKey?.(key,repeat,held)
      }
      if(key==='press'){
        document.documentElement.classList.add('ok-down')
        if(zapping)scheduleZap('ok')
        return
      }
      flushSync(()=>handle(key,repeat,held))
    }
    window.remoteText=entered
    window.mobileBack=()=>{window.remoteKey?.('back');return true}
    return ()=>{delete window.remoteKey;delete window.remoteRelease;delete window.remoteText;delete window.mobileBack}
  })
  useEffect(()=>{
    if(!lib.ready||initialised.current)return
    initialised.current=true
    window.LivingRoom?.ready?.()
    const item=record?history.map(id=>map.get(id)).find(c=>c?.urls.length):undefined
    if(item){locate(item);if(autoplay&&item.urls.length)watch(item)}
  },[lib.ready])
  useEffect(()=>{
    const tick=window.setInterval(()=>setClock(time()),15000)
    let downAt=0
    function keydown(event:KeyboardEvent){
      const key=keys[event.key]||(/^\d$/.test(event.key)?event.key:'')
      if(key){
        event.preventDefault()
        if(!event.repeat)downAt=event.timeStamp
        if(!event.repeat||['left','right','up','down'].includes(key))
          window.remoteKey?.(key,event.repeat?Math.max(1,Math.floor((event.timeStamp-downAt)/100)):0,key==='up'||key==='down')
      }
    }
    function keyup(event:KeyboardEvent){
      const key=keys[event.key]
      if(key==='up'||key==='down')window.remoteRelease?.(key,false)
    }
    function suspend(){
      clearTimeout(digitTimer.current);setDigits('');setPad(undefined)
      if(move.current)cancelAnimationFrame(move.current.frame)
      move.current=undefined
      document.documentElement.classList.remove('ok-down')
      cancelZap()
    }
    function visibility(){if(document.hidden)suspend()}
    window.addEventListener('keydown',keydown)
    window.addEventListener('keyup',keyup)
    window.addEventListener('pause',suspend)
    document.addEventListener('visibilitychange',visibility)
    return ()=>{
      window.removeEventListener('keydown',keydown)
      window.removeEventListener('keyup',keyup)
      window.removeEventListener('pause',suspend)
      document.removeEventListener('visibilitychange',visibility)
      clearInterval(tick);suspend()
      clearTimeout(hudTimer.current);clearTimeout(hideMessage.current)
    }
  },[])
  const vertical=onAir?'换台':area==='list'?'选台':'移动'
  const hint=area==='filter'?(filters[filterAt].key==='organize'?'整理所选频道':'选择筛选项'):area==='head'?'切换栏目':area==='actions'?'执行操作':'全屏播放'
  const headFocus=marked('head')?nav:-1
  const header=useMemo(()=>{
    return <header>
      {!drawer&&<div className="brand"><img src="./logo.png"/>此时天涯</div>}
      {tabs.map((name,i)=>{
        const Icon=icons[i]
        return <span key={i} className={'nav n'+i+(tab===i?' selected':'')+(headFocus===i?' focus':'')}>
          <Icon/>{(!drawer||i<3)&&name}
        </span>
      })}
      {!drawer&&<time>{clock}</time>}
    </header>
  },[drawer,headFocus,tab,clock])
  function list(){
    return <div className="catalog">
      <div className="catalog-name">
        <strong>{query?'搜索 · '+query:tab?tabs[tab]:narrowed?'筛选结果':'全部频道'}</strong>
        <small>{choices.length?index+1:0} / {choices.length}</small>
      </div>
      <div className={filters.length>=4?'filters mainland':'filters'}>{filters.map(({name,key},i)=>
        <span key={key} className={'filter'+(key==='organize'?' organize':'')+marked('filter',i)}>
          <b>{name}</b>{key!=='organize'&&filters.length<5&&<ChevronDown/>}
        </span>
      )}</div>
      <div className="channels">
        {!choices.length&&<div className={'empty'+marked('list')}>
          {narrowed?'没有匹配的频道':tab===1?'暂无收藏，长按确定即可收藏':tab===2?'还没有观看记录':'暂时没有频道'}
          <small>确定 · {narrowed&&tab?'清除筛选':narrowed||tab?'返回全部频道':'管理电视源'}</small>
        </div>}
        {choices.slice(start,start+rows).map((c,i)=>
          <ChannelRow key={c.uid} item={c} focus={marked('list',start+i)}
            active={c===playing} red={allUnavailable(c,lib.health.results)} loved={saved(c)}/>)}
      </div>
    </div>
  }
  function hints(){
    return <footer><span><kbd>↑ ↓</kbd>{vertical}</span><span><kbd>确定</kbd>{onAir?(failed?'重试播放':'频道列表'):focus&&!focus.urls.length&&area==='list'?'打开官网':hint}</span>
      {(area==='list'||onAir||area==='actions')&&<span><kbd>长按确定</kbd>收藏</span>}
      {!onAir&&area==='list'&&(tab&&focus?<span><kbd>菜单</kbd>{tab===1?'整理收藏':'管理记录'}</span>:<span><kbd>←</kbd>播放操作</span>)}
      <span><kbd>{onAir||area==='list'?'→':'← →'}</kbd>{onAir?(canAdvance?'换一条':'播放菜单'):area==='list'?'筛选':'移动'}</span>
      <span><kbd>返回</kbd>{drawer?'收起列表':full?'回到首页':area!=='list'?'回到列表':narrowed?'清除筛选':tab?'全部频道':'退出'}</span>
    </footer>
  }
  return <main className={[full?'fullscreen':'',lowEffects?'low-effects':'',!current?'idle':'',onAir&&!page&&pad===undefined?'watching':''].join(' ')}>
    <div ref={player.frame} className="frame">
      {!current&&<Poster art={lowEffects?0:focus?.art||0}/>}
      {current&&!isLive&&<div className={'state '+(failed?'failed':'')}>
        {paused?<Pause fill="currentColor"/>:waiting?<i/>:<Radio/>}
        <span>{status}</span>
        {full&&<small>{failed?(current.issue||'播放失败')+' · 确定重试，右键选线路':paused?'按右键打开播放菜单':lineText+(canAdvance?' · 按右键换一条':'')}</small>}
      </div>}
    </div>
    {!lib.ready?<div className="splash"><img src="./logo.png"/><div>此时天涯<small>按菜单键进入兼容模式</small></div></div>:
     !full?<div className="home">
      {header}
      <section>
        <div className="detail"><div className="video-gap"/>
          {featured&&<>
            <div className="title"><strong className={allUnavailable(featured,lib.health.results)?'unavailable':undefined}>{featured.name}</strong>{isLive&&<em>直播</em>}</div>
            <div className="byline">{[fmt(featured.number),featured.country,featured.group,current?lineText:featured.urls.length?featured.urls.length+' 条线路':'官方网页',current?.quality?current.quality+'p':''].filter(Boolean).join('   ·   ')}</div>
            <div className="actions">
              <span className={marked('actions',0)}>{!featured.urls.length?<Globe2/>:<Play fill="currentColor"/>}
                {!featured.urls.length?'官网直播':active?(failed?'重试播放':'全屏观看'):'立即观看'}</span>
              <span className={marked('actions',1)}><Heart fill={saved(featured)?'currentColor':'none'}/>{saved(featured)?'已收藏':'收藏'}</span>
              <span className={marked('actions',2)}><SlidersHorizontal/>更多</span>
            </div>
          </>}
        </div>
        {list()}
      </section>
      {hints()}
    </div>:
     drawer?<div className="drawer">{header}{list()}<div className="drawer-hint">确定 {area==='list'?'换台':'选择'}　　{area==='list'?'→ 筛选':'← → 移动'}　　返回 收起</div></div>:
     (zapping||hud)&&active&&!page?<div className="hud">
       <div className="title"><span>{fmt((zapping||active).number)}</span><strong>{(zapping||active).name}</strong>
         {saved(zapping||active)&&<Heart fill="currentColor"/>}<time>{clock}</time></div>
       <div className="byline">{viewer.minutes>0?'剩余 '+viewer.minutes+' 分钟   ·   ':''}{zapping?'松手换台　确定立即播放　返回取消':status+'   ·   '+lineText+(current?.quality?'   ·   '+current.quality+'p':'')}</div>
       {hints()}
     </div>:null}
    {pad!==undefined&&<div className="shade"><aside className="dial">
      <div className="catalog-name"><strong>按台号选台</strong><small>1 – {all.length}</small></div>
      <div className="display"><span>{digits||'—'}</span><b>{digits?padChoice?.name||'无此台号':'请输入台号'}</b></div>
      <div className="keypad">{keypad.map((label,n)=>
        <div key={label} className={n===pad?'focus':''}>{label}</div>
      )}</div>
      <div className="drawer-hint">方向键 移动　　确定 输入　　返回 取消</div>
    </aside></div>}
    {panel&&pad===undefined&&<div className="shade"><aside>
      <div className="catalog-name"><strong>{panel.title}</strong><small>{pointer+1} / {options.length}</small></div>
      <div className="options">{options.slice(top,top+7).map((o,i)=>
        <div key={top+i} className={'option'+(pointer===top+i?' focus':'')}>
          <b>{o.label}</b><small>{o.detail}</small>{o.selected?<Check/>:<ChevronRight/>}
        </div>)}</div>
      {panel.note&&<div className="note">{details&&focusedUrl?<>{details.source} · {details.mode}<br/>{hostname(focusedUrl)}</>:panel.note}</div>}
      <div className="drawer-hint">{page?.key==='maintenance'?'已选 '+selectedCountries.size+' 个　　菜单 回顶部　　返回 上一级':
        page?.key==='feeds'?'↑ ↓ 选择　　→ 筛选　　确定 详情　　返回 上一级':'↑ ↓ 选择　　确定 确认　　返回 上一级'}</div>
    </aside></div>}
    {digits&&pad===undefined&&<div className="digits">{digits}</div>}
    {zapping&&!onAir?<div className="toast">{fmt(zapping.number)}　{zapping.name}　松手换台</div>:
      message&&<div className="toast">{message}</div>}
  </main>
}

createRoot(document.getElementById('root')!,{
  // A fatal render error can also occur after the native startup timer has stopped.
  onUncaughtError(error){
    console.error(error)
    window.LivingRoom?.openDirect?.()
  }
}).render(<App/>)
