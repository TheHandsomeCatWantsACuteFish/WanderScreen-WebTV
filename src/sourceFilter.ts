import {personalSource} from './global'
import {webUrl,type Source} from './playlist'

export const sourceModes={all:'全部',personal:'个人',retry:'待重试',disabled:'已停用'}
export type SourceMode=keyof typeof sourceModes
export const modes=Object.keys(sourceModes) as SourceMode[]
export const needsRetry=(s:Source)=>!!(s.url&&!s.disabled&&(s.error||s.pendingInputs?.length))

const fold=(v:string)=>v.normalize('NFKC').toLowerCase()
const names=new WeakMap<Source,string>()
function searchText(source:Source){
  let text=names.get(source)
  if(text===undefined){
    // Source records are replaced on edit. Never index paths or signed query parameters.
    const url=webUrl(source.url)
    text=fold(source.name)+'\n'+(url?new URL(url).hostname:'')
    names.set(source,text)
  }
  return text
}

export function filterSources(list:Source[],mode:SourceMode,query:string){
  const term=fold(query.trim())
  if(mode==='all'&&!term)return list
  return list.filter(source=>{
    if(mode==='personal'&&!personalSource(source.id))return false
    if(mode==='disabled'&&!source.disabled)return false
    if(mode==='retry'&&!needsRetry(source))return false
    return !term||searchText(source).includes(term)
  })
}
