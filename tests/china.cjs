const {_electron}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const app=await _electron.launch({args:['.','--mute-audio'],env:{...process.env,XIAOJU_TEST:'1'}})
 try{
  const page=await app.firstWindow()
  page.setDefaultTimeout(18000)
  await page.locator('.channel').first().waitFor()
  await page.waitForFunction(()=>!document.querySelector('.sourceOpen .spin'),undefined,{timeout:120000})
  const field=name=>page.getByLabel(name,{exact:true})
  await field('国家').selectOption('cn')
  await field('中国地区').selectOption('cn')
  console.log('Mainland',await page.locator('.listHead small').textContent())
  for(const [cat,title,host] of [['央视','CCTV-1 综合','tv.cctv.com'],['卫视','湖南卫视','www.yangshipin.cn']]){
    await field('类别').selectOption(cat)
    console.log(cat,await page.locator('.listHead small').textContent())
    await page.locator('.channel').filter({has:page.getByText(title,{exact:true})}).click()
    await page.getByText('打开官网直播',{exact:true}).waitFor()
    await page.screenshot({path:'.tools/cn6-'+(cat==='央视'?'cctv':'sat')+'.png'})
    const next=app.waitForEvent('window')
    await page.getByText('打开官网直播',{exact:true}).click()
    const child=await next
    await child.waitForURL('https://'+host+'/**',{waitUntil:'domcontentloaded',timeout:30000})
    assert.equal(await child.evaluate(()=>!!window.desktop||!!window.require),false)
    console.log(title,child.url(),await child.title())
    await child.close()
  }
  for(const title of ['浙江卫视','河北卫视','黑龙江卫视','东方卫视']){
    await page.locator('.channel').filter({has:page.getByText(title,{exact:true})}).click()
    const size=await page.waitForFunction(()=>{
      const v=document.querySelector('video')
      return v.videoWidth>0&&!v.paused&&v.getVideoPlaybackQuality().totalVideoFrames>=6?[v.videoWidth,v.videoHeight]:false
    },undefined,{timeout:17000}).then(r=>r.jsonValue()).catch(()=>null)
    console.log('Video',title,size)
  }
 }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
