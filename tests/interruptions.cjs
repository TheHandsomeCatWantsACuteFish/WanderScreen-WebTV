// Exercise user intent when network and player callbacks arrive out of order.
const assert=require('node:assert/strict')
const {existsSync}=require('node:fs')
const {resolve}=require('node:path')
const {chromium}=require('playwright-core')
const feed='https://example.org/test.m3u'
const original='https://example.org/a.m3u8'
const errors=[]
async function fixture(browser,tv,blocked=false){
  const page=await browser.newPage({viewport:tv?{width:960,height:540}:{width:390,height:820}})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.host!=='app.localhost'||u.pathname==='/favicon.ico'||u.pathname==='/playlist')return route.abort()
    return route.fulfill({path:resolve(__dirname,tv?'../dist-tv':'../dist',u.pathname.slice(1))})
  })
  await page.addInitScript(({feed,original,blocked})=>{
    localStorage.interval='0'
    localStorage.weeklyHealth='false'
    const get=IDBObjectStore.prototype.get,put=IDBObjectStore.prototype.put
    window.stats={starts:[],commands:[],requests:[],aborted:0,writes:0}
    IDBObjectStore.prototype.get=function(key){
      if(key!=='feeds')return get.call(this,key)
      if(blocked)return {}
      IDBObjectStore.prototype.get=get
      const r={result:[{id:'mine',url:feed,name:'回归订阅',updated:1,channels:[
        {id:'fixed',name:'回归台',group:'综合',urls:[original,'https://example.org/b.m3u8']}
      ]}]}
      setTimeout(()=>r.onsuccess())
      return r
    }
    IDBObjectStore.prototype.put=function(value,key){
      if(key==='feeds')stats.writes++
      return put.call(this,value,key)
    }
    const fetch=window.fetch.bind(window)
    window.fetch=(url,opts)=>{
      const u=new URL(url,location.href)
      if(u.pathname!=='/playlist')return fetch(url,opts)
      stats.requests.push(u.searchParams.get('url'))
      return new Promise((resolve,reject)=>{
        opts.signal.addEventListener('abort',()=>{
          stats.aborted++
          reject(new DOMException('cancel','AbortError'))
        })
        window.finish=()=>resolve(new Response('#EXTM3U\n#EXTINF:-1 tvg-id="fixed",新台名\nhttps://example.org/new.m3u8'))
      })
    }
    window.Xiaoju={bounds(){},volume(){},fullscreen(){},resizeVideo(){},
      start:(id,url)=>stats.starts.push([id,url]),transport:cmd=>stats.commands.push(cmd)}
    window.LivingRoom={ready(){}}
  },{feed,original,blocked})
  await page.goto('http://app.localhost/index.html')
  await page.locator('.channel').first().waitFor()
  return page
}
const key=(page,...keys)=>page.evaluate(keys=>keys.forEach(k=>remoteKey(k)),keys)
const signal=(page,...events)=>page.evaluate(events=>events.forEach(kind=>mobileState(stats.starts.at(-1)[0],kind,0)),events)
async function play(page,tv){
  if(tv)await key(page,'1','ok')
  else await page.locator('.channel[title="回归台"]').click()
  await page.waitForFunction(()=>stats.starts.length===1)
  assert.equal(await page.evaluate(()=>stats.starts[0][1]),original)
  await signal(page,'playing')
}
async function pause(browser){
  const page=await fixture(browser,false)
  try{
    await play(page,false)
    await page.getByTitle('暂停',{exact:true}).click()
    await signal(page,'paused','loading','playing','network')
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(()=>stats.starts.length),1,'late player callback undid pause')
    assert.match(await page.locator('.live').innerText(),/已暂停/)
    await page.getByTitle('播放',{exact:true}).click()
    await page.waitForFunction(()=>stats.starts.length===2)
    await signal(page,'playing')
    await page.evaluate(()=>{dispatchEvent(new Event('pause'));dispatchEvent(new Event('resume'))})
    await signal(page,'loading','playing')
    await page.locator('.live').filter({hasText:'已暂停'}).waitFor()
    await page.getByTitle('播放',{exact:true}).click()
    await signal(page,'paused','playing')
    await page.getByTitle('暂停',{exact:true}).waitFor()
    assert.deepEqual(await page.evaluate(()=>stats.commands.at(-1)),'play')
  }finally{await page.close()}
}
async function disable(browser,tv){
  const page=await fixture(browser,tv)
  try{
    await play(page,tv)
    if(tv)await key(page,'back','menu','down','down','ok','ok','ok')
    else{
      await page.locator('.sourceOpen').click()
      await page.locator('.feed').first().getByTitle('停用',{exact:true}).click()
    }
    await page.waitForFunction(()=>stats.writes>0)
    await page.waitForFunction(()=>stats.commands.includes('stop'))
    assert.equal(await page.evaluate(()=>stats.commands.at(-1)),'stop','disabled subscription kept playing')
  }finally{await page.close()}
}
async function stopUpdates(browser,tv){
  const page=await fixture(browser,tv)
  try{
    if(tv)await key(page,'menu','down','down','ok','ok','down','ok')
    else{
      await page.locator('.sourceOpen').click()
      await page.getByLabel('更新 回归订阅').click()
    }
    await page.waitForFunction(()=>stats.requests.length===1)
    assert.deepEqual(await page.evaluate(()=>stats.requests),[feed])
    if(tv){
      await page.locator('.option.focus').filter({hasText:'停止全部更新'}).waitFor()
      await key(page,'ok')
    }else await page.locator('.dialog').getByRole('button',{name:/停止更新/}).click()
    await page.waitForFunction(()=>stats.aborted===1)
    await page.evaluate(()=>finish())
    if(tv)await page.locator('.option.focus').filter({hasText:'更新此源'}).waitFor()
    else await page.getByText('全部更新',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>stats.writes),0,'interruption must not write a failure')
    if(tv)await key(page,'ok')
    else await page.getByLabel('更新 回归订阅').click()
    await page.waitForFunction(()=>stats.requests.length===2)
    await page.evaluate(()=>finish())
    await page.getByText('电视源已更新',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>stats.writes),1)
    if(tv)await key(page,'back','back','back')
    else await page.getByLabel('关闭',{exact:true}).click()
    await page.locator('.channel').filter({hasText:'新台名'}).first().waitFor()
  }finally{await page.close()}
}
async function blockedStorage(browser){
  const page=await fixture(browser,false,true)
  try{
    await page.getByText(/本次使用内置频道/).waitFor()
    await page.locator('.sourceOpen').click()
    await page.getByText('全部更新',{exact:true}).click()
    assert.deepEqual(await page.evaluate(()=>[stats.writes,stats.requests.length]),[0,0])
  }finally{await page.close()}
}
async function automatic(browser){
  const page=await fixture(browser,false)
  try{
    await page.locator('.sourceOpen').click()
    const interval=page.getByLabel('自动更新',{exact:true})
    await interval.selectOption('6')
    await page.waitForFunction(()=>stats.requests.length>=3)
    await page.getByText(/停止更新（/).click()
    await page.getByText('全部更新',{exact:true}).waitFor()
    const prior=await page.evaluate(()=>{
      const now=Date.now()
      Date.now=()=>now+7*3600000
      return stats.requests.length
    })
    // An overdue interval must not run merely because a form field gained focus.
    await page.getByLabel('电视源名称').focus()
    await page.getByLabel('订阅地址').focus()
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(()=>stats.requests.length),prior,'editing a form triggered an automatic refresh')
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await page.waitForFunction(n=>stats.requests.length>n,prior)
    await interval.selectOption('0')
    await page.getByText('全部更新',{exact:true}).waitFor()
    assert.deepEqual(await page.evaluate(()=>[stats.writes,stats.aborted===stats.requests.length]),[0,true])
    await page.getByLabel('更新 回归订阅').click()
    await page.waitForFunction(()=>stats.requests.length>stats.aborted)
    await page.locator('.feed').first().getByTitle('停用',{exact:true}).click()
    await page.waitForFunction(()=>stats.aborted===stats.requests.length)
    await page.getByText('全部更新',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>stats.writes),1,'only the explicit disable should be saved')
    assert.equal(await page.getByText('电视源已更新',{exact:true}).count(),0)
  }finally{await page.close()}
}
async function run(){
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    for(const [name,test] of [
      ['late pause events',()=>pause(browser)],
      ['disable on phone',()=>disable(browser,false)],
      ['disable on TV',()=>disable(browser,true)],
      ['cancel and retry on phone',()=>stopUpdates(browser,false)],
      ['cancel and retry on TV',()=>stopUpdates(browser,true)],
      ['turn off automatic refresh, disable during manual refresh',()=>automatic(browser)],
      ['blocked subscription database',()=>blockedStorage(browser)]
    ]){
      try{await test();console.log('PASS',name)}
      catch(e){console.error('FAIL',name,e);process.exitCode=1}
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
