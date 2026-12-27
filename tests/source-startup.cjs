// Keep the click budget independent of diagnostics. Page times start at navigation,
// driver times at Electron's firstWindow. No form data or URLs are collected.
module.exports=async function openSources(win,elapsed){
  const open=win.locator('.sourceOpen')
  const observation=win.evaluate(()=>{
    const times=window.sourceTiming={observed:Math.round(performance.now())}
    const mark=name=>{times[name]??=Math.round(performance.now())}
    function inspect(){
      const button=document.querySelector('.sourceOpen')
      if(!button||times.mounted!==undefined)return
      mark('mounted')
      button.addEventListener('pointerdown',()=>mark('pointer'),{once:true})
      button.addEventListener('click',()=>mark('click'),{once:true})
      requestAnimationFrame(()=>{
        const rect=button.getBoundingClientRect()
        const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
        if(hit&&button.contains(hit))mark('hitTest')
        requestAnimationFrame(()=>mark('nextFrame'))
      })
      observer.disconnect()
    }
    const observer=new MutationObserver(inspect)
    observer.observe(document,{childList:true,subtree:true})
    inspect()
  }).catch(()=>{})
  try{
    await Promise.all([
      open.waitFor({state:'visible'}).then(()=>console.log('Sources visible from first window (ms)',elapsed())),
      open.click().then(()=>console.log('First click from first window (ms)',elapsed()))
    ])
    await win.getByLabel('电视源名称',{exact:true}).waitFor()
    console.log('Source form visible from first window (ms)',elapsed())
  }finally{
    await observation
    console.log('Renderer from navigation (ms)',await win.evaluate(()=>window.sourceTiming).catch(()=>undefined))
  }
}

if(require.main===module){
  const {_electron}=require('playwright-core')
  async function check(){
    const app=await _electron.launch({args:['.','--mute-audio'],env:{...process.env,XIAOJU_TEST:'1'}})
    try{
      const win=await app.firstWindow()
      const start=performance.now()
      win.setDefaultTimeout(9000)
      await module.exports(win,()=>Math.round(performance.now()-start))
    }finally{await app.close()}
  }
  check().catch(error=>{console.error(error);process.exitCode=1})
}
