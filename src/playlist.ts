import {religious} from './scope'
export interface Channel { id: string; name: string; group: string; urls: string[]; code?: string; art?: number; country?:string; groups?:string[]; website?:string; pages?:string[]; provider?:string }
export interface Source {
  lineUpdates?:Record<string,{url:string;at:number}>
  // Keys from the built-in region catalogue, never arbitrary download URLs.
  pendingInputs?:string[]
  partial?:boolean
  id: string; name: string; url: string; channels: Channel[]; updated: number
  attempted?: number; error?: string; failures?: number; disabled?: boolean; via?:string
}

export function webUrl(raw:string, base?:string) {
  try {
    if (!raw.trim() || raw.length>4096 || /[\u0000-\u001F]/.test(raw)) return ''
    const link = new URL(raw.trim(),base || undefined)
    return /^https?:$/.test(link.protocol) && !link.username && !link.password ? link.href : ''
  } catch { return '' }
}

// Treat an HLS URL as a single station only when its response actually
// contains a variant, segment or low-latency part. Never fetch the media.
function hasMediaAddress(input:string,base:string){
  let expecting=false
  for(const row of input.split(/\r?\n/)){
    const line=row.trim()
    if(!line)continue
    if(/^#EXT-X-PART:/i.test(line)){
      const part=line.match(/(?:[:,])\s*URI="([^"]+)"/i)?.[1]
      if(part&&!/[<>]/.test(part)&&webUrl(part,base))return true
    }
    if(/^#(?:EXT-X-STREAM-INF|EXTINF):/i.test(line))expecting=true
    if(line.startsWith('#'))continue
    if(expecting&&!/[<>]/.test(line)&&webUrl(line,base))return true
    expecting=false
  }
  return false
}

export function parse(text:string, base='', title='直播频道',limit=12000): Channel[] {
  const input = text.trim()
  if (!input || /^</.test(input) || input.includes('\0')) return []
  // HLS media and master manifests describe a single channel, never import segments as channels.
  if (/^#EXTM3U/i.test(input) && /^#EXT-X-(?:TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE|PART):/im.test(input)) {
    return webUrl(base)&&hasMediaAddress(input,base) ? [{id:'direct', name:title, group:'直播', urls:[base]}] : []
  }
  const result = new Map<string,Channel>()
  const excluded = new Set<string>()
  let info: {name:string, id:string, group:string, country?:string}|undefined
  let category = '其他'
  function add(name:string, group:string, id:string, raw:string, country?:string) {
    const url = webUrl(raw.trim(),base)
    if (!url || !name.trim()) return
    name=name.trim().slice(0,100)
    group=group.trim().slice(0,200)||'其他'
    const key = id.trim().slice(0,160) || [group,name].join('|')
    if(religious({id:key,group})){excluded.add(key);result.delete(key);return}
    if(excluded.has(key))return
    const channel:Channel = result.get(key) || {id:key,name,group,urls:[]}
    if(country)channel.country=country.trim().slice(0,64)
    if(!channel.urls.includes(url) && channel.urls.length<12) channel.urls.push(url)
    result.set(key,channel)
    if(result.size>limit) throw Error('单个电视源最多支持 '+limit+' 个频道')
  }
  for(const raw of input.split(/\r\n?|\n/)){
    const line=raw.trim()
    if(!line || line.length>16384) continue
    if(/^#EXTINF:/i.test(line)){
      const attrs:Record<string,string>=Object.create(null)
      const meta = line.replace(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/g,
        (_,key,a,b,c)=>{attrs[key.toLowerCase()]=a??b??c;return ''})
      info={name:(meta.includes(',')?meta.slice(meta.indexOf(',')+1).trim():'')||attrs['tvg-name']||'',
        group:attrs['group-title']||category, id:attrs['tvg-id']||'',country:attrs['tvg-country']||attrs['country']}
    }else if(/^#EXTGRP:/i.test(line) && info) info.group=line.slice(8).trim()
    else if(line.startsWith('#')) continue
    else if(info){
      add(info.name,info.group,info.id,line,info.country)
      info=undefined
    }else if(line.includes(',')){
      const at=line.indexOf(','), name=line.slice(0,at).trim(), rawURL=line.slice(at+1).trim()
      if(/^#genre#$/i.test(rawURL)) category=name
      else if(/^https?:\/\//i.test(rawURL)){
        for (const part of rawURL.split(/#(?=https?:\/\/)/i)) add(name,category,'',part)
      }
    }else if(/^https?:\/\//i.test(line)){
      add('频道 '+(result.size+1),category,'',line)
    }
  }
  return [...result.values()]
}

export function due(s:Source, hours:number, now=Date.now()){
  if(!hours || !s.url || s.disabled) return false
  // A failed manual retry of missing inputs must not trigger an early
  // automatic download of the entire region, including successful inputs.
  if (s.error && s.attempted && !s.pendingInputs?.length) {
    const retry=Math.min(3600, 60 * Math.pow(2,Math.min(6,(s.failures||1)-1)))
    return now >= s.attempted + retry*1000 || s.attempted>now
  }
  return !s.updated || now >= s.updated + hours*3600000 || s.updated>now
}

export function accept(s:Source, channels:Channel[], now=Date.now()):Source{
  channels=channels.filter(ch=>!religious(ch))
  if(!channels.length) throw Error('没有有效频道，请检查清单格式')
  if(s.channels.length>=5 && channels.length<s.channels.length/2) throw Error('频道数减少过半，已保留旧版')
  return {...s, channels,updated:now,attempted:now,failures:0,error:undefined}
}

export function rejected(s:Source,message:string, now=Date.now()):Source {
  return {...s, error:message,attempted:now,failures:(s.failures||0)+1}
}

export function decode(buf:ArrayBuffer) {
  try {return new TextDecoder('utf-8',{fatal:true}).decode(buf)}
  catch {return new TextDecoder('gb18030').decode(buf)}
}
