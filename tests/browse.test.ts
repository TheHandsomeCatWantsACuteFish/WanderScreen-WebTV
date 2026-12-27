import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Item} from '../src/global'
import {searchChannels,nextChannel} from '../src/browse'
import {preference,storePreference} from '../src/preferences'
import {week} from '../src/weekly'
import {preferredLine,saveLine,clearLines,forgetLine} from '../src/routeMemory'
import {normalizeText,playOrder,rememberFailure,rememberLine} from '../src/tuning'

function channel(name:string,number:number,region='us'){
  return {name,number,region,uid:'uid-'+number,urls:['https://example.org/'+number+'.m3u8'],
    indexText:normalizeText(name+' '+number+' 新闻')} as Item
}
test('央视别名区分套数及体育赛事，支持键入连续英文台名、台号和组合条件',()=>{
  const rows=['CCTV-12 社会','CCTV-1 综合','CCTV-5+ 体育赛事','CCTV-5 体育','ABC News Live 1','ABC News Live','CCTV-17 农业'].map((name,i)=>channel(name,i+1))
  for(const query of ['央视一套','中央1台','CCTV1','ＣＣＴＶ－１','央一','央视1 综合']){
    assert.deepEqual(searchChannels(rows,query),[rows[1]])
  }
  assert.deepEqual(searchChannels(rows,'央视十七套'),[rows[6]])
  assert.deepEqual(searchChannels(rows,'中央五台'),[rows[3]])
  assert.deepEqual(searchChannels(rows,'cctv 5 plus'),[rows[2]])
  assert.deepEqual(searchChannels(rows,'abcnewslive'),[rows[5],rows[4]])
  assert.equal(searchChannels(rows,'ABC News Live')[0],rows[5])
  assert.equal(searchChannels(rows,'1')[0],rows[0])
  assert.deepEqual(searchChannels(rows,'＃００２ 新闻'),[rows[1]])
  assert.deepEqual(searchChannels([...rows,channel('赛事 #002',90)],'#002'),[rows[1]])
  assert.deepEqual(searchChannels(rows,'#002 体育'),[])
  assert.equal(searchChannels(rows,''),rows)
})
test('顺序换台始终在结果内循环，跳过开关不影响手动选择、国内频道或未测线路',()=>{
  const rows=[channel('a',1),channel('b',2),channel('c',3,'cn'),channel('d',4)]
  const results=new Map(rows.slice(1).map(c=>[c.urls[0],{weekly:true,at:Date.now(),ok:false}]))
  rows[3].urls.push('https://example.org/backup.m3u8')
  assert.equal(nextChannel(rows,0,1,false,results),1)
  assert.equal(nextChannel(rows,0,1,true,results),2)
  assert.equal(nextChannel(rows,0,-1,true,results),3)
  assert.equal(nextChannel([],0,1,false),-1)
  assert.equal(nextChannel(rows.slice(1,2),0,-1,true,results),-1)
  assert.equal(nextChannel(rows.slice(1,2),0,1,false,results),0)
})
test('上次线路独立于编号顺序，地址更换、手动选线和最近失败时不抢占优先级',()=>{
  const store=new Map<string,string>()
  const storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  try{
    const a='https://a.example.org/first.m3u8',b='https://b.example.org/second.m3u8?key=private'
    const c={uid:'one',urls:[a,b]}
    const now=Date.now()
    assert.equal(preferredLine(c,now),undefined)
    store.set('history',JSON.stringify([c.uid]))
    saveLine(c.uid,b,now)
    assert.ok(!JSON.stringify([...store.values()]).includes('private'))
    assert.equal(preferredLine({...c,urls:[b,a]},now),b)
    assert.equal(preferredLine({...c,urls:[a,b+'2']},now),undefined)
    for(let i=0;i<100;i++)saveLine('other-'+i,a,now)
    assert.equal(preferredLine(c,now+2*week),b)
    assert.equal(preferredLine({...c,uid:'new',aliases:[c.uid]},now+week),b)
    saveLine(c.uid,a,now)
    assert.equal(preferredLine(c,now),a)
    saveLine(c.uid,b,now)
    const preferred=preferredLine(c,now)
    assert.equal(playOrder(c.urls,undefined,-1,preferred)[0].url,b)
    assert.equal(playOrder(c.urls,undefined,0,preferred)[0].url,a)
    rememberFailure(b,'error')
    assert.equal(playOrder(c.urls,undefined,-1,preferred)[0].url,a)
    store.set('record','false')
    assert.equal(preferredLine(c,now),undefined)
    clearLines()
    store.set('record','true')
    assert.equal(preferredLine(c,now),undefined)
  }finally{Reflect.deleteProperty(globalThis,'localStorage')}
})

test('移除一条观看记录只清除该台和旧别名的线路，保留同一个分区里的其他台',()=>{
  const store=new Map<string,string>()
  const storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  try{
    const item={uid:'a',aliases:['a','old'],urls:['https://example.org/one.m3u8']}
    const other={uid:'q',urls:['https://example.org/two.m3u8']}
    saveLine('a',item.urls[0])
    saveLine('old',item.urls[0])
    saveLine('q',other.urls[0])
    store.set('recentLineHints',JSON.stringify([{uid:'old'},{uid:'q'}]))
    const first='https://example.org/default.m3u8'
    const next=(url:string)=>playOrder([first,url])[0].url
    rememberLine(item.urls[0])
    rememberLine(other.urls[0])
    assert.equal(next(item.urls[0]),item.urls[0])
    forgetLine(item)
    assert.equal(preferredLine(item),undefined)
    assert.equal(next(item.urls[0]),first)
    assert.equal(next(other.urls[0]),other.urls[0])
    assert.equal(preferredLine(other),other.urls[0])
    assert.deepEqual(JSON.parse(store.get('recentLineHints')!),[{uid:'q'}])
    clearLines()
  }finally{Reflect.deleteProperty(globalThis,'localStorage')}
})

test('安卓首次读取兼容旧值，原生副本在旧的网页缓存回退后仍优先',()=>{
  const native=new Map<string,string>()
  const dom=new Map([['autoPlay','false']])
  const bridge={readPreference:(k:string)=>native.get(k)??null,
    writePreference:(k:string,v:string)=>{native.set(k,v);return true}}
  Object.defineProperty(globalThis,'window',{value:{Xiaoju:bridge},configurable:true})
  Object.defineProperty(globalThis,'localStorage',{value:{
    getItem:(k:string)=>dom.get(k)??null,
    setItem:(k:string,v:string)=>dom.set(k,v)
  },configurable:true})
  try{
    assert.equal(preference('autoPlay'),'false')
    storePreference('autoPlay','true')
    assert.equal(native.get('autoPlay'),'true')
    assert.equal(dom.get('autoPlay'),'true')
    native.set('skipRed','true')
    dom.set('skipRed','false')
    assert.equal(preference('skipRed'),'true')
    storePreference('skipRed','false')
    assert.equal(native.get('skipRed'),'false')
  }finally{
    Reflect.deleteProperty(globalThis,'window')
    Reflect.deleteProperty(globalThis,'localStorage')
  }
})
