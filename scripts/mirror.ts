import {feedList,matchUpdates} from '../src/provenance'
/**
 * Refresh an operator-owned static directory. This script never uploads files,
 * publishes a server, or reads client preferences and personal subscriptions.
 */
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {directory,curated} from '../src/catalog'
import {globalFeeds,indexURL,parseGlobal} from '../src/global'
import {chinaFeeds,parseChina,isChinaFeed} from '../src/mainland'
import {guovinFeed} from '../src/guovin'
import {newsURL,worldId,freeURL,options,compatible} from '../src/world'
import {defaultDelivery,delivered,resourcePath} from '../src/delivery'
import {decode,parse} from '../src/playlist'

async function refresh(){
  const [, ,target,...additional]=process.argv
  if(!target)throw Error('Usage: npx tsx scripts/mirror.ts <output-directory> [countries/us] [languages/zho]')
  const extra=[...options('countries'),...options('languages')]
  const jobs=[{id:'public',url:directory},{id:worldId,url:newsURL},...globalFeeds,...chinaFeeds,
    ...feedList.map(f=>({id:'pack/'+f.region,url:f.url}))]
  for(const code of additional){
    const entry=extra.find(r=>r.id==='directory/'+code)
    if(!entry)throw Error('Unknown directory '+code)
    jobs.push(entry)
  }
  const seen=new Set<string>()
  for(const job of jobs){
    const url=job.url
    if(seen.has(url))continue
    seen.add(url)
    const dest=resolve(target,resourcePath(url)!)
    function count(text:string){
      const backups=feedList.filter(f=>f.url===url)
      if(backups.length)return backups.reduce((n,f)=>n+Object.keys(matchUpdates(f.key,text)).length,0)
      if(job.id==='public')return curated(parse(text,url)).length
      if(isChinaFeed(job.id))return parseChina(text,job.id).length
      if(url===newsURL){
        const news=parse(text,url)
        return news.some(c=>c.id==='ABCNewsLive.us@SD'||c.id==='NBCNewsNOW.us@SD')?news.length:0
      }
      if(url===indexURL||url===freeURL)return parseGlobal(text,url).length
      return compatible(parse(text,url)).length
    }
    try{
      const previous=existsSync(dest)?count(readFileSync(dest,'utf8')):0
      // Do not publish the frozen Git archive under the Pages mirror path.
      const delivery=job.id===guovinFeed.id?{...defaultDelivery,mode:'origin' as const}:defaultDelivery
      const res=await delivered({...job,channels:[],updated:0,name:job.id},url,delivery,
        async (address)=>{
          const body=execFileSync('curl',['--fail','--silent','--show-error','--location','--proto','=https',
            '--max-redirs','4','--max-filesize','4194304','--max-time','45',address],{maxBuffer:4194304,windowsHide:true})
          return {text:decode(Uint8Array.from(body).buffer),base:address}
        },text=>{
          const size=count(text)
          if(!size||(previous>=5&&size<previous/2)||(job.id==='public'&&size<6))throw Error('Incomplete listing')
          return {text,size}
        })
      mkdirSync(dirname(dest),{recursive:true})
      const tmp=dest+'.'+process.pid+'.tmp'
      writeFileSync(tmp,res.data.text,{flag:'wx'})
      renameSync(tmp,dest)
      console.log(job.id,res.data.size,res.host)
    }catch(err){
      process.exitCode=1
      console.error(job.id,(err as Error).message)
    }
  }
}
refresh().catch(e=>{console.error(e.message);process.exitCode=1})
