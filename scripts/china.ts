import {readFileSync,writeFileSync} from 'node:fs'
import {chinaFeeds,parseChina} from '../src/mainland'
import {publicSnapshot} from './public-snapshot'
const files=process.argv.slice(2)
if(files.length!==chinaFeeds.length)throw Error('tsx scripts/china.ts <ralph2009/live> <vbskycn/iptv4> <Guovin/result>')
const snapshot=Object.fromEntries(chinaFeeds.map((feed,i)=>{
  const rows=publicSnapshot(parseChina(readFileSync(files[i],'utf8'),feed.id))
  console.log(feed.name,rows.length)
  return [feed.id,rows]
}))
writeFileSync('public/mainland.json',JSON.stringify(snapshot))
