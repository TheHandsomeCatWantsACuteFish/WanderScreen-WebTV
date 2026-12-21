const {WebContentsView,ipcMain,session}=require('electron')
const fs=require('node:fs')
const path=require('node:path')

module.exports=function attachBroadcaster(win,ui,origin){
  const hosts=new Set(JSON.parse(fs.readFileSync(path.join(ui,'broadcast-hosts.json'),'utf8')))
  const statusScript=fs.readFileSync(path.join(ui,'station.js'),'utf8')
  const partition=session.fromPartition('inline-broadcast')
  partition.setPermissionRequestHandler((_w,_type,answer)=>answer(false))
  partition.setPermissionCheckHandler(()=>false)
  partition.on('will-download',event=>event.preventDefault())
  function allowed(url){
    try{
      const u=new URL(url)
      return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&hosts.has(u.hostname)
    }catch{return false}
  }
  let channel=null
  const dispose=()=>{
    if(!channel)return
    const {view,timer}=channel
    channel=null
    clearTimeout(timer)
    if(!win.isDestroyed())win.contentView.removeChildView(view)
    if(!view.webContents.isDestroyed())view.webContents.close()
  }
  win.once('closed',dispose)
  win.webContents.on('did-start-navigation',(_e,_to,inPage,main)=>{if(main&&!inPage)dispose()})
  win.webContents.on('render-process-gone',dispose)
  const trusted=e=>!win.isDestroyed()&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url.startsWith(origin+'/')
  ipcMain.on('inline-start',(event,id,url)=>{
    if(!trusted(event)||!Number.isSafeInteger(id)||typeof url!=='string'||!allowed(url))return
    dispose()
    const view=new WebContentsView({webPreferences:{session:partition,contextIsolation:true,sandbox:true,
      nodeIntegration:false,webSecurity:true,webviewTag:false,devTools:false,autoplayPolicy:'no-user-gesture-required'}})
    const page=new URL(url)
    const choice=page.hash.startsWith('#ws-channel=')?page.hash.slice(12):''
    if(choice)page.hash=''
    const task=channel={id,view,timer:0,status:'',volume:1,fit:'contain'}
    const wc=view.webContents
    let moved=0
    wc.on('before-mouse-event',(_event,input)=>{
      if(input.type!=='mouseMove'||Date.now()-moved<300||win.isDestroyed())return
      moved=Date.now()
      win.webContents.send('inline-move')
    })
    view.setVisible(false)
    win.contentView.addChildView(view)
    wc.setWindowOpenHandler(()=>({action:'deny'}))
    wc.on('will-navigate',(e,to)=>{if(!allowed(to))e.preventDefault()})
    wc.on('will-redirect',(e,to,_same,main)=>{if(main&&!allowed(to))e.preventDefault()})
    wc.on('before-input-event',(e,input)=>{
      if(!['Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','f','F','m','M','l','L'].includes(input.key))return
      e.preventDefault()
      if(input.type==='keyDown'&&!win.isDestroyed()){
        win.webContents.focus()
        win.webContents.send('inline-key',input.key,input.code)
      }
    })
    const signal=kind=>{
      if(channel!==task||kind===task.status||!['playing','loading','paused','error','unavailable'].includes(kind))return
      task.status=kind
      win.webContents.send('inline-state',id,kind)
    }
    const poll=async()=>{
      if(channel!==task||wc.isDestroyed())return
      try{
        const config=JSON.stringify({fit:task.fit,volume:task.volume,choice})
        const state=await wc.executeJavaScript('Object.assign(window.__wanderVideo??={},'+config+');\n'+statusScript)
        signal(state)
      }catch{}
      if(channel===task)task.timer=setTimeout(poll,task.status==='playing'?1100:450)
    }
    wc.on('render-process-gone',()=>signal('error'))
    wc.once('dom-ready',poll)
    wc.loadURL(page.href).catch(err=>{if(err.code!=='ERR_ABORTED')signal('error')})
  })
  ipcMain.on('inline-control',(event,id,cmd,value)=>{
    if(!trusted(event)||!channel||id!==channel.id)return
    const {view}=channel
    const wc=view.webContents
    if(cmd==='stop')return dispose()
    if(cmd==='bounds'&&Array.isArray(value)&&value.length===4&&value.every(Number.isFinite)){
      const [left,top,w,h]=value.map(n=>Math.round(n*win.webContents.getZoomFactor()))
      const [width,height]=win.getContentSize()
      const visible=left>=0&&top>=0&&w>0&&h>0&&left+w<=width+1&&top+h<=height+1
      if(visible)view.setBounds({x:left,y:top,width:w,height:h})
      view.setVisible(visible)
    }
    if(cmd==='style'&&Array.isArray(value)){
      if(['contain','cover','fill'].includes(value[0]))channel.fit=value[0]
      if(Number.isFinite(value[1]))channel.volume=Math.min(1,Math.max(0,value[1]))
    }
    if(cmd==='pause'||cmd==='play'){
      wc.executeJavaScript('(window.__wanderVideo??={}).paused='+String(cmd==='pause')+
        ';window.__wanderVideo.element?.'+cmd+'()',true).catch(()=>{})
    }
  })
}
