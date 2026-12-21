import type {Channel} from '../src/playlist'
import {religious} from '../src/scope'
import {bbcProfile} from '../src/supplements'

// Only applies to files distributed with the source. A user's local subscriptions
// and the in-app refresh path can still use query strings and short-lived links.
export function publicSnapshot(channels: Channel[]): Channel[] {
  return channels.flatMap(channel => {
    if(religious(channel))return []
    const {urls, ...metadata} = channel
    if (/https?:\/\//i.test(JSON.stringify(metadata))) return []
    const safe = urls.filter(raw => {
      if(channel.provider==='doubo'&&channel.country==='uk'&&channel.id==='BBCNews.uk'&&bbcProfile(raw))return true
      try {
        const link = new URL(raw)
        const path = decodeURIComponent(link.pathname)
        // Public Amagi channel slugs contain multiple words separated by hyphens.
        // Keep the opaque-component limit on every other path, even on this CDN.
        const named = ['checked','doubo','japan','usa1','usa2'].includes(channel.provider||'') &&
          link.hostname.endsWith('.amagi.tv') &&
          /^\/(?:ts-[a-z0-9-]{1,14}\/)?(?:playlist|linear)\/amg\d{5}(?:-[a-z0-9]{1,26}){2,9}\/playlist\.m3u8$/.test(path)
        return link.protocol === 'https:' && !link.username && !link.password
          && !/[?#@=]/.test(raw+path) && (named||!/[a-zA-Z0-9_+-]{48,}/.test(path))
          && !/(^|\/)(?:token|auth|signature|password|secret|api[_-]?key)\//i.test(path)
      } catch {
        return false
      }
    })
    return safe.length ? [{...metadata,urls:safe}] : []
  })
}
