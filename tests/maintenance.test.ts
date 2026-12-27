import {test} from 'node:test'
import assert from 'node:assert/strict'
import {countryUpdates} from '../src/maintenance'
import {editions,webFeed} from '../src/regional'
import {chinaFeeds} from '../src/mainland'
import type {Source} from '../src/playlist'

const feeds:Source[]=[...editions,...chinaFeeds,webFeed,
  ...['public','world-news','global-index','global-free','personal-123','directory/languages/eng']
    .map(id=>({id,name:id,url:'https://example.org/'+id}))
].map(s=>({...s,updated:0,channels:[]}))

test('按国家更新只选对应的清单，跳过停用源和全球清单',()=>{
  const list=feeds.map(s=>s.id==='pack/jp'?{...s,disabled:true}:s)
  const {ids,extra}=countryUpdates(list,new Set(['us','uk','jp','es']),true)
  assert.deepEqual([...ids],['pack/us','pack/uk'])
  assert.deepEqual(extra,[])
  assert.equal(countryUpdates(list,new Set(),true).ids.size,0)
})
test('中国包括大陆、港澳台清单和国内专用源',()=>{
  const {ids}=countryUpdates(feeds,new Set(['cn']),true)
  assert.deepEqual(ids,new Set(['pack/cn','pack/hk','pack/mo','pack/tw','public',webFeed.id,...chinaFeeds.map(s=>s.id)]))
})
test('完整模式只补充选中国家的独立清单，不重新启用已停用的清单',()=>{
  const countries=new Set(['es','uk'])
  const {extra,ids}=countryUpdates(feeds,countries,false)
  assert.deepEqual([...ids],['pack/uk','directory/countries/es'])
  assert.equal(extra[0].url,'https://iptv-org.github.io/iptv/countries/es.m3u')
  const next=countryUpdates([...feeds,{...extra[0],disabled:true}],countries,false)
  assert.deepEqual([...next.ids],['pack/uk'])
  assert.equal(next.extra.length,0)
})
