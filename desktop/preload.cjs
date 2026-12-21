const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('desktop',{
  action:name=>ipcRenderer.send('window-action',name),
  inlineStart:(id,url)=>ipcRenderer.send('inline-start',id,url),
  inlineControl:(id,cmd,value)=>ipcRenderer.send('inline-control',id,cmd,value),
  station:(url,external)=>ipcRenderer.send('station',url,external)
})
ipcRenderer.on('exit-full',()=>window.dispatchEvent(new Event('exit-full')))
ipcRenderer.on('inline-move',()=>window.dispatchEvent(new Event('broadcast-move')))
ipcRenderer.on('inline-state',(_,id,state)=>window.dispatchEvent(new CustomEvent('broadcast-state',{detail:{id,state}})))
ipcRenderer.on('inline-key',(_,key,code)=>window.dispatchEvent(new KeyboardEvent('keydown',{key,code,bubbles:true})))
