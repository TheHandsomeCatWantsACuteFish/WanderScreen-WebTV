import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {type Source,type Channel} from '../src/playlist'
import {parseSupplement,supplements,supplemental} from '../src/supplements'
import {editions,includeEditions,validPage} from '../src/regional'
import {refreshEdition,defaultDelivery,candidates} from '../src/delivery'
import {indexChannels} from '../src/global'
import {publicSnapshot} from '../scripts/public-snapshot'
import {religious,regions} from '../src/scope'
import {globalNews} from '../src/world'

const snapshot:Record<string,Channel[]>=JSON.parse(readFileSync('public/regions.json','utf8'))
const pack=(code:string)=>editions.find(e=>e.code===code)!
const station=(name:string,url:string,attrs='group-title="地方台"')=>'#EXTINF:-1 '+attrs+','+name+'\n'+url+'\n'
const playlist=(body:string)=>'#EXTM3U\n'+body

test('同台不同清晰度归入 BBC News，只放行两个明确的移动清单，保留独立地区版',()=>{
  const packUK=pack('uk')
  const {all}=indexChannels([globalNews,{...packUK,updated:0,channels:snapshot[packUK.id]}])
  const bbc=all.find(c=>c.id==='BBCNews.uk')!
  const mobile=bbc.urls.filter(u=>u.includes('mobile_wifi_main_'))
  assert.equal(mobile.length,2)
  assert.ok(all.some(c=>c.id==='BBCNews.uk@Europe'&&c!==bbc))
  const next=[mobile[0]+'?x=2',mobile[0].replace('x=4','x=5'),mobile[0].replace('ww-live','uk-live')]
  const body=playlist(next.map(url=>station('BBC',url,'tvg-id="BBCNews.uk@Africa"')).join(''))
  assert.deepEqual(parseSupplement(body,'uk','doubo'),[])
  assert.deepEqual(publicSnapshot([{...bbc,urls:next,country:'uk',provider:'doubo'}]),[])
})

test('美国本地新闻备用页对应具体城市，彭博美国版合并直连和官网且不影响亚洲版',()=>{
  const us=pack('us')
  const {all}=indexChannels([{...us,updated:0,channels:snapshot[us.id]}])
  const get=(id:string)=>all.find(c=>c.id===id)!
  assert.deepEqual(get('CBSNewsBayArea.us@SD').pages,['https://www.cbsnews.com/sanfrancisco/live/'])
  assert.deepEqual(get('CBSNewsPhilly.us@SD').pages,['https://www.cbsnews.com/philadelphia/live/'])
  assert.ok(!get('CBSNewsBoston.us@SD').pages?.length)
  const usTV=get('BloombergTV.us@US')
  assert.ok(usTV.urls.some(u=>u.endsWith('/phoenix-us.m3u8')))
  assert.deepEqual(usTV.pages,['https://www.bloomberg.com/live/us'])
  assert.ok(!get('BloombergTV.us@Asia').pages?.length)
  const pages=all.flatMap(c=>c.pages||[]).filter(u=>/www\.(cbsnews|bloomberg)\.com/.test(u))
  assert.equal(pages.length,12)
  assert.ok(pages.every(validPage))
})

test('同台原有收藏可找到合并后的所有线路，地区或语言不同的台继续分列',()=>{
  const de=pack('de')
  const channel=(id:string)=>({id,name:id,country:'de',group:'新闻',urls:['https://example.org/'+id+'.m3u8']})
  const ids=['DWEnglish.de','DW.de@English','DW.de@Russian']
  const {all,map}=indexChannels([{...de,updated:0,channels:ids.map(channel)}])
  assert.equal(all.length,2)
  assert.deepEqual(all[0].urls.slice(0,2),ids.slice(0,2).map(id=>channel(id).urls[0]))
  assert.equal(all[0].urls.length,3)
  assert.equal(all[0].origins?.[all[0].urls[2]]?.reviewed,true)
  assert.equal(map.get(JSON.stringify([de.id,ids[1]])),all[0])
  assert.equal(map.get(JSON.stringify([de.id,ids[2]])),all[1])
})

