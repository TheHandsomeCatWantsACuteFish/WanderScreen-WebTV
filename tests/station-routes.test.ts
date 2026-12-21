import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {indexChannels} from '../src/global'
import {official} from '../src/mainland'
import {webFeed} from '../src/regional'
import {playOrder} from '../src/tuning'
import {stationChoice} from '../src/stationRoutes'

test('主频道保留官网和手选，独立线路不混淆陕西和山西，也不污染订阅',()=>{
  const {all}=indexChannels([official])
  const live=all.filter(c=>c.urls.some(u=>u.includes('cmsrict.com/')))
  assert.equal(live.filter(c=>c.code).length,17)
  assert.equal(live.filter(c=>!c.code).length,27)
  const urls=live.flatMap(c=>c.urls.filter(u=>u.includes('cmsrict.com/')))
  assert.equal(new Set(urls).size,44)
  assert.ok(urls.every(u=>/^https:\/\/shangyan-livod-cdn\.cmsrict\.com\/gitv_live\/(G_[A-Z0-9-]+)\/\1\.m3u8$/.test(u)))
  for(const c of all){
    assert.ok(c.website&&c.urls.includes(c.website))
    assert.equal(c.urls.length,new Set(c.urls).size)
    assert.ok(c.urls.length>=2)
    assert.equal(playOrder(c.urls,undefined,c.urls.length-1)[0].url,c.urls.at(-1))
  }
  for(const name of ['宁夏卫视','青海卫视','陕西卫视','河南卫视','重庆卫视','CCTV-8 电视剧']){
    assert.match(all.find(c=>c.name===name)!.urls[0],/cmsrict\.com/)
  }
  assert.ok(!all.find(c=>c.name==='山西卫视')!.urls.some(u=>u.includes('SHANXI')))
  assert.ok(all.find(c=>c.code==='6')!.pages!.includes('https://www.1905.com/cctv6/live/'))
  assert.ok(!indexChannels([{...official,id:'mine'}]).all.some(c=>c.urls.some(u=>u.includes('cmsrict.com'))))
  assert.ok(official.channels.every(c=>c.urls.length===0))
})

test('CCTV-5+ 和内蒙古旧简称合并，收藏、来源与网页选台都保留',()=>{
  const page='https://www.nmtv.cn/liveTv'
  const child={id:'local:内蒙少儿.cn',name:'内蒙少儿',group:'地方',urls:['https://livestream-bt.nmtv.cn/nmtv/sample.m3u8']}
  const sport={id:'CCTV5Plus.cn@SD',name:'CCTV-5+ (1080p)',group:'体育',urls:['https://example.org/sports.m3u8']}
  const {all,map}=indexChannels([official,{...official,id:'cn-live',channels:[child,sport]},
    {...webFeed,updated:0,channels:[{id:'web:少儿:内蒙古少儿.cn',name:'内蒙古少儿',group:'少儿',urls:[],pages:[page]}]}])
  const item=map.get(JSON.stringify(['cn-live',child.id]))!
  assert.equal(item.name,'内蒙古少儿')
  assert.equal(item.urls[0],stationChoice(page,item.name))
  assert.ok(item.pages?.includes(item.urls[0]))
  assert.notEqual(item.urls[0],stationChoice(page,'内蒙古蒙古语卫视'))
  assert.equal(stationChoice(page,'内蒙古卫视'),page)
  assert.equal(stationChoice('https://example.org/','内蒙古少儿'),'https://example.org/')
  assert.ok(item.urls.includes(child.urls[0]))
  assert.equal(map.get(JSON.stringify(['cn-live',sport.id]))?.code,'5+')
  assert.equal(all.length,official.channels.length+1)
})

const script=readFileSync('public/station.js','utf8')
test('只有正确的子频道可以开始播放，站内菜单只点一次',()=>{
  let clicks=0
  const target={textContent:'少儿频道',closest:()=>null,click:()=>++clicks}
  const state={choice:encodeURIComponent('少儿频道')}
  const context={location:{hostname:'www.nmtv.cn'},window:{__wanderVideo:state},
    document:{querySelectorAll:(s:string)=>s==='video'?[{videoWidth:1280,paused:false}]:[target]}}
  for(let i=0;i<3;i++)assert.equal(runInNewContext(script,context),'loading')
  assert.equal(clicks,1)
  context.location.hostname='example.org'
  assert.equal(runInNewContext(script,context),'unavailable')
})

test('页面自行暂停时仅自动恢复一次，用户暂停始终优先',()=>{
  let resumes=0
  const video={videoWidth:1280,paused:true,play:async()=>{resumes++}}
  const state={element:video,started:true,paused:true,interruption:0}
  const context={window:{__wanderVideo:state},document:{querySelectorAll:()=>[video]}}
  assert.equal(runInNewContext(script,context),'paused')
  assert.equal(resumes,0)
  state.paused=false
  assert.equal(runInNewContext(script,context),'loading')
  assert.equal(runInNewContext(script,context),'loading')
  state.interruption=Date.now()-9000
  assert.equal(runInNewContext(script,context),'error')
  assert.equal(resumes,1)
})

test('央视画面高于站点固定导航栏，其他站点不修改容器层级',()=>{
  for(const hostname of ['tv.cctv.com','other.example.org']){
    const props=new Map<string,string>()
    const container={style:{setProperty:(k:string,v:string)=>props.set(k,v)}}
    const video={videoWidth:1280,currentTime:5,readyState:4,paused:false,parentElement:container,
      style:{setProperty(){}},getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})}
    const context={document:{querySelectorAll:()=>[video],documentElement:{style:{setProperty(){}}}},
      window:{scrollTo(){}},location:{hostname},getComputedStyle:()=>({position:'static'}),innerWidth:1280,innerHeight:720}
    assert.equal(runInNewContext(script,context),'playing')
    assert.equal(props.get('z-index'),hostname==='tv.cctv.com'?'2147483647':undefined)
  }
})
