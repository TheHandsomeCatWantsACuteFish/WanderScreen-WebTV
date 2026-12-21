import excluded from './excluded-ids.json'
import type {Channel} from './playlist'

const blocked=new Set(excluded)
export const nations=['cn','us','uk','jp','kr','fr','de','ca','au','sg','ie','at','kp','nz','it']
export const regions=[...nations,'hk','mo','tw']
export const inScope=(code:string)=>code==='unknown'||regions.includes(code)
export const liteDescription='中国（含中国香港、中国澳门、中国台湾）、美国、英国、日本、韩国、法国、德国、加拿大、澳大利亚、新加坡、爱尔兰、奥地利、朝鲜、新西兰、意大利和未标注频道'
export function religious(ch:Pick<Channel,'id'|'group'|'groups'>){
  if(blocked.has(ch.id.split('@')[0].toLowerCase()))return true
  return [ch.group,...(ch.groups||[])].some(group=>
    /宗教|종교|\b(?:religious|religion|religions|faith|religione|religieux|religiöse|religión|religião)\b/i.test(group))
}
const aliases:Record<string,string>={
  'joaxdtv.jp':'nippontv.jp@joaxdtv','joexdtv.jp':'tvasahi.jp@joexdtv',
  'jotxdtv.jp':'tvtokyo.jp@jotxdtv','jocxdtv.jp':'fujitv.jp@jocxdtv',
  'kctv.kp':'koreancentraltelevision.kp','ryongnamsantv.kp':'ryongnamsantelevision.kp',
  'abcnews.us':'abcnewslive.us','bbcnews.uk@ukhd':'bbcnews.uk','dw.de@english':'dwenglish.de',
  'heartlandeastern.us':'heartland.us@eastern','retrotveast.us':'retrotv.us@east',
  'qvcstyleuk.uk':'qvcstyle.uk','rete.4.it':'rete4.it','la7.hd.it':'la7.it',
  "italy|tele liberta' hd":'teleliberta.it','italy|tvl (tv libera pistoia)':'tvl.it'
}
export function channelKey(id:string){
  const key=id.toLowerCase().replace(/@(sd|hd|fhd|uhd|4k|8k|[0-9]{3,4}p)$/i,'')
  return Object.prototype.hasOwnProperty.call(aliases,key)?aliases[key]:key
}