test('补充目录均有可用快照与 CDN，快照只保留已审核的 HTTPS 直播地址',()=>{
  for(const {provider,url,code} of supplements){
    assert.ok(regions.includes(code))
    const source=pack(code)
    assert.ok(source.inputs.some(i=>i.provider===provider&&i.url===url))
    const channels=snapshot[source.id].filter(c=>c.provider===provider)
    assert.ok(channels.length,provider+' '+code)
    assert.ok(channels.every(c=>c.country===code&&!religious(c)&&c.urls.every(u=>/^https:\/\/[^?#]+\.m3u8$/.test(u))))
    assert.deepEqual(publicSnapshot(channels),channels)
    const paths=candidates({...source,channels,updated:0},url,{mode:'cdn',mirror:''})
    assert.equal(paths.length,2)
    assert.ok(paths.every(p=>new URL(p).hostname.endsWith('.jsdelivr.net')))
  }
})

test('台名和主机绑定，拒绝非直播、身份参数、播放器指令、付费及宗教组，保留可轮换的路径',()=>{
  const url='https://ali-xwl.cztv.com/live/new.m3u8'
  const invalid=['http://ali-xwl.cztv.com/live/a.m3u8','https://ali-xwl.cztv.com.evil.org/a.m3u8',
    'https://ali-xwl.cztv.com:5678/a.m3u8',url+'?key=test',url+'#a',url.replace('live','replay'),
    url.replace('new','../one'),'#EXTVLCOPT:http-referrer=https://example.org\n'+url,'//ali-xwl.cztv.com/a.m3u8']
  const rows=invalid.map(v=>station('浙江新闻',v)).join('')+station('其他台',url)+
    station('浙江新闻',url,'group-title="付费"')+station('浙江新闻',url,'group-title="宗教"')+
    station('浙江新闻',url,'tvg-country="FR"')
  assert.deepEqual(parseSupplement(playlist(rows),'cn','daily'),[])
  assert.deepEqual(parseSupplement(playlist(station('浙江新闻',url)),'us','daily'),[])
  const result=parseSupplement(playlist(station('浙江新闻',url).repeat(2)),'cn','daily')
  assert.equal(result.length,1)
  assert.deepEqual(result[0].urls,[url])
  assert.equal(result[0].group,'新闻')
})

test('日本仅接收选定频道及对应播放服务，拦截代理、未知 ID 和年龄限制频道',()=>{
  const url='https://livetv.fastv.jp/channel_assembly/ABC123/master.m3u8'
  const row=(name:string,link:string,id='fastch_v2_kids')=>station(name,link,'tvg-id="'+id+'"')
  const body=row('动画',url)+row('年龄限制（年齢制限）',url,'fastch_v2_bgolf')+
    row('其余',url,'new_channel')+row('代理',url.replace('livetv.fastv.jp','example.org'),'fastch_v2_tokai')
  const result=parseSupplement(playlist(body),'jp','japan')
  assert.deepEqual(result.map(c=>c.name),['动画'])
  assert.equal(result[0].group,'动画')
})

test('旧用户离线升级添加新来源且不覆盖网络缓存、停用设置和收藏别名',()=>{
  const {id,url,name}=pack('cn')
  const old:Source={id,url,name,disabled:true,updated:1234,channels:snapshot[id].filter(c=>!supplemental(c.provider!))}
  const first=includeEditions([old],snapshot).find(s=>s.id===id)!
  assert.ok(first.disabled)
  assert.equal(first.updated,old.updated)
  assert.equal(first.channels.length,snapshot[id].length)
  const replaced=first.channels.map(c=>c.provider==='daily'?{...c,urls:['https://ali-xwl.cztv.com/live/updated.m3u8']}:c)
  const second=includeEditions([{...first,channels:replaced}],snapshot).find(s=>s.id===id)!
  assert.equal(second.channels.length,first.channels.length)
  assert.deepEqual(second.channels.filter(c=>c.provider==='daily'),replaced.filter(c=>c.provider==='daily'))
  const before=indexChannels([{...old,disabled:false}]),after=indexChannels([{...first,disabled:false}])
  for(const ch of before.all)assert.ok(after.map.has(ch.uid))
})

test('仅更新成功的子清单，异常缩小不覆盖旧目录，全部失败和中途切换均不写入',async()=>{
  const full=pack('cn')
  const inputs=full.inputs.filter(i=>['daily','satellite'].includes(i.provider))
  const channels=snapshot[full.id].filter(ch=>inputs.some(i=>i.provider===ch.provider))
  const source={...full,channels,updated:1}
  const nextURL='https://live.gstv.com.cn/live/new.m3u8'
  const download=async(base:string)=>({base,text:playlist(base===inputs[0].url?
    station('浙江新闻','https://ali-xwl.cztv.com/live/a.m3u8'):
    station('甘肃卫视',nextURL)+station('三沙卫视','https://livessws.hnntv.cn/live/ssws.m3u8'))})
  const config={...defaultDelivery,mode:'origin' as const}
  const next=await refreshEdition(source,{...full,inputs},config,download,()=>true)
  assert.deepEqual(next.channels.filter(c=>c.provider==='daily'),channels.filter(c=>c.provider==='daily'))
  assert.ok(next.channels.some(c=>c.urls.includes(nextURL)))
  assert.match(next.via,/1\/2 份已更新.*IPTV Daily/)
  await assert.rejects(refreshEdition(source,{...full,inputs},config,async()=>{throw Error('offline')},()=>true),/保留原频道/)
  let active=true
  await assert.rejects(refreshEdition(source,{...full,inputs},config,async url=>{
    active=false
    return download(url)
  },()=>active),/模式已切换/)
  assert.equal(source.updated,1)
  assert.ok(!source.channels.some(c=>c.urls.includes(nextURL)))
})

test('公开的分词频道路径不会放宽其他域名或不透明长串限制',()=>{
  const base='https://cdn-apne1.tsv2.amagi.tv/linear/'
  const path='amg12345-broadcaster-channel-programming-service-rakutenjp/playlist.m3u8'
  const row={id:'demo.jp',name:'test',group:'新闻',country:'jp',provider:'japan',urls:[
    base+path,base+path+'?version=1',base.replace('.amagi.tv','.example.org')+path,
    base+'amg12345-broadcaster-'+'x'.repeat(48)+'-rakutenjp/playlist.m3u8']}
  assert.deepEqual(publicSnapshot([row])[0].urls,[base+path])
})
