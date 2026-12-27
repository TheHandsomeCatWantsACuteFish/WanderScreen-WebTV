import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inspectionPlan,inspectRoute,pending,week,allUnavailable} from '../src/weekly'
import {indexChannels} from '../src/global'
import {mainlandType,official} from '../src/mainland'
import type {Results} from '../src/health'

const url='https://example.org/'
const [cn,hk,mo,tw,us]=indexChannels([{id:'personal',name:'目录',url:'',updated:0,
  channels:['cn','hk','mo','tw','us'].map(country=>({
    id:'sample.'+country,country,name:'Channel',group:'新闻',urls:[url+country+'.m3u8',url+'shared.m3u8']
  }))}]).all
test('跳过大陆，保留中国香港、中国澳门、中国台湾和其他地区，跨台共用的大陆地址不重测',()=>{
  const plan=inspectionPlan([cn,hk,mo,tw,us,us])
  assert.deepEqual([...plan.urls],['hk','mo','tw','us'].map(code=>url+code+'.m3u8'))
  assert.deepEqual([cn,hk,mo,tw].map(c=>c.nation),['cn','cn','cn','cn'])
  assert.deepEqual([...inspectionPlan([cn,hk,mo,tw,us],new Set(['us'])).urls],[url+'us.m3u8'])
  assert.deepEqual([...inspectionPlan([cn,hk,mo,tw,us],new Set(['cn'])).urls],['hk','mo','tw'].map(code=>url+code+'.m3u8'))
})
test('逐地址冷却七天，目录重排与新增时优先续检未完成的项',()=>{
  const t=1e12,results:Results=new Map([['B',{at:t+5,ok:false}],['A',{at:t,ok:true}]])
  assert.deepEqual(pending(['B','A','C'],results,t+week-1),['C'])
  assert.deepEqual(pending(['B','A','C'],results,t+week),['C','A'])
  assert.deepEqual(pending(['D','B','A','C'],results,t+week+5),['D','C','A','B'])
})
test('所有备选均明确失败才标红，等待、成功、过期、网页备选及大陆频道不变色',()=>{
  const t=Date.now(),bad={at:t,ok:false,weekly:true}
  const results:Results=new Map(us.urls.map(u=>[u,bad]))
  assert.ok(allUnavailable(us,results,t))
  assert.equal(allUnavailable({...us,region:'cn'},results,t),false)
  assert.equal(allUnavailable({...us,urls:[]},results,t),false)
  assert.equal(allUnavailable(us,results,t+week),false)
  assert.equal(allUnavailable({...us,pages:[url]},results,t),false)
  assert.equal(allUnavailable({...us,website:url},results,t),false)
  assert.equal(allUnavailable({...us,urls:[...us.urls,url]},results,t),false)
  for(const item of [{...bad,ok:true},{...bad,uncertain:true},{...bad,weekly:false}]){
    results.set(us.urls[1],item)
    assert.equal(allUnavailable(us,results,t),false)
  }
})
test('网页和媒体文件仅发 HEAD，超时和未知结果不误报，退出不记完成',async()=>{
  const ctl=new AbortController(),signal=ctl.signal
  const read=async()=>{throw Error('timeout')}
  assert.equal((await inspectRoute(url,true,signal,read,async()=>200))?.uncertain,true)
  assert.equal((await inspectRoute(url,true,signal,read,async()=>405))?.uncertain,true)
  assert.equal((await inspectRoute(url+'test.mp4',false,signal,read,async()=>200))?.ok,true)
  const missing=await inspectRoute(url,true,signal,read,async()=>404)
  assert.equal(missing?.ok,false)
  assert.ok(!missing?.uncertain)
  assert.equal((await inspectRoute(us.urls[0],false,signal,read,async()=>200))?.uncertain,true)
  assert.equal(await inspectRoute(us.urls[0],false,signal,async base=>{ctl.abort();return {base,text:'error'}},async()=>200),undefined)
})
test('大陆分组独立于节目题材，省级卫视和地市台各自归类',()=>{
  const mainland=indexChannels([official]).all
  assert.equal(mainland.filter(c=>c.mainlandType==='中央台').length,18)
  assert.equal(mainland.filter(c=>c.mainlandType==='省级卫视').length,31)
  assert.equal(mainland.find(c=>c.name==='深圳卫视')?.mainlandType,'地方卫视')
  assert.equal(mainland.find(c=>c.name.includes('CCTV-13'))?.categories.includes('新闻'),true)
  for(const name of ['CGTN Documentary','CCTV-5+','央视新闻','中国教育电视台1频道'])assert.equal(mainlandType({name,id:'a'}),'中央台')
  for(const name of ['上海东方卫视','福建东南卫视','广西卫视高清'])assert.equal(mainlandType({name,id:'a'}),'省级卫视')
  for(const name of ['三沙卫视','延边卫视','广州综合'])assert.equal(mainlandType({name,id:'a'}),'地方卫视')
  assert.equal(hk.mainlandType,undefined)
})
