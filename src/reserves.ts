import type {Channel} from './playlist'
import records from './reserves.json'

// Match complete directory IDs including the regional feed suffix. Never
// infer equivalence from a translated title or a station's parent network.
const routes=new Map(records.map(row=>[row.region+'|'+row.id,row]))
export function addReserves(item:Channel & {region:string;aliases:string[]}){
  let match=routes.get(item.region+'|'+item.id)
  if(!match&&item.aliases.length>1){
    for(const alias of item.aliases){
      const [,id]=JSON.parse(alias)
      match=routes.get(item.region+'|'+id)
      if(match)break
    }
  }
  if(!match)return
  const {previous,lines}=match
  // A newly published address gets its normal priority. Move only the
  // specific endpoints that failed in the audit below the reviewed options.
  const unchanged=item.urls.filter(u=>previous.includes(u))
  const fresh=item.urls.filter(u=>!previous.includes(u))
  const pages=lines.filter(u=>u.startsWith('https://www.tdm.com.mo/zh-hant/live?'))
  if(pages.length)item.pages=[...new Set([...(item.pages||[]),...pages])]
  item.urls=[...new Set([...fresh,...lines,...unchanged])]
}
