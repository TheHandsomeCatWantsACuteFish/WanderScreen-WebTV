import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../src/line-catalog.json'
import {feedList,matchUpdates,origin} from '../src/provenance'
import {editions} from '../src/regional'
import {indexChannels} from '../src/global'
import {candidates,defaultDelivery,refreshEdition} from '../src/delivery'
import {inspectionPlan} from '../src/weekly'
import {type Source} from '../src/playlist'

const sample=catalog.rows.find(r=>r.extra&&r.title?.includes('四平新闻综合'))!
const {id,region,title,tvg,url,feed}=sample
const pack=editions.find(e=>e.code===region)!
const channel={id,name:'四平新闻综合',group:'新闻',country:region,urls:['https://example.org/main.m3u8']}
const source:Source={...pack,updated:0,channels:[channel]}
const rotated=new URL('/live/updated.m3u8',url).href
const body=(u:string)=>'#EXTM3U\n#EXTINF:-1 tvg-id="'+tvg+'",'+title+'\n'+u+'\n'
const entry=feedList.find(r=>r.key===feed)!

test('备用地址的审核记录可追溯到台号及发布方，只对固定公开目录开放镜像',()=>{
  const keys=new Set<string>()
  for(const row of catalog.rows){
    const key=JSON.stringify([row.id,row.region,row.url])
    assert.ok(!keys.has(key))
    keys.add(key)
    assert.ok(row.source.trim()&&row.id&&row.region)
    if(row.extra)assert.match(row.url,/^https:\/\/[a-z0-9.-]+\/[^?#|\s]+\.m3u8$/i)
    if(row.feed)assert.ok(row.title&&feedList.some(f=>f.key===row.feed&&f.region===row.region&&f.name===row.source))
  }
  for(const f of feedList){
    const cdn=candidates({...source,id:'pack/'+f.region},f.url,{...defaultDelivery,mode:'cdn'})
    assert.ok(cdn.length>=2&&cdn.every(u=>new URL(u).hostname.endsWith('.jsdelivr.net')))
    assert.deepEqual(candidates({...source,id:'mine'},f.url,defaultDelivery),[f.url])
  }
})

test('只接受同标识、同名、同域的唯一替代项，拒绝重复台名、请求头、跨域及签名参数',()=>{
  assert.deepEqual(matchUpdates(feed!,body(rotated),23),{[url]:{url:rotated,at:23}})
  for(const unsafe of [
    body(rotated).replace(title!,'另一台'),body(rotated).replace('tvg-id=""','tvg-id="other"'),
    body(rotated.replace('https:','http:')),body('https://example.org/other.m3u8'),
    body(rotated+'?token=private'),body('#EXTVLCOPT:http-referrer=https://example.org\n'+rotated),
    body(rotated)+body(rotated.replace('updated','second')),body(rotated)+body(rotated).replace(title!,'另一台')
  ])assert.deepEqual(matchUpdates(feed!,unsafe),{})
})

test('地区自动更新带入备用地址，保留旧地址，下一轮失败仍能用，个人订阅不参与合并',async()=>{
  const config={...defaultDelivery,mode:'origin' as const}
  const original=pack.inputs[0].url
  let offline=false
  const download=async(base:string)=>{
    if(base===original)return {text:'#EXTM3U\n#EXTINF:-1 tvg-id="'+id+'",四平新闻综合\n'+channel.urls[0],base}
    if(!offline&&base===entry.url)return {text:body(rotated),base}
    throw Error('offline')
  }
  const next=await refreshEdition(source,pack,config,download,()=>true)
  assert.equal(next.lineUpdates[url].url,rotated)
  offline=true
  const offlineNext=await refreshEdition(next,pack,config,download,()=>true)
  assert.deepEqual(offlineNext.lineUpdates,next.lineUpdates)
  const {all}=indexChannels([offlineNext])
  const station=all[0]
  assert.ok(station.urls.includes(rotated)&&station.urls.indexOf(rotated)<station.urls.indexOf(url))
  assert.equal(origin(station,rotated).source,sample.source)
  assert.equal(origin(station,rotated).mode,'自动更新')
  assert.equal(origin(station,url).mode,'原始备用')
  assert.equal(inspectionPlan(all).urls.size,0)
  assert.deepEqual(indexChannels([{...source,id:'mine'}]).all[0].urls,channel.urls)
  assert.deepEqual(channel.urls,['https://example.org/main.m3u8'])
  await assert.rejects(refreshEdition(source,pack,config,download,()=>false),/模式已切换/)
})

test('仓库维护的地区清单与内置记录逐条匹配，每个频道都保留来源',()=>{
  for(const region of ['us','ca','nz']){
    const key='ws-'+region
    const entry=feedList.find(f=>f.key===key)!
    const file='public/verified/'+region+'.m3u'
    assert.equal(entry.region,region)
    assert.equal(entry.url,'https://raw.githubusercontent.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/main/'+file)
    const text=readFileSync(file,'utf8')
    const reviewed=catalog.rows.filter(r=>r.feed===key)
    assert.ok(reviewed.length>0)
    assert.equal(text.split('# Source: https://').length-1,reviewed.length)
    assert.equal(text.split('#EXTINF:').length-1,reviewed.length)
    assert.deepEqual(matchUpdates(key,text,89),Object.fromEntries(reviewed.map(r=>[r.url,{url:r.url,at:89}])))
  }
})

test('同一服务商下的社区频道不互换已登记的地址，允许同台地址更新',()=>{
  const key='ws-us'
  const group=catalog.rows.filter(r=>r.feed===key&&r.url.startsWith('https://reflect-creatv.cablecast.tv/'))
  assert.ok(group.length>=2)
  const [a,b]=group
  function row(r:typeof a,u:string){
    return '#EXTINF:-1 tvg-id="'+r.tvg+'",'+r.title+'\n'+u+'\n'
  }
  assert.deepEqual(matchUpdates(key,row(a,b.url)),{})
  assert.deepEqual(matchUpdates(key,row(a,b.url)+row(b,a.url)),{})
  const updated=new URL('/live/updated.m3u8',a.url).href
  assert.deepEqual(matchUpdates(key,row(a,updated),89),{[a.url]:{url:updated,at:89}})
})
