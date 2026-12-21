// WebView storage can lag behind a process exit. Read the previous browser
// value on first upgrade and keep a small, app-private copy on Android.
// Only the bundled UI receives this bridge. Station WebViews never do.
const cache=new Map<string,string>()

export function preference(key:string){
  const bridge=typeof window==='undefined'?undefined:window.Xiaoju
  if(bridge?.readPreference){
    const saved=cache.get(key)
    if(saved!==undefined)return saved
    try{
      const value=bridge.readPreference(key)
      if(typeof value==='string'){cache.set(key,value);return value}
    }catch{/* Older builds can still use DOM storage. */}
  }
  try{return localStorage.getItem(key)}catch{return null}
}

export function storePreference(key:string,value:string){
  const bridge=typeof window==='undefined'?undefined:window.Xiaoju
  if(bridge?.writePreference&&cache.get(key)!==value){
    try{if(bridge.writePreference(key,value))cache.set(key,value)
      else cache.delete(key)
    }catch{cache.delete(key)}
  }
  try{localStorage.setItem(key,value)}catch{/* Keep playback available if storage is full. */}
}
