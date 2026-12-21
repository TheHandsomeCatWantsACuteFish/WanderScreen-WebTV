import {builtIn} from '../src/global'
import type {Library} from '../src/library'
import type {Field} from './remote'

export type Choice={label:string;detail?:string;selected?:boolean;act:()=>void}
export type Panel={title:string;entries:Choice[];note?:string}
export type SettingsPage='settings'|'interval'|'delivery'|'feeds'|'feed'|'delete'
export const choice=(label:string,act:()=>void,detail='',selected=false):Choice=>({label,act,detail,selected})
const networks={auto:'自动切换',cdn:'避开 GitHub 直连',origin:'原始地址'}
export function settings(page:SettingsPage,lib:Library,feedId:string,autoplay:boolean,
  setAutoplay:(value:boolean)=>void,reverse:boolean,setReverse:(v:boolean)=>void,open:(key:SettingsPage,id?:string)=>void,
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
  if(page==='feeds')return {title:'电视源管理',entries:lib.list.map(s=>
    choice(s.name,()=>open('feed',s.id),s.disabled?'已停用':lib.busy.includes(s.id)?'更新中':s.error?'更新失败':s.channels.length+' 条记录'))}
  if(page==='delete'&&source&&!builtIn(feedId))return {title:'移除订阅',note:source.name,entries:[
    choice('取消',back),choice('确认移除',()=>void lib.remove(feedId).then(()=>open('feeds')).catch(()=>{}))
  ]}
  if(page==='feed'&&source){
    const entries=[choice(source.disabled?'启用电视源':'停用电视源',()=>{
      void lib.replace({...source,disabled:!source.disabled}).then(back).catch(()=>{})
    },source.channels.length+' 条记录')]
    if(source.url&&!source.disabled){
      entries.push(choice('更新此源',()=>void lib.refresh(feedId),lib.busy.includes(feedId)?'更新中':''))
      if(health.feeds.get(feedId)?.length)entries.push(choice('检测线路',()=>{
        if(health.progress)notify('已有检测正在进行')
        else void health.run(feedId)
      },health.progress?.id===feedId?health.progress.done+' / '+health.progress.total:''))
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
    choice('立即更新',()=>{if(!lib.busy.length)void lib.refresh()},lib.busy.length?lib.busy.length+' 个更新中':'全部已启用源'),
    choice('自动更新间隔',()=>open('interval'),interval(lib.interval)),
    choice('更新网络',()=>open('delivery'),networks[lib.delivery.mode]),
    choice('自定义镜像',()=>edit('mirror'),lib.delivery.mirror?'已设置':'默认'),
    choice('自动检测线路',()=>health.setEnabled(!health.enabled),!lib.interval?'随更新暂停':toggle(health.enabled)),
    ...(health.progress?[choice('停止检测',health.cancel,health.progress.done+' / '+health.progress.total)]:[])
  ],note:lib.lite?'仅显示和更新 15 个国家及未标注频道。关闭精简模式可查看全球频道。':'已启用完整频道库。开启精简模式可暂停范围外的更新和检测。'}
}
