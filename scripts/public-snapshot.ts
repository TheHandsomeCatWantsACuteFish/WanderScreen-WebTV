import type {Channel} from '../src/playlist'

// Only applies to files distributed with the source. A user's local subscriptions
// and the in-app refresh path can still use query strings and short-lived links.
export function publicSnapshot(channels: Channel[]): Channel[] {
  return channels.flatMap(channel => {
    const {urls, ...metadata} = channel
    if (/https?:\/\//i.test(JSON.stringify(metadata))) return []
    const safe = urls.filter(raw => {
      try {
        const link = new URL(raw)
        const path = decodeURIComponent(link.pathname)
        return link.protocol === 'https:' && !link.username && !link.password
          && !/[?#@=]/.test(raw) && !/[?#@=]|[a-zA-Z0-9_+-]{48,}/.test(path)
          && !/(^|\/)(?:token|auth|signature|password|secret|api[_-]?key)\//i.test(path)
      } catch {
        return false
      }
    })
    return safe.length ? [{...metadata,urls:safe}] : []
  })
}
