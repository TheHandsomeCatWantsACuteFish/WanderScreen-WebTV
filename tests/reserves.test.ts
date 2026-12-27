import {test} from 'node:test'
import assert from 'node:assert/strict'
import {indexChannels} from '../src/global'
import {validPage} from '../src/regional'
import {addReserves} from '../src/reserves'
import records from '../src/reserves.json'
import catalog from '../src/line-catalog.json'
import {origin} from '../src/provenance'
import {globalNews} from '../src/world'

const a=records.find(r=>r.id==='WDRFernsehen.de@Aachen')!
const b=records.find(r=>r.id==='WDRFernsehen.de@Bielefeld')!
function channel(row:typeof a,urls=row.previous){
  return {id:row.id,country:row.region,name:'WDR Fernsehen',group:'综合',urls}
}

test('增补表按地区和完整 ID 唯一匹配，仅含独立的 HTTPS 直连或受支持的台方页面',()=>{
  assert.equal(new Set(records.map(r=>r.region+'|'+r.id)).size,records.length)
  for(const row of records){
    assert.ok(row.lines.length&&row.previous.length)
    const item={...channel(row),region:row.region,aliases:[]}
    addReserves(item)
    assert.deepEqual(item.urls,[...row.lines,...row.previous])
    assert.equal(new Set(item.urls).size,item.urls.length)
    for(const url of row.lines){
      const u=new URL(url)
      assert.equal(u.protocol,'https:')
      assert.equal(u.username+u.password+u.port+u.hash,'')
      if(u.hostname==='www.tdm.com.mo'){
        assert.ok(validPage(url))
        assert.match(u.pathname+u.search,/^\/zh-hant\/live\?Channel=[125678]&type=tv$/)
      }else{
        assert.equal(u.search,'')
        assert.ok(u.pathname.endsWith('.m3u8'))
      }
    }
  }
})

test('不同地方版不串台，不修改用户订阅和原清单，不单独创建停用的频道',()=>{
  const input=[channel(a),channel(b)]
  const {all}=indexChannels([{...globalNews,id:'pack/de',channels:input}])
  assert.equal(all.length,2)
  assert.deepEqual(all[0].urls,[...a.lines,...a.previous])
  assert.deepEqual(all[1].urls,[...b.lines,...b.previous])
  assert.deepEqual(input[0].urls,a.previous)
  const own=indexChannels([{...globalNews,id:'private',channels:[channel(a)]}])
  assert.deepEqual(own.all[0].urls,a.previous)
  assert.equal(indexChannels([]).all.length,0)
})

test('来源更新的新地址排在旧故障线路之前，补充地址去重，已下架的地址不重新注入',()=>{
  const fresh='https://example.org/new.m3u8'
  const item={...channel(a,[...a.previous,fresh,...a.lines]),region:a.region,aliases:[]}
  addReserves(item)
  addReserves(item)
  assert.deepEqual(item.urls,[fresh,...a.lines,...a.previous])
  const replacement={...channel(a,[fresh]),region:a.region,aliases:[]}
  addReserves(replacement)
  assert.deepEqual(replacement.urls,[fresh,...a.lines])
  const alias={...channel(a),id:'other.de',region:a.region,aliases:['["public","other.de"]',JSON.stringify(['pack/de',a.id])]}
  addReserves(alias)
  assert.deepEqual(alias.urls,[...a.lines,...a.previous])
  const unrelated={...channel(a),region:'it',aliases:[]}
  addReserves(unrelated)
  assert.deepEqual(unrelated.urls,a.previous)
})

test('澳门官方页进入网页播放器且保留原直连',()=>{
  const row=records.find(r=>r.id==='CanalMacau.mo@SD')!
  const [item]=indexChannels([{...globalNews,id:'pack/mo',channels:[{...channel(row),name:'澳视葡文'}]}]).all
  assert.deepEqual(item.pages,row.lines)
  assert.deepEqual(item.urls,[...row.lines,...row.previous])
})

test('每条内置备用线路都有相同地区和完整台号的来源记录，清单与实际注入双向一致',()=>{
  const key=(r:{region:string;id:string},url:string)=>JSON.stringify([r.region,r.id,url])
  const expected=new Set(records.flatMap(r=>r.lines.map(url=>key(r,url))))
  const labelled=new Set(catalog.rows.filter(r=>!r.extra).map(r=>key(r,r.url)))
  assert.deepEqual(labelled,expected)
})

test('同一英语新闻流可服务两个不同目录，更新或停用其中一个目录不改变另一个',()=>{
  const jp=records.find(r=>r.region==='jp'&&r.id==='rch_90.jp')!
  const au=records.find(r=>r.region==='au'&&r.id==='Au|euronews')!
  const common=jp.lines.filter(url=>au.lines.includes(url))
  assert.ok(common.length>=2)
  const feeds=[jp,au].map(r=>({...globalNews,id:'pack/'+r.region,channels:[{...channel(r),name:'Euronews'}]}))
  const all=indexChannels(feeds).all.filter(c=>c.name==='Euronews')
  assert.equal(all.length,2)
  for(const r of [jp,au]){
    const item=all.find(c=>c.region===r.region)!
    assert.deepEqual(item.urls,[...r.lines,...r.previous])
    for(const url of common)assert.equal(origin(item,url).reviewed,true)
  }
  const fresh='https://example.org/replacement.m3u8'
  const updated=indexChannels([{...feeds[0],channels:[{...feeds[0].channels[0],urls:[fresh]}]},feeds[1]]).all
  assert.deepEqual(updated.find(c=>c.region==='jp')!.urls,[fresh,...jp.lines])
  const only=indexChannels([feeds[1]]).all.filter(c=>c.name==='Euronews')
  assert.equal(only.length,1)
  assert.deepEqual(updated.find(c=>c.region==='au')!.urls,only[0].urls)
})
