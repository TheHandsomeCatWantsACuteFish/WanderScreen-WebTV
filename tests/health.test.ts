import {test} from 'node:test'
import assert from 'node:assert/strict'
import {batch,batchSize,check,lines,probe,type Results} from '../src/health'

const url='https://example.org/main.m3u8'
const media='#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6.0,\npart.ts'
const master='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=123000\n../video/low.m3u8'
const signal=new AbortController().signal

test('HLS health follows one variant relative to the redirected manifest, never a segment',async()=>{
  const hits:string[]=[]
  const ok=await probe(url,async address=>{
    hits.push(address)
    return address===url?{text:master,base:'https://cdn.example.org/redirect/path/master.m3u8'}:{text:media,base:address}
  },signal)
  assert.ok(ok)
  assert.deepEqual(hits,[url,'https://cdn.example.org/redirect/video/low.m3u8'])
})

test('HTML, station lists, empty playlists, invalid variants and loops are not healthy',async()=>{
  for(const text of ['<html>denied</html>','#EXTM3U\n#EXTINF:-1,TV\nstation.m3u8',
    '#EXTM3U\n#EXT-X-TARGETDURATION:4',master,master.replace('../video/low.m3u8','file:///private'),
    master.replace('../video/low.m3u8','http://other.invalid/low.m3u8')]){
    let calls=0
    assert.equal(await probe(url,async base=>{calls++;return {base,text}},signal),false)
    assert.ok(calls<=2)
  }
})

test('only distinct M3U8 paths qualify, oldest checks rotate behind unseen URLs',()=>{
  assert.deepEqual(lines({id:'test',name:'test',updated:0,url:'',channels:[
    {id:'a',name:'one',group:'',urls:[url,url,'https://example.org/movie.mp4?file=x.m3u8']},
    {id:'b',name:'two',group:'',urls:[url+'?track=1','file:///bad.m3u8']}
  ]}),[url,url+'?track=1'])
  const entries=Array.from({length:batchSize+5},(_,i)=>url+'?n='+i)
  const results:Results=new Map([[entries[0],{ok:false,at:2}],[entries[1],{ok:true,at:1}]])
  assert.deepEqual(batch(entries,results),entries.slice(2,2+batchSize))
  assert.deepEqual(batch(entries.slice(0,3),results,1,3000),[entries[2]])
  assert.deepEqual(batch(entries.slice(0,3),results,1,3600002),[entries[2],entries[1],entries[0]])
})

test('a timeout or failure cannot stop the rest of a batch, concurrency is bounded',async()=>{
  let active=0,peak=0
  const results=await check(['one','two','three','four'],async key=>{
    peak=Math.max(peak,++active)
    await new Promise(resolve=>setTimeout(resolve,5))
    active--
    if(key==='two')throw Error('timeout')
    return {text:media,base:url}
  },signal,()=>{})
  assert.equal(peak,2)
  assert.equal(results.size,4)
  assert.equal(results.get('two')?.ok,false)
  assert.equal(results.get('four')?.ok,true)
})

test('cancelled requests are not reported as broken lines',async()=>{
  const controller=new AbortController()
  const results=await check([url],async base=>{controller.abort();return {text:'',base}},controller.signal,()=>{})
  assert.equal(results.size,0)
})
