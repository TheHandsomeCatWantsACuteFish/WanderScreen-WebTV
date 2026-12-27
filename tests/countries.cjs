// No real sources. The same built app runs with the phone and desktop bridges.
const assert=require('node:assert/strict')
const {existsSync}=require('node:fs')
const {resolve}=require('node:path')
const {chromium}=require('playwright-core')
const errors=[]
async function fixture(browser,phone){
  const page=await browser.newPage({viewport:{width:phone?320:1270,height:780}})
  const updates=[],checks=[]
  page.setDefaultTimeout(14000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.pathname==='/favicon.ico')return route.abort()
    if(url.hostname==='app.localhost'&&url.pathname!=='/playlist')
      return route.fulfill({path:resolve(__dirname,'../dist',url.pathname.slice(1))})
    const target=url.searchParams.get('url')||url.href
    if(url.searchParams.has('probe')){
      checks.push(target)
      return route.fulfill({body:'#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\npart.ts\n'})
    }
    updates.push(target)
    return route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'},body:'not found'})
  })
  await page.addInitScript(phone=>{
    localStorage.interval='0'
    localStorage.weeklyHealth='false'
    localStorage.delivery=JSON.stringify({mode:'origin',mirror:''})
    if(phone)window.Xiaoju={bounds(){},volume(){},fullscreen(){},resizeVideo(){},transport(){},start(){}}
    else window.desktop={action(){},station(){}}
    const get=IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get=function(key){
      if(key!=='feeds')return get.call(this,key)
      const result=[{id:'mine',name:'失败样例',url:'https://example.org/failed',updated:1,channels:[
        {id:'sample',group:'综合',name:'测试频道',urls:['https://example.org/station.m3u8']}
      ]}]
      const request={result}
      setTimeout(()=>request.onsuccess())
      return request
    }
  },phone)
  await page.goto('http://app.localhost/index.html')
  await page.locator('.channel').first().waitFor()
  return {page,updates,checks}
}
async function stable(browser,phone){
  const {page}=await fixture(browser,phone)
  try{
    const open=page.locator('.sourceOpen')
    const before=await open.boundingBox()
    await open.evaluate(button=>{
      const observer=new MutationObserver(()=>{
        if(!button.querySelector('.spin'))return
        const {x,y,width,height}=button.getBoundingClientRect()
        window.busyBox={x,y,width,height}
        observer.disconnect()
      })
      observer.observe(button,{childList:true,subtree:true})
    })
    await open.click()
    await page.getByLabel('更新 失败样例',{exact:true}).click()
    await page.locator('.feed .warning').first().waitFor()
    await page.getByLabel('关闭',{exact:true}).click()
    await page.waitForTimeout(200)
    const after=await open.boundingBox()
    const busy=await page.evaluate(()=>window.busyBox)
    console.log(phone?'phone':'desktop','source button',before,busy,after)
    assert.deepEqual(busy,before,'the source button moved while refreshing')
    assert.deepEqual(after,before,'the source button moved when the error indicator appeared')
  }finally{await page.close()}
}
async function chooseCountries(browser){
  const {page,updates,checks}=await fixture(browser,true)
  const button=name=>page.getByRole('button',{name,exact:true})
  const panel=()=>button('按国家更新与检测').click()
  const search=page.getByLabel('查找任务国家')
  try{
    await page.locator('.sourceOpen').click()
    await panel()
    assert.ok(await button('更新所选国家').isDisabled())
    assert.ok(await button('检测所选线路').isDisabled())
    await search.fill('US')
    await button('美国').click()
    await search.fill('英国')
    await button('英国').click()
    assert.equal(await page.locator('.countryNames').innerText(),'美国、英国')
    await search.fill('')
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:780})
      const overflow=await page.locator('.countryTools').evaluate(el=>{
        const dialog=el.closest('.dialog')
        return [dialog.scrollWidth-dialog.clientWidth,Math.ceil(dialog.getBoundingClientRect().right)-innerWidth]
      })
      assert.ok(overflow.every(n=>n<=1),'country panel overflow at '+width+': '+overflow)
      assert.ok(await page.locator('.countryGrid').evaluate(el=>{
        el.scrollTop=0
        const bottom=el.getBoundingClientRect().bottom
        return Array.from(el.querySelectorAll('button')).every(b=>{
          const r=b.getBoundingClientRect()
          return r.top>=bottom||r.bottom<=bottom+1
        })
      }),'cut-off country label at '+width)
      if(process.env.QA_SCREEN){
        await page.locator('.countryTools').evaluate(el=>el.scrollIntoView({block:'center'}))
        await page.screenshot({path:process.env.QA_SCREEN+'-countries-'+width+'.png'})
      }
    }
    assert.equal(updates.length,0)
    await button('更新所选国家').click()
    await page.locator('.retrySummary').waitFor()
    await page.waitForFunction(()=>!document.querySelector('.sourceOpen .spin'))
    const backups=new Set(Object.values(require('../src/line-catalog.json').feeds)
      .filter(f=>['us','uk'].includes(f.region)).map(f=>f.url))
    assert.ok(updates.some(u=>u.endsWith('/countries/us.m3u')))
    assert.ok(updates.some(u=>u.endsWith('/countries/uk.m3u')))
    assert.ok(updates.every(u=>backups.has(u)||/\/(us|uk)[/._-]|playlist_(usa|uk)\./.test(u)),updates.join('\n'))
    const count=updates.length
    await page.reload()
    await page.getByLabel('设置',{exact:true}).click()
    await panel()
    assert.equal(await button('美国').getAttribute('aria-pressed'),'true')
    assert.equal(await button('英国').getAttribute('aria-pressed'),'true')
    assert.equal(updates.length,count)
    assert.equal(checks.length,0)
    await button('检测所选线路').click()
    await page.locator('.weeklyState').filter({hasText:'手动检测中'}).waitFor()
    await page.waitForFunction(()=>/1\s*\/\s*\d+/.test(document.querySelector('.countryToggle small')?.textContent))
    await button('停止本轮检测').click()
    const inspected=checks.length
    assert.ok(inspected>0)
    await page.waitForTimeout(1000)
    assert.equal(checks.length,inspected)
    assert.equal(await page.getByLabel('自动检测线路',{exact:true}).isChecked(),false)
    assert.equal(await page.getByLabel('自动更新',{exact:true}).inputValue(),'0')
    await button('清空选择').click()
    assert.ok(await button('检测所选线路').isDisabled())
    await page.waitForFunction(()=>localStorage.maintenanceCountries==='[]')
    console.log('PASS scoped updates, cross-dialog restore, no automatic work, manual probes and cancellation')
  }finally{await page.close()}
}
async function run(){
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    for(const phone of [false,true]){
      try{await stable(browser,phone);console.log('PASS stable source button',phone?'phone':'desktop')}
      catch(e){console.error('FAIL',e);process.exitCode=1}
    }
    await chooseCountries(browser)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
