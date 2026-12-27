import type {Item} from './global'
import type {Results} from './health'
import {allUnavailable} from './weekly'
import {normalizeText,searchMatch,searchTerms} from './tuning'

const cnNumbers=['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七']
function channelName(text:string){
  return normalizeText(text).replace(/(?:cctv|中央|央视|央) *(十[一二三四五六七]?|[一二三四五六七八九]|\d+)(?: *套| *台)? *(plus|\+)?/g,
    (_,n:string,plus:string)=>'cctv'+(Number(n)||cnNumbers.indexOf(n))+(plus?'+':'')+' ').trim()
}

// An index rebuild creates new items. Cache normalized names only while the
// associated item is reachable, so typing doesn't re-normalize every title.
const names=new WeakMap<Item,{title:string;compact:string}>()
function searchableName(item:Item){
  let cached=names.get(item)
  if(!cached){
    const title=channelName(item.name)
    cached={title,compact:title.replaceAll(' ','')}
    names.set(item,cached)
  }
  return cached
}

// Match the station name before descriptive tags. Keep the original list
// order inside each tier so an empty query never reorders recent stations.
export function searchChannels(items:Item[],query:string){
  const name=channelName(query)
  if(!name)return items
  const terms=searchTerms(name)
  const exact:Item[]=[],prefix:Item[]=[],others:Item[]=[]
  const plain=name.replaceAll(' ','')
  const number=/^#?\d+$/.test(name)?Number(name.replace('#','')):0
  const channelNumber=terms.find(t=>/^#\d+$/.test(t))
  const required=channelNumber?Number(channelNumber.slice(1)):undefined
  const cctv=terms.find(t=>/^cctv\d+\+?$/.test(t))
  for(const item of items){
    if(required!==undefined&&item.number!==required)continue
    const {title,compact}=searchableName(item)
    if(number===item.number||compact===plain){exact.push(item);continue}
    if(cctv&&!title.split(' ').includes(cctv))continue
    if(compact.startsWith(plain)){prefix.push(item);continue}
    if(compact.includes(plain)||searchMatch(item.indexText+' '+title,item.number,terms))others.push(item)
  }
  return [...exact,...prefix,...others]
}

// Limit sequential channel changes to the active list. A user may always
// manually open a red channel to retry it, even if the skip option is enabled.
export function nextChannel(items:Item[],from:number,delta:number,skip:boolean,results?:Results){
  for(let step=1;step<=items.length;step++){
    const index=((from+delta*step)%items.length+items.length)%items.length
    const c=items[index]
    if(c.urls.length&&!(skip&&allUnavailable(c,results)))return index
  }
  return -1
}
