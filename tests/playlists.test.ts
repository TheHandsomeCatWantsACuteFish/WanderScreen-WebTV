import {test} from 'node:test'
import assert from 'node:assert/strict'
import {accept,decode,due,parse,rejected,webUrl, type Source} from '../src/playlist'
import {curated,directory,preset} from '../src/catalog'

const feed:Source={id:'test',name:'测试',url:'https://example.org/list.m3u',channels:preset,updated:12000}
test('目录只接受对应频道的原始 HTTPS 域名',()=>{
 const first=preset[0]
 const [channel]=curated(parse('#EXTM3U\n#EXTINF:-1 tvg-id="'+first.id+'",Title\n'+first.urls[0]+'?v=2\n',directory))
 assert.equal(channel.name,first.name)
 assert.match(channel.urls[0],/v=2/)
 assert.deepEqual(curated([{...first,urls:['http://liveplus.lzr.com.cn/unsafe','https://different.org/a.m3u8']}]),[])
})
test('带 BOM、逗号的属性、频道名及相对路径，按 ID 去重并合并线路',()=>{
 const text='\uFEFF#EXTM3U\r\n#EXTINF:-1 group-title="影视,文化" tvg-id="a",一,二\r\n#EXTVLCOPT:http-user-agent=test\r\nvideo/one.m3u8?a,b\r\n#EXTINF:0 tvg-id="a",重复频道\r\nhttps://a.example/live\r\n#EXTINF:0 tvg-id="a",重复频道\r\nhttps://a.example/live'
 assert.deepEqual(parse(text,feed.url),[{id:'a',name:'一,二',group:'影视,文化',urls:['https://example.org/video/one.m3u8?a,b','https://a.example/live']}])
})
test('分组 TXT、多路和 GB18030',()=>{
 const data='综合,#genre#\n示例,http://demo.test/live.m3u8#https://demo.test/2.m3u8'
 const [c]=parse(data)
 assert.equal(c.group,'综合')
 assert.equal(c.urls.length,2)
 assert.equal(decode(Uint8Array.from([0xd6,0xd0,0xce,0xc4]).buffer),'中文')
})
test('HLS 的变体和分片都不展开成多个频道',()=>{
 for(const body of ['#EXT-X-STREAM-INF:BANDWIDTH=420000\nlow.m3u8','#EXT-X-TARGETDURATION:5\n#EXTINF:5,\na.ts']){
   const manifest='#EXTM3U\n'+body
   assert.deepEqual(parse(manifest,feed.url,'电视台'),[{id:'direct',name:'电视台',group:'直播',urls:[feed.url]}])
   assert.equal(parse(manifest).length,0)
 }
})
test('过滤脚本、文件、带用户信息的 URL、HTML 和空清单',()=>{
 for(const s of ['javascript:alert(1)','file:///a','ftp://a','https://user:pw@example.org/','data:,abc'])assert.equal(webUrl(s),'')
 for(const body of ['','<!doctype html>\nhttps://example.org/a','<body>失败</body>','#EXTM3U\n#EXTINF:-1,测试\njavascript:bad()'])assert.deepEqual(parse(body,feed.url),[])
})
test('自动更新边界、禁用与离线补检',()=>{
 assert.equal(due(feed,6,feed.updated+21600000-1),false)
 assert.equal(due(feed,6,feed.updated+21600000),true)
 assert.equal(due({...feed,updated:0},6),true)
 assert.equal(due({...feed,url:''},1),false)
 assert.equal(due({...feed,disabled:true},1),false)
 assert.equal(due(feed,0),false)
 assert.equal(due(feed,6,1000),true)
})
test('空结果和频道数骤减不得覆盖，失败按退避计时，成功后恢复',()=>{
 assert.throws(()=>accept(feed,[]))
 assert.throws(()=>accept(feed,preset.slice(0,5)))
 let failed=rejected(feed,'超时',15000)
 assert.equal(failed.updated,feed.updated)
 assert.deepEqual(failed.channels,feed.channels)
 assert.equal(due(failed,1,74999),false)
 assert.equal(due(failed,1,75000),true)
 failed=rejected(failed,'连接失败',75000)
 assert.equal(due(failed,1,194999),false)
 const saved=accept(failed,preset.slice(0,10),195000)
 assert.equal(saved.failures,0)
 assert.equal(saved.updated,195000)
 assert.equal(saved.channels.length,10)
 assert.equal(saved.error,undefined)
})
test('只有 HLS 标头、缺失地址或只剩错误页时不能当成一个频道',()=>{
  const url='https://example.org/stream.m3u8'
  for(const tail of ['#EXT-X-TARGETDURATION:5','#EXT-X-TARGETDURATION:5\n#EXTINF:5,',
    '#EXT-X-STREAM-INF:BANDWIDTH=123\n# stopped','#EXT-X-STREAM-INF:BANDWIDTH=123\n<html>error</html>',
    '#EXT-X-TARGETDURATION:5\n#EXTINF:5,\nfile:///bad.ts']){
    assert.deepEqual(parse('#EXTM3U\n'+tail,url),[])
  }
  const ll='#EXTM3U\n#EXT-X-PART:DURATION=0.3,URI="p1.m4s"'
  assert.equal(parse(ll,url)[0]?.id,'direct')
})
