import {test} from 'node:test'
import assert from 'node:assert/strict'
import {indexChannels} from '../src/global'
import {official,includeChina} from '../src/mainland'
import {guovinVerified} from '../src/guovin'
import {offlineChannels} from '../src/provenance'
import {abcLiveId,abcLow,abcMaster,globalNews,includeWorld,refreshWorld} from '../src/world'
import {validPage,parseBroadcasts} from '../src/regional'
import {lastFailure,lineLabel,playbackIssue,playOrder,reconcilePlan,rememberFailure,rememberLine} from '../src/tuning'
import preferences from '../src/preferred-routes.json'
import {probe} from '../src/health'

test('播放时清单连续换址，保留已试线路，只把新清单中未试过的地址排入后续尝试',()=>{
  const [a,b,c,d,e]='abcde'.split('').map(x=>'https://rotation.test/'+x+'.m3u8')
  const original=playOrder([a,b,c],undefined,1)
  assert.equal(reconcilePlan(original,1,[a,b,c]),original)
  const next=reconcilePlan(original,1,[d,b,e],undefined,e)
  assert.deepEqual(next.map(r=>r.url),[b,a,e,d])
  assert.equal(next[1],original[1])
  assert.equal(next[2].index,2)
  assert.deepEqual(reconcilePlan(next,2,[a,c,e,b]).map(r=>r.url),[b,a,e,c])
  assert.equal(reconcilePlan(next,2,[]).length,3)
})

test('旧缓存和更新后的 ABC News Live 都优先使用常规直播，保留原收藏和独立的事件、澳洲频道',()=>{
  const [abc,bbc]=globalNews.channels
  const dead='https://abcnews-streams.akamaized.net/hls/live/2023560/abcnewshudson1/master.m3u8'
  const old={...globalNews,channels:[{...abc,urls:[abc.urls[2]]}]}
  const updated=includeWorld([old])
  assert.deepEqual(updated[0].channels[0].urls,abc.urls)
  assert.deepEqual(includeWorld(updated),updated)
  const previous={...abc,id:'ABCNews.us',name:'ABC News',urls:[dead]}
  const event={...abc,id:'ABCNewsLive1.us',name:'ABC News Live 1',urls:['https://example.org/live1.m3u8']}
  const au={...previous,id:'ABCNews.au',country:'au',urls:['https://example.org/au.m3u8']}
  const {all,map}=indexChannels([...updated,{...old,id:'pack/us',channels:[previous,event]},{...old,id:'pack/au',channels:[au]}])
  assert.equal(all.filter(c=>c.name.includes('ABC')).length,3)
  assert.deepEqual(all.slice(3).map(c=>c.id),[...offlineChannels('us'),...offlineChannels('au')].map(c=>c.id))
  assert.equal(map.get(JSON.stringify(['pack/us','ABCNews.us']))?.id,abcLiveId)
  assert.deepEqual(all[0].urls,abc.urls)
  assert.deepEqual(playOrder(all[0].urls).map(r=>r.url).slice(0,2),[abcMaster,abcLow])
  assert.match(all[1].name,/事件直播/)
  assert.match(all[2].name,/澳大利亚/)
  assert.deepEqual(refreshWorld([{...abc,urls:[dead]}],[bbc],[abc])[0].urls,abc.urls)
})

