// Run the built UIs against the same isolated three-channel library.
const assert=require('node:assert/strict')
const {existsSync}=require('node:fs')
const {resolve}=require('node:path')
const {chromium}=require('playwright-core')
const uid=id=>JSON.stringify(['fixture',id])
const errors=[]
async function fixture(browser,tv,scenario){
  const record=scenario!==backWithoutHistory,large=scenario===preserveScroll,moved=scenario===reconnectAfterRefresh
  const page=await browser.newPage({viewport:tv?{width:960,height:540}:{width:390,height:820}})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.hostname!=='app.localhost'||['/favicon.ico','/playlist'].includes(url.pathname))return route.abort()
    return route.fulfill({path:resolve(__dirname,tv?'../dist-tv':'../dist',url.pathname.slice(1))})
  })
  await page.addInitScript(({record,ids,large,moved})=>{
    const url='https://example.org/collection.m3u'
    const make=i=>({id:'station'+i,name:'滚动样例'+i,group:'综合',urls:['https://example.org/'+i+'.m3u8']})
    const makeList=(count,start)=>Array.from({length:count},(_,i)=>make(i+start))
    const stations=(routes)=>['a','b','c'].map(id=>({id,name:'样例台'+id,group:'综合',
      urls:routes.map(n=>'https://example.org/'+id+n+'.m3u8')}))
    if(large||moved){
      const native=window.fetch.bind(window)
      window.fetch=(address,options)=>{
        if(new URL(address,location.href).searchParams.get('url')!==url)return native(address,options)
        const items=large?makeList(340,0):stations([3,1,2])
        const lines=items.flatMap(c=>c.urls.map(address=>'#EXTINF:-1 tvg-id="'+c.id+'",'+c.name+'\n'+address))
        return Promise.resolve(new Response('#EXTM3U\n'+lines.join('\n')))
      }
    }
    const get=IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get=function(key){
      if(key!=='feeds')return get.call(this,key)
      const channels=large?makeList(300,40):stations([1,2])
      const request={result:[{id:'fixture',updated:1,url:large||moved?url:'',name:'测试清单',channels}]}
      setTimeout(()=>request.onsuccess())
      return request
    }
    if(!localStorage.seeded){
      localStorage.seeded='1'
      localStorage.interval='0'
      localStorage.weeklyHealth='false'
      localStorage.record=JSON.stringify(record)
      localStorage.history=JSON.stringify([ids[2]])
      localStorage.favorites=JSON.stringify(ids)
    }
    window.starts=[]
    window.Xiaoju={bounds(){},volume(){},fullscreen(){},resizeVideo(){},transport(){},
      start:(id,url)=>starts.push([id,url])}
    window.LivingRoom={ready(){}}
  },{record,ids:['a','b','c'].map(uid),large,moved})
  await page.goto('http://app.localhost/index.html')
  await page.locator('.channel').first().waitFor()
  return page
}
const key=(page,...keys)=>page.evaluate(keys=>keys.forEach(k=>remoteKey(k)),keys)
const state=(page,event)=>page.evaluate(event=>mobileState(starts.at(-1)[0],event,0),event)
const storage=(page,name)=>page.evaluate(name=>JSON.parse(localStorage[name]),name)
const last=page=>page.evaluate(()=>starts.at(-1)[1].split('/').pop())
async function tune(page,tv,id,playing=true){
  const before=await page.evaluate(()=>starts.length)
  if(tv)await key(page,String('abc'.indexOf(id)+1),'ok')
  else await page.locator('.channel[title="样例台'+id+'"]').click()
  await page.waitForFunction(n=>starts.length===n+1,before)
  if(playing)await state(page,'playing')
}
async function backWithoutHistory(page,tv){
  await tune(page,tv,'a')
  await tune(page,tv,'b')
  if(tv)await key(page,'last')
  else{
    await page.getByTitle('播放设置').click()
    await page.getByText('返回上一台',{exact:true}).click()
  }
  await page.waitForFunction(()=>starts.length===3)
  assert.equal(await last(page),'a1.m3u8')
  assert.deepEqual(await storage(page,'history'),[uid('c')])
  assert.ok(await page.evaluate(()=>!Object.keys(localStorage).some(k=>k.startsWith('lastLine.')&&localStorage[k]!=='{}')))
}
async function clear(page){
  await tune(page,false,'a')
  await tune(page,false,'b')
  await page.getByLabel('设置',{exact:true}).click()
  await page.getByText('清空观看记录',{exact:true}).click()
  await page.getByText('确认清空',{exact:true}).click()
  await page.getByTitle('播放设置').click()
  assert.ok(await page.getByText('返回上一台',{exact:true}).isDisabled(),'clear left a shortcut to a deleted item')
}
async function reconnectAfterRefresh(page,tv){
  await reconnect(page,tv,true)
}
async function reconnect(page,tv,refresh=false){
  await tune(page,tv,'a',false)
  if(tv)await key(page,'right')
  else await page.getByLabel('换下一条线路').click()
  await page.waitForFunction(()=>starts.length===2)
  assert.equal(await last(page),'a2.m3u8')
  if(refresh){
    if(tv)await key(page,'back','menu','down','down','ok','ok','down','ok')
    else{
      await page.locator('.sourceOpen').click()
      await page.getByLabel('更新 测试清单',{exact:true}).click()
    }
    await page.getByText('电视源已更新',{exact:true}).waitFor()
    if(tv){
      await key(page,'back','back','back')
      await page.getByText(/线路 3 \/ 3/).first().waitFor()
    }else{
      await page.getByLabel('关闭',{exact:true}).click()
      assert.equal(await page.locator('.linePick select').inputValue(),'2')
    }
    assert.equal(await page.evaluate(()=>starts.length),2)
  }
  await page.context().setOffline(true)
  await state(page,'network')
  await page.locator(tv?'.failed':'.problem').waitFor()
  await page.context().setOffline(false)
  await page.waitForFunction(()=>starts.length===3)
  assert.equal(await last(page),'a2.m3u8','reconnect lost the user-selected line')
}
async function organize(page,tv){
  const favorite=[uid('b'),uid('a'),uid('c')]
  await tune(page,tv,'a')
  await tune(page,tv,'b',false)
  if(tv)await key(page,'right')
  else await page.getByLabel('换下一条线路').click()
  await page.waitForFunction(()=>starts.length===3)
  assert.equal(await last(page),'b2.m3u8')
  await state(page,'playing')
  const hasLine=id=>page.evaluate(id=>Object.keys(localStorage)
    .some(k=>k.startsWith('lastLine.')&&!!JSON.parse(localStorage[k])[id]),uid(id))
  await page.waitForFunction(()=>JSON.parse(localStorage.history).length===3)
  assert.ok(await hasLine('b'))
  if(tv){
    // Minimal remotes only expose a D-pad, OK and Back. Also exercise the Menu shortcut.
    await key(page,'back','right','up','right','ok','down','right','right','right')
    assert.equal(await page.locator('.filter.focus').innerText(),'整理')
    await key(page,'ok','ok')
    assert.match(await page.locator('.channel.focus').innerText(),/样例台b/)
    await key(page,'right','up','right','ok','right','right','right','ok','ok')
    assert.equal(await page.locator('.option.focus').innerText(),'取消')
    await key(page,'ok','back')
    assert.equal((await storage(page,'history')).length,3)
    await key(page,'menu','ok','down','ok')
  }else{
    await page.getByRole('button',{name:'我的收藏',exact:true}).click()
    await page.getByLabel('移到收藏首位 样例台b').click()
    assert.equal(await page.locator('.row .name').first().innerText(),'样例台b')
    await page.getByRole('button',{name:'最近观看',exact:true}).click()
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:820})
      assert.ok(await page.locator('.rows').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'overflow at '+width)
    }
    await page.getByLabel('移除观看记录 样例台b').click()
    await page.getByText('取消',{exact:true}).click()
    assert.equal((await storage(page,'history')).length,3)
    await page.getByLabel('移除观看记录 样例台b').click()
    await page.getByText('确认移除',{exact:true}).click()
  }
  await page.waitForFunction(()=>JSON.parse(localStorage.history).length===2)
  assert.deepEqual(await storage(page,'favorites'),favorite)
  assert.deepEqual(await storage(page,'history'),[uid('a'),uid('c')])
  assert.equal(await hasLine('b'),false)
  assert.ok(await hasLine('a'))
  assert.equal(await page.evaluate(()=>starts.length),3,'organizing must not retune playback')
  if(tv)await key(page,'pause','play')
  else{
    await page.getByTitle('暂停',{exact:true}).click()
    await page.getByTitle('播放',{exact:true}).click()
  }
  await state(page,'playing')
  await page.waitForTimeout(100)
  assert.equal(await hasLine('b'),false,'resuming must not re-create deleted preferences')
  // Test real route selection before reloading, while in-memory hints still exist.
  await tune(page,tv,'a')
  if(!tv)await page.getByRole('button',{name:'我的收藏',exact:true}).click()
  await tune(page,tv,'b',false)
  assert.equal(await last(page),'b1.m3u8','the in-memory success hint survived removal')
  await page.reload()
  await page.locator('.channel').first().waitFor()
  assert.deepEqual(await storage(page,'favorites'),favorite)
  assert.deepEqual(await storage(page,'history'),[uid('a'),uid('c')])
}
async function preserveScroll(page){
  const rows=page.locator('.rows')
  const spot=page.locator('.channel[title="滚动样例160"]')
  await rows.evaluate(el=>{el.scrollTop=parseFloat(getComputedStyle(el).getPropertyValue('--pitch'))*120+5})
  await spot.waitFor()
  const offset=()=>spot.evaluate(el=>el.getBoundingClientRect().top-el.closest('.rows').getBoundingClientRect().top)
  const before=await offset()
  await page.locator('.sourceOpen').click()
  await page.getByLabel('更新 测试清单',{exact:true}).click()
  await page.getByText('电视源已更新',{exact:true}).waitFor()
  await page.getByLabel('关闭',{exact:true}).click()
  await page.waitForTimeout(100)
  assert.equal(await spot.count(),1,'inserting new channels scrolled the old station out of view')
  assert.ok(Math.abs(await offset()-before)<2)
  assert.equal(await spot.locator('.number').innerText(),'161')
}
async function run(){
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    for(const tv of [false,true])for(const test of [backWithoutHistory,reconnect,reconnectAfterRefresh,organize,...(tv?[]:[clear,preserveScroll])]){
      const page=await fixture(browser,tv,test)
      try{await test(page,tv);console.log('PASS',tv?'TV':'phone',test.name)}
      catch(e){console.error('FAIL',tv?'TV':'phone',test.name,e.message);process.exitCode=1}
      finally{await page.close()}
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
