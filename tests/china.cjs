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
    await page.waitForFunction(()=>document.querySelector('.screen .controls'))
    const end=Date.now()+32000
    let result
    do {
      await page.waitForTimeout(350)
      result=await app.evaluate(async({BrowserWindow})=>{
        const [win]=BrowserWindow.getAllWindows()
        const wc=win.contentView.children[0]?.webContents
        if(!wc||!wc.getURL())return null
        const data=await wc.executeJavaScript("({bridge:!!window.desktop||!!window.require,frame:document.querySelector('video')?.videoWidth||0})").catch(()=>null)
        return data?{...data,host:new URL(wc.getURL()).host}:null
      })
      if(result?.host===host)break
    }while(Date.now()<end)
    // Playwright counts embedded WebContentsView pages as well as native windows.
    assert.deepEqual(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()
      .map(win=>win.contentView.children.length)),[1])
    assert.equal(result?.host,host)
    assert.equal(result?.bridge,false)
    console.log('inline',title,result)
  }
  await field('类别').selectOption('卫视')
  for(const title of ['浙江卫视','河北卫视','黑龙江卫视','东方卫视']){
    await page.locator('.channel').filter({has:page.getByText(title,{exact:true})}).click()
    const size=await page.waitForFunction(()=>{
      const v=document.querySelector('video')
      return v.videoWidth>0&&!v.paused&&v.getVideoPlaybackQuality().totalVideoFrames>=6?[v.videoWidth,v.videoHeight]:false
    },undefined,{timeout:17000}).then(r=>r.jsonValue()).catch(()=>null)
    // A failed direct connection can transfer playback to an embedded station.
    const embedded=size?null:await app.evaluate(async({BrowserWindow})=>{
      const wc=BrowserWindow.getAllWindows()[0].contentView.children[0]?.webContents
      if(!wc)return null
      return wc.executeJavaScript("Array.from(document.querySelectorAll('video')).filter(v=>v.videoWidth&&!v.paused&&v.currentTime>0).map(v=>[location.hostname,v.videoWidth,v.videoHeight])[0]||null").catch(()=>null)
    })
    console.log('Video',title,size||embedded||'No decoded frame within the sample window')
  }
 }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
