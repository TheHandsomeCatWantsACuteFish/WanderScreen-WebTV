import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playOrder,rememberLine,searchMatch,routeOrder,searchTerms,matches,normalizeText,rowRange} from '../src/tuning'

test('多线路按近期检测排序，手选优先且所有线路均保留',()=>{
  const urls=['error','old','good','unprobed','otherGood']
  const now=200000000
  const results=new Map([
    ['old',{at:now-86400000,ok:false}],['error',{at:now,ok:false}],
    ['good',{at:now,ok:true}],['otherGood',{at:now-999,ok:true}]
  ])
  assert.deepEqual(routeOrder(urls,results,-1,now).map(x=>x.index),[2,4,1,3,0])
  assert.deepEqual(routeOrder(urls,results,0,now).map(x=>x.index),[0,2,4,1,3])
  assert.deepEqual(routeOrder(urls,results,-1,now+86400000).map(x=>x.url),urls)
  assert.deepEqual(routeOrder(urls,undefined).map(x=>x.url),urls)
})
test('搜索兼容全角字母、不同顺序、分隔符和地区',()=>{
  const text=normalizeText('BBC News 14 英国 国际新闻')
  assert.equal(matches(text,searchTerms('英国  ｂＢＣ')),true)
  assert.equal(matches(text,searchTerms('  News-BBC ')),true)
  assert.equal(matches(text,searchTerms('美国 BBC')),false)
  assert.equal(matches(text,searchTerms('')),true)
})
test('小清单完整渲染，万条清单只渲染视口和预读区域',()=>{
  assert.deepEqual(rowRange(29,0,520,58),{start:0,end:29})
  assert.equal(rowRange(12000,0,520,58).start,0)
  for(const offset of [0,58,299999,12000*58-520,12000*58]){
    const {start,end}=rowRange(12000,offset,520,58)
    assert.ok(end-start<=26&&start>=0&&end<=12000)
  }
  assert.equal(rowRange(12000,12000*58-520,520,58).end,12000)
  assert.equal(rowRange(120,12000*58-520,520,58).end,120)
})

test('优先最近成功的线路，手选及最新失败检测仍然有效',()=>{
  const urls=['a','b']
  rememberLine('b')
  assert.deepEqual(playOrder(urls).map(x=>x.index),[1,0])
  assert.deepEqual(playOrder(urls,undefined,0).map(x=>x.index),[0,1])
  assert.deepEqual(playOrder(urls,new Map([['b',{ok:false,at:Date.now()}]])).map(x=>x.index),[0,1])
})
test('精确台号可以与名称组合搜索，不误匹配其他编号',()=>{
  const terms=searchTerms('＃００４ 浙江')
  assert.equal(searchMatch('浙江国际',4,terms),true)
  assert.equal(searchMatch('浙江国际 004',4004,terms),false)
  assert.equal(searchMatch('广州综合',4,terms),false)
})
test('等状态直连优先切换服务器，不移动官网、手选或失败线路',()=>{
  const urls=['https://a.example/1.m3u8','https://a.example/2.m3u8',
    'https://b.example/play.m3u8?region=gb','https://c.example/stream.m3u8','https://example.org/player']
  assert.deepEqual(playOrder(urls).map(r=>r.index),[0,2,3,1,4])
  assert.deepEqual(playOrder(urls,undefined,1).map(r=>r.index),[1,2,3,0,4])
  const failed=new Map([[urls[2],{ok:false,at:Date.now()}]])
  assert.deepEqual(playOrder(urls,failed).map(r=>r.index),[0,3,1,4,2])
  assert.equal(playOrder(['https://tv.cctv.com/live/cctv1/',...urls])[0].index,0)
})
