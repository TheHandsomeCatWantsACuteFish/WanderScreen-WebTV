import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {publicSnapshot} from '../scripts/public-snapshot'
import {guovinFeed,guovinStations,guovinVerified} from '../src/guovin'
import {includeChina,refreshChina} from '../src/mainland'
import {indexChannels} from '../src/global'
import {candidates,defaultDelivery,delivered} from '../src/delivery'
import {countryUpdates} from '../src/maintenance'

const snapshot=JSON.parse(readFileSync('public/mainland.json','utf8'))
const bundled=includeChina([],snapshot)
const feed=bundled.find(s=>s.id===guovinFeed.id)!
const empty=includeChina([],{}).find(s=>s.id===guovinFeed.id)!
const playlist=(date='2026-10-12',n=8)=>[
  '#EXTM3U','#EXTINF:-1 group-title="🕘️更新时间",'+date+' 11:25:50','https://l.cztvcloud.com/date.m3u8',
  ...Array.from({length:n},(_,i)=>'#EXTINF:-1 group-title="地方频道",示例'+i+'\nhttps://l.cztvcloud.com/'+i+'.m3u8'),
  '#EXTINF:-1 group-title="地方频道",临时链接','https://l.cztvcloud.com/one.m3u8?token=temp',
  '#EXTINF:-1 group-title="地方频道",未核实','http://l.cztvcloud.com/two.m3u8',
  '#EXTINF:-1 group-title="地方频道",测试图','https://event.pull.hebtv.com/jishi/cp1.m3u8',
  '#EXTINF:-1 group-title="地方频道",错台',guovinStations[0].urls[0],
  '#EXTINF:-1 group-title="宗教频道",排除','https://l.cztvcloud.com/three.m3u8'
].join('\n')

test('Guovin 原订阅升级保留停用状态、收藏和个人清单，重启不叠加线路',()=>{
  const old={...feed,name:'旧清单',url:'https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/result.m3u',
    channels:snapshot[feed.id],disabled:true,updated:99,via:'cdn.jsdelivr.net'}
  const personal={...old,id:'local/user'}
  const migrated=includeChina([old,personal],{})
  const upgraded=migrated.find(x=>x.id===feed.id)!
  assert.deepEqual(upgraded,{...feed,disabled:true,attempted:undefined,failures:0,error:undefined,via:undefined})
  assert.equal(migrated.find(x=>x.id===personal.id),personal)
  assert.equal(indexChannels([upgraded]).all.length,0)
  assert.deepEqual(includeChina(migrated,{}),migrated)
  const {map}=indexChannels(bundled)
  for(const id of ['cn-api','cn-live']){
    const find=(name:string)=>map.get(JSON.stringify([id,'local:'+name+'.cn']))
    const luxian=find('泸县新闻综合')!,ganzi=find('甘孜综合')!
    assert.notEqual(luxian.uid,ganzi.uid)
    assert.ok(luxian.urls.some(u=>u.includes('lxfile.lxxcb.cn')))
    assert.ok(!luxian.urls.some(u=>u.includes('ganzitv.com')))
    assert.ok(ganzi.urls.some(u=>u.includes('ganzitv.com')))
  }
  assert.ok(countryUpdates(bundled,new Set(['cn']),true).ids.has(feed.id))
  assert.ok(!countryUpdates(bundled,new Set(['us']),true).ids.has(feed.id))
})

test('Guovin 抽检地址符合公开快照规则，精确匹配台名、来源与线路',()=>{
  assert.equal(guovinVerified.size,guovinStations.flatMap(c=>c.urls).length)
  assert.deepEqual(publicSnapshot(empty.channels),empty.channels)
  const {all}=indexChannels([feed])
  for(const [url,name] of guovinVerified){
    const rows=all.filter(c=>c.urls.includes(url))
    assert.equal(rows.length,1,name)
    assert.equal(rows[0].name,name)
    assert.equal(rows[0].origins?.[url]?.source,'Guovin/iptv-api')
    assert.equal(rows[0].origins?.[url]?.reviewed,true)
  }
})

test('Guovin 刷新按下载部分验证缩水，保留抽检地址，过滤错台、测试卡和临时地址',()=>{
  const got=refreshChina(empty,playlist())
  assert.equal(got.channels.length,empty.channels.length+8)
  assert.deepEqual(refreshChina(got,playlist()).channels,got.channels)
  assert.throws(()=>refreshChina(got,playlist(undefined,7)),/不完整/)
  assert.throws(()=>refreshChina(feed,playlist()),/减少过半/)
  const urls=new Set(got.channels.flatMap(c=>c.urls))
  for(const u of guovinVerified.keys())assert.ok(urls.has(u))
})

test('Guovin 优先用 Pages，CDN 模式标明历史归档，拒绝清单倒退',async()=>{
  const config={...defaultDelivery,mode:'cdn' as const}
  const urls=candidates(empty,empty.url,config)
  assert.ok(urls.length&&urls.every(url=>url.includes('jsdelivr.net/gh/Guovin/iptv-api@gd/')))
  const download=async(base:string)=>({base,text:playlist(base===empty.url?'2026-10-12':'2026-08-27')})
  const verify=(text:string)=>refreshChina(empty,text)
  const archived=await delivered(empty,empty.url,config,download,verify)
  assert.match(archived.host,/历史归档 2026-08-27/)
  const previous={...archived.data,via:archived.host}
  const latest=await delivered(previous,empty.url,defaultDelivery,download,verify)
  assert.equal(latest.host,'guovin.github.io · 清单 2026-10-12')
  await assert.rejects(delivered({...latest.data,via:latest.host},empty.url,config,download,verify),/较旧/)
  const mirror=candidates(empty,empty.url,{...config,mirror:'https://example.org/tv'})
  assert.equal(mirror[0],'https://example.org/tv/Guovin/iptv-api@pages/result.m3u')
})
