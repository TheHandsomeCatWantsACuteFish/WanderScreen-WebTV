import {builtIn,personalSource} from '../src/global'
import type {Library} from '../src/library'
import type {Field} from './remote'
import {filterSources,modes,sourceModes,type SourceMode} from '../src/sourceFilter'

export type Choice={label:string;detail?:string;selected?:boolean;act:()=>void}
export type Panel={title:string;entries:Choice[];note?:string}
export type SettingsPage='settings'|'interval'|'delivery'|'feeds'|'feed'|'delete'
export const choice=(label:string,act:()=>void,detail='',selected=false):Choice=>({label,act,detail,selected})
export function feedBrowser(lib:Library,filtering:boolean,mode:SourceMode,query:string,
  apply:(mode:SourceMode,query:string)=>void,open:(key:'feed'|'feedFilter',id?:string)=>void,edit:(field:Field)=>void):Panel{
  if(filtering)return {title:'筛选电视源',entries:[
    ...modes.map(m=>choice(sourceModes[m],()=>apply(m,query),'',m===mode)),
    choice('搜索名称或域名',()=>edit('sourceSearch'),query.slice(0,15)),
    choice('清除筛选',()=>apply('all',''))
  ],note:'搜索可与分类叠加，仅筛选此列表。'}
  const list=filterSources(lib.list,mode,query)
  return {title:'电视源管理'+(mode==='all'?'':' · '+sourceModes[mode]),
    note:query?'搜索　'+query.slice(0,24):undefined,
    entries:list.length?list.map(s=>choice(s.name,()=>open('feed',s.id),
      s.disabled?'已停用':lib.busy.includes(s.id)?'更新中':s.error?'更新失败':s.pendingInputs?.length?'部分更新':s.channels.length+' 条记录')):
      [choice('没有匹配的电视源，调整筛选',()=>open('feedFilter'))]}
}
const stopUpdates=(lib:Library)=>choice('停止全部更新',lib.stopUpdates,lib.busy.length+' 个源更新中')
export function countryTasks(lib:Library,countries:{value:string;name:string;count:number}[],
  selected:Set<string>,select:(next:Set<string>)=>void,notify:(s:string)=>void):Panel{
  const progress=lib.health.progress
  const update=()=>{
    if(!selected.size)return notify('请先选择国家')
    if(lib.busy.length||progress)return notify('请等待当前任务完成，或先停止检测')
    void lib.refresh(selected)
  }
  return {
    title:'按国家更新与检测',
    entries:[
      lib.busy.length?stopUpdates(lib):choice('更新所选国家',update,'已选 '+selected.size+' 个'),
      progress?choice('停止检测',lib.health.cancel,progress.done+' / '+progress.total):
        choice('检测所选线路',()=>lib.health.runCountries(selected),'七天内不重复'),
      choice('清空选择',()=>select(new Set())),
      ...countries.map(({value,name,count})=>choice(name,()=>{
        const next=new Set(selected)
        if(next.has(value))next.delete(value)
        else next.add(value)
        select(next)
      },count+' 台',selected.has(value)))
    ],
    note:'记住所选国家，按菜单键回到顶部。中国大陆只更新，跳过线路检测。'+
      (lib.lite?'':'无内置分包的国家将另存独立清单。')
  }
}
const networks={auto:'自动切换',cdn:'避开 GitHub 直连',origin:'原始地址'}
export function settings(page:SettingsPage,lib:Library,feedId:string,autoplay:boolean,
  setAutoplay:(value:boolean)=>void,reverse:boolean,setReverse:(v:boolean)=>void,open:(key:SettingsPage|'maintenance',id?:string)=>void,
  back:()=>void,edit:(field:Field)=>void,notify:(s:string)=>void):Panel {
  const health=lib.health
  const interval=(hours:number)=>hours?hours+' 小时':'已关闭'
  const toggle=(on:boolean)=>on?'已开启':'已关闭'
  const source=lib.list.find(s=>s.id===feedId)
  if(page==='delivery')return {
    title:'更新网络',
    entries:(['auto','cdn','origin'] as const).map(mode=>choice(networks[mode],()=>{
      lib.setDelivery({...lib.delivery,mode});back()
    },'',lib.delivery.mode===mode)),
    note:'适用于支持镜像的内置清单。直播地址和个人订阅仍直接访问。'
  }
  if(page==='interval')return {title:'自动更新间隔',entries:[1,3,6,12,24,0].map(h=>choice(interval(h),()=>{
    lib.setIntervalHours(h);back()
  },'',lib.interval===h)),note:'应用在前台时定期更新。回到应用时会补查，更新失败保留上次的频道。'}
  if(page==='delete'&&source&&!builtIn(feedId))return {title:'移除订阅',note:source.name,entries:[
    choice('取消',back),choice('确认移除',()=>void lib.remove(feedId).then(()=>open('feeds')).catch(()=>{}))
  ]}
  if(page==='feed'&&source){
    const entries=[choice(source.disabled?'启用电视源':'停用电视源',()=>{
      void lib.replace({...source,disabled:!source.disabled}).then(back).catch(()=>{})
    },source.channels.length+' 条记录')]
    if(source.url&&!source.disabled){
      entries.push(lib.busy.includes(feedId)?stopUpdates(lib):choice('更新此源',()=>void lib.refresh(feedId)))
      if(source.pendingInputs?.length)entries.push(choice('重试未更新项',()=>{
        if(lib.busy.length||health.progress)return notify('请等待当前任务完成，或先停止检测')
        void lib.refresh(feedId,true,true)
      },source.pendingInputs.length+' 项'))
      if(health.feeds.get(feedId)?.length)entries.push(choice('检测线路',()=>{
        if(health.progress)notify('已有检测正在进行')
        else void health.run(feedId)
      },health.progress?.id===feedId?health.progress.done+' / '+health.progress.total:''))
    }
    if(personalSource(feedId)){
      entries.push(choice('修改电视源名称',()=>edit('feedName')))
      if(source.url)entries.push(choice('更换订阅地址',()=>edit('feedAddress'),'先检查新清单'))
    }
    if(!builtIn(feedId))entries.push(choice('移除订阅',()=>open('delete')))
    return {title:source.name,entries,note:source.error||[source.updated?new Date(source.updated).toLocaleString():'内置清单',source.via].filter(Boolean).join(' · ')}
  }
  return {title:'设置',entries:[
    choice('启动时续播上次频道',()=>setAutoplay(!autoplay),toggle(autoplay)),
    choice('全屏换台方向',()=>setReverse(!reverse),reverse?'上键加台':'下键加台'),
    choice('电视源管理',()=>open('feeds'),lib.list.length+' 个'),
    choice('添加订阅',()=>edit('feed'),'M3U / TXT'),
    choice('精简模式',()=>lib.setLite(!lib.lite),lib.lite?'开启 · 15 国':'关闭 · 全球'),
    choice('按国家更新与检测',()=>open('maintenance'),'可多选'),
    lib.busy.length?stopUpdates(lib):choice('全部更新',()=>void lib.refresh(),'全部已启用源'),
    choice('自动更新间隔',()=>open('interval'),interval(lib.interval)),
    choice('更新网络',()=>open('delivery'),networks[lib.delivery.mode]),
    choice('自定义镜像',()=>edit('mirror'),lib.delivery.mirror?'已设置':'默认'),
    choice('自动检测线路',()=>health.setEnabled(!health.enabled),health.enabled?health.state+' '+health.done+'/'+health.total:'已关闭'),
    ...(health.progress?[choice('停止检测',health.cancel,health.progress.done+' / '+health.progress.total)]:[])
  ],note:'可按国家手动更新或检测。每条线路七天内最多检测一次，跳过中国大陆。'}
}
