import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,type Channel,type Source} from '../src/playlist'
import {indexChannels,selectFeeds,includeGlobal,countryOptions} from '../src/global'
import {includeChina,official} from '../src/mainland'
import {globalNews} from '../src/world'
import {editions,includeEditions,parseBroadcasts,webFeed} from '../src/regional'
import {lines} from '../src/health'
import {delivered,defaultDelivery,candidates} from '../src/delivery'
import {nations} from '../src/scope'

const file=(name:string)=>JSON.parse(readFileSync('public/'+name+'.json','utf8'))
const snapshot=file('regions')
const all=includeEditions(includeChina(includeGlobal([globalNews],file('channels')),file('mainland')),snapshot)
const seed=(id:string,channels:Channel[]):Source=>({id,channels,name:id,url:'https://example.org/feed',updated:0})

test('精简模式仅展示并检测 15 国与未标注内容，保留中国四个地区，暂停全局订阅',()=>{
  const lite=selectFeeds(all,true)
  const {all:items}=indexChannels(lite)
  assert.deepEqual(countryOptions(items).map(r=>r.value),[...nations,'unknown'])
  assert.deepEqual([...new Set(items.filter(c=>c.nation==='cn').map(c=>c.region))].sort(),['cn','hk','mo','tw'])
  assert.ok(items.length>3000)
  assert.ok(items.filter(c=>c.urls.length>1).length>500)
  assert.ok(!items.some(c=>c.categories.includes('宗教')))
  assert.ok(lite.every(s=>!['global-index','global-free','world-news'].includes(s.id)||!s.url))
  assert.equal(lite.filter(s=>s.id.startsWith('pack/')).length,18)
  assert.ok(countryOptions(indexChannels(selectFeeds(all,false)).all).length>100)
  const old=indexChannels([seed('global-index',file('channels')['global-index'])]).all.find(c=>c.nation==='kr'&&items.some(row=>row.id===c.id))
  assert.ok(old&&indexChannels(lite).map.has(old.uid))
})

test('混合订阅、隐藏的国家订阅和恢复完整模式不会误删原有用户频道',()=>{
  const row=(country:string)=>({id:country,name:country,country,group:'综合',urls:['https://example.org/'+country+'.m3u8']})
  const input=[seed('personal',[row('jp'),row('es'),row('')]),seed('directory/countries/es',[row('es')]),
    seed('directory/languages/spa',[row('')]),seed('other',[row('in')])]
  const lite=selectFeeds(input,true)
  assert.deepEqual(lite.map(s=>s.id),['personal'])
  assert.deepEqual(lines(lite[0]),[row('jp').urls[0],row('').urls[0]])
  assert.equal(selectFeeds(input,false).length,4)
  assert.equal(input[0].channels.length,3)
})

test('清理多类别、重复 ID、TXT、旧缓存以及按不同分组重发的宗教源',()=>{
  const sample='#EXTM3U\n#EXTINF:-1 tvg-id="one" group-title="News",A\nhttps://example.org/a\n'+
    '#EXTINF:-1 tvg-id="one" group-title="Music;RELIGIOUS",B\nhttps://example.org/b\n'+
    '#EXTINF:-1 tvg-id="3ABNLatino.us@SD" group-title="US",C\nhttps://example.org/c'
  assert.equal(parse(sample).length,0)
  assert.equal(parse('宗教,#genre#\nA,https://example.org/a.m3u8').length,0)
  const s=seed('legacy',[{id:'ch',name:'A',group:'News',groups:['新闻','宗教'],urls:['https://example.org/a']}])
  assert.equal(indexChannels([s]).all.length,0)
  for(const lite of [true,false])assert.deepEqual(selectFeeds([s],lite),[])
})

test('地区地址均可在不直连 GitHub 模式下更新，未标注快照保留原始 ID',()=>{
  for(const edition of editions){
    for(const {url} of edition.inputs){
      const urls=candidates(seed(edition.id,[]),url,{...defaultDelivery,mode:'cdn'})
      assert.ok(urls.length>=2&&urls.every(u=>u.startsWith('https://')&&!/github\.io|githubusercontent\.com/.test(u)),url)
    }
  }
  const lite=selectFeeds(includeGlobal([],snapshot),true)
  assert.ok(lite.flatMap(s=>s.channels).length>0)
})

test('国内网页目录验证 JSON，拒绝陌生主机、非 HTTPS、敏感参数和远程脚本',async()=>{
  const url='https://tv.cctv.com/live/cctv1/'
  const input={channels:[{name:'CCTV-1 综合',group:'央视',urls:[
    {url,js:'untrusted'}, {url:'http://tv.cctv.com/'}, {url:'https://tv.cctv.com.evil.invalid/'},
    {url:url+'?token=private'}, {url:'javascript:void(0)'}]},
    {name:'example',group:'宗教',urls:[{url}]}]}
  const body=JSON.stringify(input)
  const source={...webFeed,updated:0,channels:[]}
  let attempts=0
  const result=await delivered(source,source.url,defaultDelivery,async(base)=>{
    attempts++
    return {base,text:attempts===1?'<html>offline</html>':body}
  },parseBroadcasts)
  assert.equal(attempts,2)
  assert.equal(result.data.length,1)
  assert.deepEqual(result.data[0].pages,[url])
  assert.ok(!JSON.stringify(result.data).includes('untrusted'))
  const cctv=indexChannels([official,{...source,channels:result.data}]).all.filter(c=>c.website?.startsWith('https://tv.cctv.com/'))
  assert.equal(cctv.length,18)
  assert.ok(cctv.every(c=>c.urls.includes(c.website!)&&c.pages!.length>=2&&(c.code==='8'||c.urls[0]===c.website)))
  assert.equal(lines({...source,channels:result.data}).length,0)
})

test('同台标清高清归并，不合并其他国家、不同语言或分区，同 URL 不重复',()=>{
  const raw=['Example.us@SD','Example.us@HD','Example.us@Spanish','Example.ca@SD'].map((id,i)=>
    ({id,name:'Example',group:'综合',urls:['https://example.org/'+i+'.m3u8']}))
  const {all}=indexChannels([seed('global-index',raw),seed('global-free',raw)])
  assert.equal(all.length,3)
  assert.equal(all[0].urls.length,2)
})