test('卫视离线保留本省官网，升级历史频道号，第三方订阅不受影响',()=>{
  const retired='https://www.yangshipin.cn/tv/home?pid=600190405'
  const current=retired.replace('600190405','610007058')
  const channels=parseBroadcasts(JSON.stringify({channels:[{name:'吉林卫视',group:'卫视',urls:[{url:retired}]}]}))
  assert.deepEqual(channels[0].pages,[current])
  const {all}=indexChannels(includeChina([official],{}))
  assert.deepEqual(all.find(c=>c.name==='吉林卫视')?.urls,[current,'https://www.jlntv.cn/tv'])
  const others=all.filter(c=>c.name.endsWith('卫视')&&c.urls.length>1)
  assert.ok(others.length>=13)
  for(const item of others){
    assert.ok(item.pages?.every(validPage))
    assert.ok(item.urls.every(url=>item.pages?.includes(url)||new URL(url).hostname==='shangyan-livod-cdn.cmsrict.com'||
      (guovinVerified.get(url)===item.name&&item.origins?.[url]?.source==='Guovin/iptv-api')||
      (item.name==='广东卫视'&&url==='https://h5cdn3.kylintv.tv/live/gdtvhd_iphone.m3u8'&&item.origins?.[url]?.source==='CCSH/IPTV')))
    assert.equal(item.urls.length,new Set(item.urls).size)
  }
  assert.ok(validPage('https://m.kankanews.com/live'))
  assert.ok(!validPage('https://m.kankanews.com.example.org/live'))
})

test('仅调整内置频道中两条地址都未变动的线路，不为用户订阅新增地址',()=>{
  const [a,b]=Object.entries(preferences)[0]
  const item={id:'sample.cn',name:'样例',group:'地方台',urls:[a,b]}
  const feed={...globalNews,id:'pack/cn',channels:[item]}
  assert.deepEqual(indexChannels([feed]).all[0].urls,[b,a])
  assert.deepEqual(indexChannels([{...feed,id:'personal'}]).all[0].urls,[a,b])
  assert.deepEqual(indexChannels([{...feed,channels:[{...item,urls:[a]}]}]).all[0].urls,[a])
  for(const [a,b] of Object.entries(preferences)){
    assert.notEqual(a,b)
    for(const url of [a,b])assert.match(url,/^https:\/\/[^?#]+\.m3u8$/i)
  }
})

test('实际失败优先于清单检测，允许手选，十分钟失效，成功清除故障',()=>{
  const url='https://example.org/broken.m3u8',urls=[url,'https://example.org/backup.m3u8']
  const cached=new Map([[url,{ok:true,at:Date.now()}]])
  rememberLine(url)
  rememberFailure(url,playbackIssue('error',403))
  assert.match(lineLabel(url,false,cached),/403/)
  assert.equal(playOrder(urls,cached)[0].index,1)
  assert.equal(playOrder(urls,cached,0)[0].index,0)
  assert.equal(lastFailure(url,Date.now()+600001),'')
  rememberLine(url)
  assert.equal(lastFailure(url),'')
  assert.equal(playOrder(urls,cached)[0].index,0)
})

test('检测可切换到第二个不同码率，拒绝降级、无限重试和分片下载',async()=>{
  const root='https://example.org/main.m3u8'
  const options=['http://example.org/plain.m3u8','a.m3u8','a.m3u8','b.m3u8','c.m3u8']
  const master='#EXTM3U\n'+options.map(name=>'#EXT-X-STREAM-INF:BANDWIDTH=300000\n'+name).join('\n')
  const media='#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nchunk.ts'
  for(const ok of [true,false]){
    const hits:string[]=[]
    const result=await probe(root,async base=>{
      hits.push(base)
      if(base.endsWith('a.m3u8'))throw Error('404')
      return {base,text:base===root?master:ok?media:'<html>expired</html>'}
    },new AbortController().signal)
    assert.equal(result,ok)
    assert.deepEqual(hits,[root,'https://example.org/a.m3u8','https://example.org/b.m3u8'])
  }
})

test('结束的直播和点播清单不再被误报为可用直播',async()=>{
  const url='https://example.org/stream.m3u8'
  const run=(end:string)=>probe(url,async base=>({text:'#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\n1.ts\n'+end,base}),new AbortController().signal)
  assert.equal(await run(''),true)
  assert.equal(await run('#EXT-X-ENDLIST'),false)
  assert.equal(await run('#EXT-X-PLAYLIST-TYPE:VOD'),false)
})
