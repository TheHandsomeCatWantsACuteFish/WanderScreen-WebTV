import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../src/line-catalog.json'
import {feedList,matchUpdates,origin} from '../src/provenance'
import {editions} from '../src/regional'
import {indexChannels} from '../src/global'
import {batchDownload,candidates,defaultDelivery,refreshEdition,resourcePath} from '../src/delivery'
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
    body(rotated).replace('#EXTINF:-1','#EXTINF:-1 group-title="宗教频道"'),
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

test('主清单全部超时仍可接收备用线路，主频道顺序不变，全断网时保留上次结果',async()=>{
  const config={...defaultDelivery,mode:'origin' as const}
  const row=catalog.rows.find(r=>r.feed==='huangsuming-cn-tvlist')!
  const address=feedList.find(f=>f.key===row.feed)!.url
  const replacement=new URL('/live/replacement.m3u8',row.url).href
  const download=async(base:string)=>{
    if(base!==address)throw Error('offline')
    return {base,text:'#EXTM3U\n#EXTINF:-1 tvg-id="'+row.tvg+'",'+row.title+'\n'+replacement}
  }
  const received=await refreshEdition(source,pack,config,download,()=>true)
  assert.deepEqual(received.channels,source.channels)
  assert.ok(received.pendingInputs?.includes('primary:org'))
  assert.ok(!received.pendingInputs?.includes('backup:'+row.feed))
  const calls:string[]=[]
  const retried=await refreshEdition(received,pack,config,async base=>{
    calls.push(base)
    if(base!==pack.inputs[0].url)throw Error('offline')
    return {base,text:'#EXTM3U\n#EXTINF:-1 tvg-id="Rotation.cn",测试台\nhttps://example.org/new.m3u8'}
  },()=>true,true)
  assert.ok(!calls.includes(address),'do not re-fetch a successful reserve')
  assert.ok(!retried.pendingInputs?.includes('primary:org'))
  assert.ok(retried.pendingInputs?.includes('primary:raw'))
  assert.equal(retried.lineUpdates[row.url].url,replacement)
  assert.match(received.via,/0\/\d+ 份已更新 · 备用清单 1\//)
  assert.equal(received.lineUpdates[row.url].url,replacement)
  const station=indexChannels([received]).all.find(c=>c.id===row.id)!
  assert.ok(station.urls.indexOf(replacement)>=0&&station.urls.indexOf(replacement)<station.urls.indexOf(row.url))
  assert.equal(origin(station,replacement,false).mode,'可手动更新')
  assert.equal(origin(station,replacement,true).mode,'自动更新')
  await assert.rejects(refreshEdition(received,pack,config,async()=>{throw Error('offline')},()=>true),/保留原频道/)
  assert.equal(received.lineUpdates[row.url].url,replacement)
})

test('只补一份缺少的备用清单，保留全部频道及顺序，清除待重试状态',async()=>{
  const calls:string[]=[]
  const cached={...source,pendingInputs:['backup:'+feed]}
  const result=await refreshEdition(cached,pack,{...defaultDelivery,mode:'origin'},async base=>{
    calls.push(base)
    return {base,text:body(rotated)}
  },()=>true,true)
  assert.deepEqual(calls,[entry.url])
  assert.deepEqual(result.channels,cached.channels)
  assert.equal(result.pendingInputs,undefined)
  assert.equal(result.lineUpdates[url].url,rotated)
})

test('同一轮只下载一次共享清单，按地区分别核对，下一轮重新获取',async()=>{
  const common=feedList.filter(f=>f.name==='IMAN-Py/open-tv-atlas')
  const au=common.find(f=>f.region==='au')!,nz=common.find(f=>f.region==='nz')!
  assert.equal(au.url,nz.url)
  const lines=[au,nz].map(f=>catalog.rows.find(r=>r.feed===f.key&&r.id==='FUELTV.'+f.region)!)
  const text='#EXTM3U\n'+lines.map(r=>'#EXTINF:-1 tvg-id="'+r.tvg+'",'+r.title+'\n'+r.url).join('\n')
  const cdn='https://cdn.jsdelivr.net/gh/'+resourcePath(au.url)
  let calls=0
  const download=async(base:string)=>{calls++;return {base,text}}
  for(const mode of ['origin','cdn'] as const){
    const batch=batchDownload(download)
    const base=mode==='origin'?au.url:cdn
    for(const f of [au,nz]){
      const result=matchUpdates(f.key,(await batch(base,1000)).text)
      assert.deepEqual(Object.keys(result),[lines.find(r=>r.region===f.region)!.url])
    }
    await batchDownload(download)(base,1000)
  }
  assert.equal(calls,4)
})

test('不同清单共用媒体域名时，不能占用同地区另一台的地址',()=>{
  const row=catalog.rows.find(r=>r.feed==='huangsuming-cn-tvlist'&&r.id==='local:方正综合.cn')!
  const other=catalog.rows.find(r=>r.region==='cn'&&r.feed!==row.feed&&r.url.startsWith('https://ali-m-l.cztv.com/'))!
  const local=catalog.rows.find(r=>r.feed===row.feed&&r.url.startsWith('https://ali-m-l.cztv.com/'))!
  const text='#EXTM3U\n#EXTINF:-1 tvg-id="'+local.tvg+'",'+local.title+'\n'+other.url
  assert.deepEqual(matchUpdates(local.feed!,text),{})
})

test('新增清单里的新闻频道和地方台保持完整身份，已停用国家包不会单独生成频道',()=>{
  const feeds=editions.filter(e=>['cn','us','au','nz'].includes(e.code))
    .map(e=>({...e,updated:0,channels:[]}))
  const {all}=indexChannels(feeds)
  for(const name of ['洛阳新闻综合','洛阳科教','MeTV','FUEL TV · 澳大利亚','FUEL TV · 新西兰']){
    const item=all.filter(c=>c.name===name)
    assert.equal(item.length,1,name)
    assert.ok(item[0].urls.length)
    assert.equal(origin(item[0],item[0].urls[0]).mode,'自动更新')
  }
  assert.equal(indexChannels(feeds.map(f=>({...f,disabled:true}))).all.length,0)
})
