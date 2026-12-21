const {app, BrowserWindow, protocol, net, session, ipcMain} = require('electron')
const path = require('node:path')
const {pathToFileURL} = require('node:url')

const origin = 'xiaoju://local'
const ui = path.join(__dirname,'../dist')
const testing = !app.isPackaged && process.env.XIAOJU_TEST === '1'
if(testing) app.setPath('userData',path.resolve('.tools/test-profile-'+process.pid))
// Use the original profile and origin so in-place upgrades retain IndexedDB and preferences.
else if(!app.commandLine.hasSwitch('user-data-dir')){
  const legacy=path.join(app.getPath('appData'),'小橘电视')
  if(require('node:fs').existsSync(legacy)) app.setPath('userData',legacy)
}
protocol.registerSchemesAsPrivileged([{scheme:'xiaoju',privileges:{
  standard:true,secure:true,supportFetchAPI:true,corsEnabled:true
}}])

app.whenReady().then(()=>{
  protocol.handle('xiaoju', request=>{
    const u=new URL(request.url)
    const p=decodeURIComponent(u.pathname)
    if(u.host!=='local'|| !/^\/(?:assets\/)?[A-Za-z0-9_.-]+$/.test(p) || p.includes('..'))
      return new Response('',{status:404})
    return net.fetch(pathToFileURL(path.join(ui,p)).href)
  })
  const network=session.defaultSession
  network.setPermissionRequestHandler((_wc,_type,answer)=>answer(false))
  network.setPermissionCheckHandler(()=>false)
  // Allow the bundled, sandboxed UI to read public HLS resources, without cookies.
  const filter={urls:['http://*/*','https://*/*']}
  // Chromium serializes a cross-site redirect's origin as "null". Match only
  // requests made by our own top-level UI and discard state on completion.
  const redirected=new Set()
  network.webRequest.onCompleted(filter,req=>redirected.delete(req.id))
  network.webRequest.onErrorOccurred(filter,req=>redirected.delete(req.id))
  network.webRequest.onBeforeSendHeaders(filter,(req,done)=>{
    const headers=req.requestHeaders
    if((headers.Origin||headers.origin)==='null' && req.frame?.url?.startsWith(origin+'/')) redirected.add(req.id)
    for(const key of Object.keys(headers)){
      if(/^(cookie|authorization|referer)$/i.test(key)) delete headers[key]
    }
    done({requestHeaders:headers})
  })
  network.webRequest.onHeadersReceived(filter,(req,done)=>{
    const headers=req.responseHeaders || {}
    for(const key of Object.keys(headers)){
      if(/^(access-control-allow-|set-cookie|access-control-expose-headers)/i.test(key)) delete headers[key]
    }
    headers['Access-Control-Allow-Origin']=[redirected.has(req.id)?'null':origin]
    headers['Access-Control-Allow-Headers']=['Range, Cache-Control, If-Modified-Since']
    headers['Access-Control-Allow-Methods']=['GET, HEAD, OPTIONS']
    headers['Access-Control-Expose-Headers']=['Content-Length, Content-Range']
    done({responseHeaders:headers})
  })

  const win=new BrowserWindow({
    width:1300,height:880,minWidth:915,minHeight:600,frame:false,show:false,
    backgroundColor:'#0e141f',title:app.getLocale().startsWith('zh')?'此时天涯-webTV':'WanderScreen-WebTV',icon:path.join(__dirname,'icon.ico'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,
      sandbox:true,nodeIntegration:false,webSecurity:true,devTools:!app.isPackaged,backgroundThrottling:!testing}
  })
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  // The OS uses the localized full name. The renderer always uses the short Chinese name.
  win.on('page-title-updated',event=>event.preventDefault())
  win.webContents.on('will-navigate',event=>event.preventDefault())
  win.webContents.on('will-attach-webview',event=>event.preventDefault())
  win.setMenu(null)
  require('./broadcast.cjs')(win,ui,origin)
  // Official players have their own temporary session, no preload, and no app bridge.
  let station=null
  ipcMain.on('station',(event,url,external)=>{
    if(event.senderFrame!==win.webContents.mainFrame||!event.senderFrame.url.startsWith(origin+'/'))return
    if(typeof url!=='string'||!/^https:\/\/(?:tv\.cctv\.com\/live\/cctv(?:\d{1,2}|5plus|child|jilu)\/|www\.yangshipin\.cn\/tv\/home\?pid=\d{9})$/.test(url))return
    if(station&&!station.isDestroyed())station.close()
    if(external===true){if(!testing)require('electron').shell.openExternal(url);return}
    const scope=session.fromPartition('official-broadcasts')
    scope.setPermissionRequestHandler((_web,_name,answer)=>answer(false))
    scope.setPermissionCheckHandler(()=>false)
    const child=new BrowserWindow({parent:win,width:1160,height:800,show:!testing,
      title:url.includes('cctv.com')?'央视网 · 官方直播':'央视频 · 官方直播',
      webPreferences:{session:scope,contextIsolation:true,sandbox:true,nodeIntegration:false,
        webSecurity:true,devTools:false,webviewTag:false}})
    station=child
    child.setMenu(null)
    child.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    const restrict=(event,target)=>{
      let allowed=false
      try{const u=new URL(target);allowed=u.protocol==='https:'&&/(^|\.)(cctv\.com|yangshipin\.cn)$/.test(u.hostname)}catch{}
      if(!allowed)event.preventDefault()
    }
    child.webContents.on('will-navigate',restrict)
    child.webContents.on('will-redirect',(e,to,_inPage,main)=>{if(main)restrict(e,to)})
    child.webContents.on('before-input-event',(_,input)=>{
      if(input.key==='Escape'&&input.type==='keyDown'&&!child.isFullScreen())child.close()
    })
    child.loadURL(url).catch(()=>{
      if(!child.isDestroyed())child.loadURL('data:text/plain;charset=utf-8,'+encodeURIComponent('官网暂时无法连接，请关闭此窗口，在播放器中选择“浏览器打开”。')).catch(()=>{})
    })
  })
  ipcMain.on('window-action',(event,key)=>{
    if(event.senderFrame!==win.webContents.mainFrame || !event.senderFrame.url.startsWith(origin+'/')) return
    if(key==='minimize') win.minimize()
    if(key==='maximize') win.isMaximized()?win.unmaximize():win.maximize()
    if(key==='close') win.close()
    if(key==='full') win.setFullScreen(true)
    if(key==='exitFull') win.setFullScreen(false)
  })
  win.on('leave-full-screen',()=>win.webContents.send('exit-full'))
  win.once('ready-to-show',()=>{if(!testing) win.show()})
  win.loadURL(origin+'/index.html')
})
app.on('window-all-closed',()=>app.quit())
