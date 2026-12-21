import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compatible,options,includeWorld,globalNews,refreshWorld,subscribedSource} from '../src/world'
import {directory,preset} from '../src/catalog'

test('预设频道与完整地区订阅独立，停用后仍能找到原订阅',()=>{
 const cn=options('countries').find(x=>x.code==='cn')!
 const initial={id:'public',name:'公共频道',url:directory,channels:preset,updated:0}
 assert.equal(cn.url,directory)
 assert.equal(subscribedSource([initial,globalNews],cn.url),undefined)
 const full={...cn,channels:[],updated:1,disabled:true}
 assert.equal(subscribedSource([initial,full],cn.url),full)
})

test('全球目录包含英美入口和可读的语言分类',()=>{
 const entries=options('countries')
 assert.ok(entries.length>=190)
 assert.equal(entries.filter(e=>e.name==='英国')[0].url,'https://iptv-org.github.io/iptv/countries/uk.m3u')
 assert.equal(entries.filter(e=>e.name==='美国')[0].code,'us')
 assert.equal(options('languages').find(x=>x.code==='eng')?.name,'英语')
 assert.equal(new Set(entries.map(x=>x.url)).size,entries.length)
})
test('旧版本迁移保留自定义源、停用偏好和原有排序，重复启动只添加一次',()=>{
 const old={...globalNews,id:'public',disabled:true}
 const other={...globalNews,id:'custom'}
 const after=includeWorld(includeWorld([other,old]))
 assert.deepEqual(after.slice(0,2),[other,old])
 assert.equal(after.length,3)
 assert.ok(after[2].disabled)
})
test('目录过滤不支持的协议和格式并保留地域说明',()=>{
 const item={id:'s',urls:['http://example.org/1.m3u8','https://example.org/movie.mpd','https://127.0.0.1/t.m3u8','https://example.org/t.m3u8?quality=hd'],name:'新闻 [Geo-blocked]',group:'News;General'}
 assert.deepEqual(compatible([item]),[{...item,urls:item.urls.slice(-1),group:'新闻',groups:['新闻','综合'],name:'新闻 · 限地区'}])
})
test('国际台跨目录匹配固定域名，不用异常地址覆盖原线路',()=>{
 const [abc,bbc]=globalNews.channels
 const revised=refreshWorld([{...abc,urls:['https://example.org/spoof.m3u8']}],[{...bbc,urls:[bbc.urls[0]+'?v=2']}],globalNews.channels)
 assert.deepEqual(revised[0],abc)
 assert.deepEqual(revised[1].urls,[bbc.urls[0]+'?v=2',bbc.urls[1]])
 assert.throws(()=>refreshWorld([],[],globalNews.channels))
})
