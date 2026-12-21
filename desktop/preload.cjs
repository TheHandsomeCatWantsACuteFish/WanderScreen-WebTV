const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('desktop',{
  action:name=>ipcRenderer.send('window-action',name),
  station:(url,external)=>ipcRenderer.send('station',url,external)
})
ipcRenderer.on('exit-full',()=>window.dispatchEvent(new Event('exit-full')))
