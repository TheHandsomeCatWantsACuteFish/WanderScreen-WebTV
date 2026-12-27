import {chinaRegions} from './global'
import {isChinaFeed} from './mainland'
import type {Source} from './playlist'
import {isPack,webFeed} from './regional'
import {nations} from './scope'
import {options,regionPrefix} from './world'

export type Maintenance={
  manualByDefault?:boolean
  waitForIdle?:()=>Promise<void>
}

// Never infer a feed's scope from one of its channels. World feeds and
// personal subscriptions can contain unrelated countries.
export function countryUpdates(list:Source[],selected:ReadonlySet<string>,lite:boolean){
  const ids=new Set<string>()
  const extra:Source[]=[]
  for(const s of list){
    if(!s.url||s.disabled)continue
    if(s.id==='public'||s.id===webFeed.id||isChinaFeed(s.id)){
      if(selected.has('cn'))ids.add(s.id)
      continue
    }
    const code=isPack(s.id)?s.id.slice(5):s.id.startsWith(regionPrefix+'countries/')?s.id.split('/')[2]:''
    const country=chinaRegions.includes(code)?'cn':code
    if(country&&selected.has(country)&&(!lite||nations.includes(country)))ids.add(s.id)
  }
  // Full mode can show countries with no built-in pack. Fetch only their
  // dedicated directory and add it to the library after successful validation.
  if(!lite)for(const entry of options('countries')){
    if(!selected.has(entry.code)||nations.includes(entry.code)||chinaRegions.includes(entry.code))continue
    if(list.some(s=>s.id===entry.id||s.url===entry.url))continue
    ids.add(entry.id)
    extra.push({id:entry.id,url:entry.url,name:entry.name+' · IPTV-org',channels:[],updated:0})
  }
  return {ids,extra}
}
