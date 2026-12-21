import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chinaRegions,cleanLabel,countryOptions,globalFeeds,includeGlobal,indexChannels,labelNation,parseGlobal,indexURL} from '../src/global'
import {parse,type Source} from '../src/playlist'
import {preset,directory} from '../src/catalog'
import {globalNews} from '../src/world'

const publicFeed={id:'public',name:'公共频道',url:directory,channels:preset,updated:0}
const snapshot=JSON.parse(readFileSync('public/channels.json','utf8'))
test('离线快照可直接选台，港澳台只出现在中国下，支持多类别和按地区合计',()=>{
 const feeds=includeGlobal([publicFeed,globalNews],snapshot)
 assert.equal(includeGlobal(feeds,snapshot).length,4)
 const {all}=indexChannels(feeds)
 assert.ok(all.length>8000)
 assert.equal(all[0].name,'兰州文旅')
 assert.ok(all.every(c=>c.urls.every(url=>url.startsWith('https://'))))
 const countries=countryOptions(all)
 assert.equal(countries[0].name,'中国')
 assert.equal(labelNation('cn'),'中国')
 assert.ok(!countries.some(c=>['hk','mo','tw'].includes(c.value)))
 const names=['中国大陆','中国香港','中国澳门','中国台湾']
 let sum=0
 for(const [i,code] of chinaRegions.entries()){
  const rows=all.filter(c=>c.region===code)
  assert.ok(rows.length>0)
  assert.ok(rows.every(c=>c.nation==='cn'&&c.country===names[i]))
  sum+=rows.length
 }
 assert.equal(sum,countries[0].count)
 assert.ok(all.some(c=>c.nation==='uk'&&c.categories.includes('新闻')&&c.name==='BBC News'))
 assert.ok(all.some(c=>c.categories.length>1))
})
test('同一频道在预设和订阅中共用索引，旧收藏和源筛选仍能定位，个人清单保持独立',()=>{
 const source:Source={...publicFeed,id:'directory/countries/cn',channels:[preset[0]]}
 const user={...source,id:'local',url:''}
 const {all,map}=indexChannels([source,user,publicFeed])
 assert.equal(all.length,preset.length+1)
 assert.equal(map.get(JSON.stringify([source.id,preset[0].id])),all[1])
 assert.deepEqual(all[1].sources,['public',source.id])
 assert.equal(all[1].urls.length,1)
 assert.equal(all[0].feedId,'local')
})
test('导入 tvg-country、地区分组和旧地区订阅时统一地区名称',()=>{
 const data='#EXTM3U\n#EXTINF:-1 tvg-country="HK" group-title="News;General",香港新闻\nhttps://example.org/h.m3u8\n#EXTINF:-1 tvg-country="澳門",澳门台\nhttps://example.org/m.m3u8\n#EXTINF:-1 group-title="臺灣",示例台\nhttps://example.org/t.m3u8'
 const {all}=indexChannels([{...publicFeed,id:'local',channels:parse(data)}])
 assert.deepEqual(all.map(c=>c.country),['中国香港','中国澳门','中国台湾'])
 assert.deepEqual(all.map(c=>c.nation),['cn','cn','cn'])
 assert.deepEqual(all[0].categories,['新闻','综合'])
 assert.equal(cleanLabel('中国香港'),'中国香港')
 assert.equal(cleanLabel('香港 台灣 澳門'),'中国香港 中国台湾 中国澳门')
})
test('停用状态保留，拒绝异常全球目录',()=>{
 const old=includeGlobal([{...globalNews,disabled:true},{...publicFeed,disabled:true}],snapshot)
 assert.equal(old.filter(x=>!x.disabled).length,0)
 assert.ok(globalFeeds.every(f=>old.some(s=>s.id===f.id)))
 assert.throws(()=>parseGlobal('<html>error</html>',indexURL),/不完整/)
})
