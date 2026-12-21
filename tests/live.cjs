const {_electron}=require('playwright-core');
const path=require('node:path');
(async()=>{
const exe=process.argv[2]
const app=await _electron.launch({...(exe?{executablePath:path.resolve(exe)}:{}),args:[exe?'--user-data-dir='+path.resolve('.tools/live-'+process.pid):'.','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding'],env:{...process.env,XIAOJU_TEST:'1'}})
try{
const win=await app.firstWindow()
await win.locator('.channel').first().waitFor()
await win.waitForFunction(()=>!document.querySelector('.sourceOpen .spin'),undefined,{timeout:45000})
const mainland=process.env.MAINLAND_LIVE==='1'
for(const [id,expected] of (mainland?[['cn-official',50]]:[['public',12],['world-news',17]])){
await win.getByLabel('按电视源筛选').selectOption(id)
const names=await win.locator('.channel .name').allTextContents()
if(names.length!==expected)throw Error('Unexpected number of presets in '+id+' '+names.length)
for(let i=0;i<names.length;i++){
 const row=win.locator('.channel').nth(i)
 const name=await row.locator('.name').textContent()
 if(name!==names[i])throw Error('Channel list changed during playback verification')
 if(await row.locator('.webBadge').count())continue
 await row.evaluate(x=>x.click())
 const t=Date.now()
 await win.waitForTimeout(650)
 const result=await win.waitForFunction(()=>{
   const v=document.querySelector('video')
   if(document.querySelector('.problem'))return 'error'
   return v.videoWidth>0 && !v.paused && v.getVideoPlaybackQuality().totalVideoFrames>=5
     ? [v.videoWidth,v.videoHeight,v.getVideoPlaybackQuality().totalVideoFrames] : false
 },undefined,{timeout:20000,polling:250}).then(h=>h.jsonValue()).catch(()=> 'timeout')
 if(!Array.isArray(result))process.exitCode=1
 console.log(name,result,Date.now()-t)
}
}
}finally{await app.close()}
})()
