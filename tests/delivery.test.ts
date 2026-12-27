import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {candidates,defaultDelivery,delivered,mirrorRoot,resourcePath} from '../src/delivery'
import {indexChannels,includeGlobal,indexURL} from '../src/global'
import {chinaFeeds,includeChina,official,parseChina} from '../src/mainland'
import {preset,directory} from '../src/catalog'
import {accept,parse,rejected,due} from '../src/playlist'
import {globalNews,options,freeURL} from '../src/world'
const source={id:'public',name:'公共频道',url:directory,updated:1,channels:preset}
const catalog=JSON.parse(readFileSync('public/channels.json','utf8'))
const domestic=JSON.parse(readFileSync('public/mainland.json','utf8'))
const settings={...defaultDelivery,mirror:'https://mirror.example.org/tv'}
test('自定义镜像和 CDN 只用于已知公开清单，个人地址不转发',()=>{
 assert.equal(mirrorRoot(settings.mirror),'https://mirror.example.org/tv/')
 assert.throws(()=>mirrorRoot('https://someone:secret@mirror.example.org/'))
 assert.throws(()=>mirrorRoot('https://site.test/?token=abc'))
 assert.throws(()=>mirrorRoot('http://site.test/'))
 for(const url of [directory,freeURL,indexURL,directory+'?token=secret','https://example.org/user.m3u']){
   assert.deepEqual(candidates({...source,id:'local',url},url,settings),[url])
 }
 assert.deepEqual(candidates(source,directory,{...settings,mode:'origin'}),[directory])
 for(const row of [...options('countries'),...options('languages'),...chinaFeeds]){
   const urls=candidates({...source,...row},row.url,{...settings,mode:'cdn'})
   assert.ok(urls[0].startsWith('https://mirror.example.org/tv/'))
   assert.ok(urls.every(u=>!u.includes('github.io')&&!u.includes('githubusercontent.com')))
 }
 assert.equal(resourcePath('https://iptv-org.github.io/iptv/countries/../cn.m3u'),undefined)
})
test('原站返回 HTML，第一条备用大幅缩水，第二条返回新地址才写入',async()=>{
 let calls=0
 const fake=async(url:string)=>{
   calls++
   if(calls===1)return {base:url,text:'<html>unavailable</html>'}
   const text='#EXTM3U\n'+preset.slice(0,calls===2?2:12).map(c=>'#EXTINF:-1 tvg-id="'+c.id+'",'+c.name+'\n'+c.urls[0]+'?version=2').join('\n')
   return {text,base:url}
 }
 const {data,host}=await delivered(source,directory,defaultDelivery,fake,(text,base)=>accept(source,parse(text,base)))
 assert.equal(calls,3)
 assert.equal(host,'fastly.jsdelivr.net')
 assert.ok(data.channels[0].urls[0].endsWith('?version=2'))
 assert.equal(data.channels[0].id,source.channels[0].id)
 assert.equal(candidates({...source,via:host},directory,defaultDelivery)[0].startsWith('https://fastly.jsdelivr.net/'),true)
})
test('超时与失效镜像保留上次成功时间及内容，逐次延迟重试',async()=>{
 let count=0
 await assert.rejects(delivered(source,directory,defaultDelivery,async()=>{count++;throw Error('timeout')},()=>[]),/3 个更新地址/)
 assert.equal(count,3)
 const a=rejected(source,'offline',5000),b=rejected(a,'offline',65000)
 assert.deepEqual(b.channels,source.channels)
 assert.equal(b.updated,1)
 assert.equal(due(a,6,65000),true)
 assert.equal(due(b,6,125000),false)
 assert.equal(due(b,6,185000),true)
 const partial=rejected({...source,pendingInputs:['backup:sample']},'offline',5000)
 assert.equal(due(partial,6,65000),false)
 assert.equal(due(partial,6,6*3600000+1),true)
 assert.equal(due(partial,0,7*3600000),false)
})
test('中国大陆的央视与省级卫视官网不作为视频地址，兼容原订阅和旧收藏',()=>{
 const previous=includeGlobal([source,globalNews],catalog)
 const before=indexChannels(previous)
 const after=includeChina(previous,domestic)
 assert.equal(includeChina(after,domestic).length,8)
 const {all,map}=indexChannels(after)
 const rows=all.filter(c=>c.region==='cn')
 assert.ok(rows.length>200)
 assert.equal(rows.filter(c=>c.website).length,50)
 assert.equal(official.channels.filter(c=>c.website?.startsWith('https://tv.cctv.com/live/')).length,18)
 assert.equal(official.channels.filter(c=>c.website?.startsWith('https://www.yangshipin.cn/tv/home?pid=')).length,32)
 assert.ok(official.channels.every(c=>!c.urls.length))
 assert.ok(rows.filter(c=>!c.urls.length).every(c=>!!c.website))
 assert.equal(rows.filter(c=>c.name==='河北卫视').length,1)
 assert.ok(rows.find(c=>c.name==='浙江卫视')?.urls.length)
 for(const row of before.all)assert.ok(map.has(row.uid))
 assert.ok(rows.some(c=>c.indexText.includes('cctv13')&&c.categories.includes('新闻')))
 const satellite=rows.find(c=>c.name==='湖南卫视')
 assert.ok(satellite?.categories.includes('卫视'))
 assert.equal(satellite?.nation,'cn')
 assert.equal(rows.filter(c=>c.name==='广州综合').length,1)
})
test('国内清单拒绝 HTTP、IP、冒充的域名、非视频和付费组',()=>{
 const lines=['#EXTM3U']
 for(let i=0;i<8;i++)lines.push('#EXTINF:-1 group-title="地方频道",电视台'+i,'https://ali-m-l.cztv.com/'+i+'.m3u8')
 for(const url of ['http://ali-m-l.cztv.com/live.m3u8','https://127.0.0.1/test.m3u8','https://evil-ali-m-l.cztv.com/live.m3u8','https://ali-m-l.cztv.com/not.m3u8.mp4'])
  lines.push('#EXTINF:-1 group-title="地方频道",不可用',url)
 lines.push('#EXTINF:-1 group-title="央视付费频道",付费频道','https://ali-m-l.cztv.com/one.m3u8')
 assert.equal(parseChina(lines.join('\n')).length,8)
 assert.throws(()=>parseChina('#EXTM3U\n'))
})
