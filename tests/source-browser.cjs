const {chromium}=require('playwright-core')
const {resolve}=require('node:path')
const {existsSync}=require('node:fs')
const assert=require('node:assert/strict')
const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
const errors=[]
async function fixture(browser,tv,hold){
  const page=await browser.newPage({viewport:tv?{width:960,height:540}:{width:320,height:780}})
  page.setDefaultTimeout(12000)
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.hostname!=='app.localhost'||url.pathname==='/favicon.ico'||url.pathname==='/playlist')return route.abort()
    return route.fulfill({path:resolve(__dirname,tv?'../dist-tv':'../dist',url.pathname.slice(1))})
  })
  await page.addInitScript(({hold})=>{
    localStorage.interval='0'
    localStorage.weeklyHealth='false'
    if(hold){
      localStorage.autoPlay='true'
      localStorage.history=JSON.stringify([JSON.stringify(['mine-0','station-0'])])
    }
    const get=IDBObjectStore.prototype.get,put=IDBObjectStore.prototype.put
    window.stats={writes:0,edits:[],starts:0,regions:0,requests:0}
    const original=window.fetch
    window.fetch=(address,options)=>{
      if(String(address).includes('regions.json'))stats.regions++
      if(new URL(address,location.href).pathname==='/playlist'){
        stats.requests++
        return Promise.resolve(new Response('#EXTM3U\n#EXTINF:-1 tvg-id="station-150",新台名\nhttps://example.org/new.m3u8'))
      }
      return original(address,options)
    }
    IDBObjectStore.prototype.get=function(key){
      if(key!=='feeds')return get.call(this,key)
      const result=Array.from({length:160},(_,i)=>({
        id:'mine-'+i,name:'私人清单 '+i,updated:Date.now(),
        url:i===2?'':('https://p'+i+'.example.org/path?key=hiddenToken'),
        disabled:i===1||i===159,error:i===1||i===150?'上次失败':undefined,
        pendingInputs:i===154?['part']:undefined,
        channels:[{id:'station-'+i,name:'频道 '+i,group:'综合',urls:['https://example.org/'+i+'.m3u8']}]
      }))
      const request={result}
      window.releaseFeeds=()=>request.onsuccess()
      if(!hold)setTimeout(releaseFeeds)
      return request
    }
    IDBObjectStore.prototype.put=function(value,key){
      if(key==='feeds'){
        stats.writes++
        if(window.denyWrite)throw Error('disk full')
      }
      return put.call(this,value,key)
    }
    window.Xiaoju={bounds(){},volume(){},resizeVideo(){},fullscreen(){},transport(){},start(){stats.starts++}}
    window.LivingRoom={ready(){},edit:(field,initial)=>stats.edits.push([field,initial])}
  },{hold})
  await page.goto('http://app.localhost/index.html')
  return page
}

