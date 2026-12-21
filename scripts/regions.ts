import {readFileSync,writeFileSync} from 'node:fs'
import {compatible,categories} from '../src/world'
import {channelKey} from '../src/scope'
import {location} from '../src/global'
import {editions,parseEdition} from '../src/regional'
import {supplemental} from '../src/supplements'
import {publicSnapshot} from './public-snapshot'
import type {Channel} from '../src/playlist'

// Pass a directory of downloaded upstream files, or download the country feeds on demand.
const folder=process.argv[2]
const result:Record<string,Channel[]>={}
const tasks=editions.map(e=>({...e}))
async function addBackups(){
  async function dataset(name:string){
    if(folder)return JSON.parse(readFileSync(folder+'/'+name+'.json','utf8'))
    const path=name==='stream'?'streams':name
    const r=await fetch('https://iptv-org.github.io/api/'+path+'.json',{signal:AbortSignal.timeout(40000)})
    if(!r.ok)throw Error(path+' '+r.status)
    return r.json()
  }
  const data=await dataset('channels')
  const tag=new Map(Object.entries(categories).map(([en,zh])=>[en.toLowerCase(),zh]))
  const stations=new Map<string,{country:string;name:string;categories:string[]}>()
  for(const c of data)if(!c.is_nsfw&&!c.closed&&!c.categories.includes('religious'))stations.set(c.id,c)
  const seen=new Set(Object.values(result).flatMap(rows=>rows.flatMap(c=>c.urls)))
  const extras=new Map<string,Channel>()
  for(const s of await dataset('stream')){
    const station=stations.get(s.channel)
    if(!station||s.referrer||s.user_agent||seen.has(s.url)||!s.url.startsWith('https://'))continue
    const country=station.country.toLowerCase()
    const target=result['pack/'+country]
    if(!target)continue
    const id=s.channel+(s.feed?'@'+s.feed:'')
    const group=station.categories.map(k=>tag.get(k)||'其他').join(';')||'其他'
    const [row]=publicSnapshot(compatible([{id,name:station.name+(s.feed&&!/^(?:sd|hd|uhd|fhd|4k|8k)$/i.test(s.feed)?' · '+s.feed:''),
      country,group,provider:'extra',urls:[s.url]}]))
    if(!row)continue
    const key=channelKey(id)
    const old=extras.get(key)
    if(old)old.urls.push(s.url)
    else {extras.set(key,row);target.push(row)}
    seen.add(s.url)
  }
  console.log('Additional channel feeds',extras.size)
}
async function run(){
  while(tasks.length){
    const e=tasks.shift()!
    const rows:Channel[]=[]
    for(const {provider,url} of e.inputs){
      const filename=provider==='free'?'ft-'+url.split('playlist_').pop()!.replace('m3u8','m3u'):
        provider==='ocean'?'ocean.m3u':provider+'-'+e.code+'.m3u'
      const body=folder?readFileSync(folder+'/'+filename,'utf8'):
        await fetch(url,{signal:AbortSignal.timeout(30000)}).then(r=>{if(!r.ok)throw Error(filename+' '+r.status);return r.text()})
      if(!body.trim().startsWith('#EXTM3U'))throw Error(filename+' 格式不符')
      const safe=publicSnapshot(parseEdition(body,e.code,provider,url))
      if(supplemental(provider)&&!safe.length)throw Error(filename+' 没有通过检查的补充线路')
      rows.push(...safe)
    }
    if(!rows.length)throw Error(e.name+' 没有有效频道')
    result[e.id]=rows
  }
}
Promise.all([run(),run(),run()]).then(addBackups).then(()=>{
  const full:Record<string,Channel[]>=JSON.parse(readFileSync('public/channels.json','utf8'))
  const unknown=Object.fromEntries(Object.entries(full).map(([id,rows])=>[id,rows.filter(ch=>location(ch,id)==='unknown')]))
  writeFileSync('public/regions.json',JSON.stringify({...Object.fromEntries(editions.map(e=>[e.id,result[e.id]])),...unknown}))
  console.log('Country packs:',editions.length,Object.values(result).flat().length)
})
