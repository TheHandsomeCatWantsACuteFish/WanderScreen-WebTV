import {readFileSync, writeFileSync} from 'node:fs'
import {globalFeeds,parseGlobal,indexChannels,countryOptions} from '../src/global'
import {preset,directory} from '../src/catalog'
import {globalNews} from '../src/world'
import {publicSnapshot} from './public-snapshot'
const [, ,index,free]=process.argv
if(!index||!free)throw Error('tsx scripts/snapshot.ts <IPTV-org index.m3u> <Free-TV playlist.m3u8>')
const feeds=globalFeeds.map((feed,i)=>({...feed,updated:0,
  channels:publicSnapshot(parseGlobal(readFileSync([index,free][i],'utf8'),feed.url))}))
const {all}=indexChannels([{id:'public',name:'公共频道',url:directory,updated:0,channels:preset},globalNews,...feeds])
console.log(feeds.map(f=>[f.name,f.channels.length]),all.length,countryOptions(all).length)
for(const code of ['cn','hk','mo','tw','us','uk','unknown']){
 const rows=all.filter(c=>c.region===code)
 console.log(code,rows.length,rows.filter(c=>c.categories.includes('新闻')).length)
}
console.log([...new Set(all.flatMap(x=>x.categories))])
writeFileSync('public/channels.json',JSON.stringify(Object.fromEntries(feeds.map(f=>[f.id,f.channels]))))