// Exercise production views without using external playlists or any real user profile.
const key=(page,...keys)=>page.evaluate(keys=>keys.forEach(k=>remoteKey(k)),keys)
async function phone(page){
  await page.waitForFunction(()=>!!window.releaseFeeds)
  await page.locator('.sourceOpen').click()
  const box=page.getByLabel('订阅地址',{exact:true})
  await box.fill('https://draft.example.org/new')
  await box.press('Enter')
  assert.ok(await page.getByText('添加订阅',{exact:true}).isDisabled())
  assert.ok(await page.getByText('本地文件',{exact:true}).isDisabled())
  const early=await page.evaluate(()=>{releaseFeeds();return stats})
  assert.equal(early.regions,1)
  assert.equal(early.writes,0)
  assert.equal(early.requests,0)
  const cards=page.locator('.feed')
  await cards.first().waitFor()
  assert.ok(await page.getByText('添加订阅',{exact:true}).isEnabled())
  assert.equal(await box.inputValue(),'https://draft.example.org/new')
  assert.ok(await box.evaluate(el=>el===document.activeElement))
  assert.equal(await cards.count(),32)
  console.log('Initial cards',await cards.count(),'dialog descendants',await page.locator('.dialog *').count())
  const group=page.getByRole('group',{name:'筛选电视源'})
  const mode=label=>group.getByText(label,{exact:true}).click()
  const query=page.getByLabel('搜索电视源',{exact:true})
  const jump=page.getByLabel('查找电视源',{exact:true})
  await jump.click()
  assert.ok(await query.evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().top>=el.closest('.dialog').querySelector('header').getBoundingClientRect().bottom))
  await box.focus()
  await page.keyboard.press('Control+f')
  assert.ok(await query.evaluate(el=>el===document.activeElement))
  await mode('个人')
  await page.locator('.moreSources').click()
  assert.equal(await cards.count(),64)
  await query.fill('Ｐ１５０.EXAMPLE')
  assert.deepEqual(await cards.locator('strong').allTextContents(),['私人清单 150'])
  await query.fill('hiddenToken')
  await page.getByText('没有匹配的电视源').waitFor()
  assert.equal(await cards.count(),0)
  await query.fill('私人清单')
  assert.equal(await cards.count(),32)
  await mode('待重试')
  assert.deepEqual(await cards.locator('strong').allTextContents(),['私人清单 150','私人清单 154'])
  assert.ok(await page.locator('.dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'320px source dialog overflow')
  if(process.env.QA_SCREEN){
    await jump.click()
    await page.screenshot({path:process.env.QA_SCREEN+'-phone.png'})
  }
  await page.getByLabel('编辑 私人清单 150',{exact:true}).click()
  const draft=page.getByLabel('修改电视源名称',{exact:true})
  await draft.fill('修改中')
  assert.ok(await query.isDisabled())
  await page.getByLabel('更新 私人清单 150',{exact:true}).click()
  await page.getByText('匹配 1 个源',{exact:true}).waitFor()
  assert.equal(await draft.inputValue(),'修改中','a successful retry discarded an open editor')
  await jump.click()
  assert.ok(await draft.evaluate(el=>el===document.activeElement))
  await page.locator('.personalEditor').getByText('取消',{exact:true}).click()
  assert.deepEqual(await cards.locator('strong').allTextContents(),['私人清单 154'])
  await mode('已停用')
  assert.deepEqual(await cards.locator('strong').allTextContents(),['私人清单 1','私人清单 159'])
  await page.evaluate(()=>window.denyWrite=true)
  await cards.first().getByTitle('启用').click()
  await page.getByText('本次更改未能保存，请检查剩余空间').waitFor()
  assert.equal(await cards.count(),2)
  await page.evaluate(()=>window.denyWrite=false)
  await cards.first().getByTitle('启用').click()
  await page.waitForFunction(()=>document.querySelectorAll('.feed').length===1)
  await page.locator('.sourceFilters').getByText('清除筛选').click()
  assert.equal(await cards.count(),32)
  assert.equal(await query.inputValue(),'')
  assert.equal(await box.inputValue(),'https://draft.example.org/new')
  assert.deepEqual(await page.evaluate(()=>[stats.writes,stats.requests,stats.starts]),[3,1,0])
}
async function lateStorage(page){
  await page.locator('.sourceOpen').click()
  const input=page.getByLabel('订阅地址',{exact:true})
  await input.fill('https://draft.example.org/pending')
  await page.getByText('本次仅可浏览内置频道，请重启后再试。').waitFor()
  await page.evaluate(()=>releaseFeeds())
  await input.press('Enter')
  assert.ok(await page.getByText('添加订阅',{exact:true}).isDisabled())
  assert.ok(await page.getByText('本地文件',{exact:true}).isDisabled())
  assert.ok(await page.locator('.feed .checkbox').first().isDisabled())
  assert.equal(await input.inputValue(),'https://draft.example.org/pending')
  assert.deepEqual(await page.evaluate(()=>[stats.writes,stats.requests,stats.starts]),[0,0,0])
}
async function television(page){
  await page.locator('.channel').first().waitFor()
  const focused=page.locator('.option.focus b')
  await key(page,'menu','down','down','ok','right','down','down','ok')
  assert.equal(await focused.textContent(),'私人清单 150')
  await key(page,'down','ok','back')
  assert.equal(await focused.textContent(),'私人清单 154')
  await key(page,'search')
  assert.deepEqual(await page.evaluate(()=>stats.edits.at(-1)),['sourceSearch',''])
  await page.evaluate(()=>remoteText('sourceSearch','p154.example'))
  assert.equal(await page.locator('.option').count(),1)
  assert.equal(await focused.textContent(),'私人清单 154')
  await key(page,'right')
  if(process.env.QA_SCREEN)await page.screenshot({path:process.env.QA_SCREEN+'-tv.png'})
  await key(page,'down','down','ok')
  assert.deepEqual(await page.evaluate(()=>stats.edits.at(-1)),['sourceSearch','p154.example'])
  await page.evaluate(()=>remoteText('sourceSearch','hiddenToken'))
  assert.match(await focused.textContent(),/没有匹配/)
  await key(page,'ok','down','down','down','ok')
  assert.equal(await focused.textContent(),'私人清单 0')
  await key(page,'right','down','down','down','ok')
  assert.equal(await focused.textContent(),'私人清单 1')
  await key(page,'back','ok')
  assert.equal(await focused.textContent(),'私人清单 0')
  assert.equal(await page.evaluate(()=>stats.writes),0)
}
async function run(){
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    for(const test of [phone,television,lateStorage]){
      const page=await fixture(browser,test===television,test!==television)
      try{await test(page);console.log('PASS',test.name)}
      finally{await page.close()}
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
