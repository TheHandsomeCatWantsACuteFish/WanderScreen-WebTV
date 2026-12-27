// Use the production bundles. The playlist and native callbacks are deterministic.
const assert=require('node:assert/strict')
const {existsSync}=require('node:fs')
const {resolve}=require('node:path')
const {chromium}=require('playwright-core')
const regions=require('../public/regions.json')
const feed='https://example.org/rotation.m3u'
const line=key=>'https://example.org/'+key+'.m3u8'
async function rotation(browser,tv){
  const page=await browser.newPage({viewport:{width:1200,height:720}})
  const errors=[],requests=[]
  const primary='https://iptv-org.github.io/iptv/countries/us.m3u'
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.message))
  let revision=0
  try{
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.hostname!=='app.localhost'||url.pathname==='/favicon.ico')return route.abort()
      if(url.pathname!=='/playlist')return route.fulfill({path:resolve(__dirname,tv?'../dist-tv':'../dist',url.pathname.slice(1))})
      if(url.searchParams.has('probe'))return route.abort()
      const target=url.searchParams.get('url')
      if(target!==feed){
        requests.push(target)
        if(target!==primary)return route.fulfill({status:404})
        const rows=regions['pack/us'].filter(c=>c.provider==='org')
        return route.fulfill({body:'#EXTM3U\n'+rows.map(c=>'#EXTINF:-1 tvg-id="'+c.id+'",'+c.name+'\n'+c.urls[0]).join('\n')})
      }
      const keys=revision++?['c']:['a','b']
      return route.fulfill({body:'#EXTM3U\n'+keys.map(k=>'#EXTINF:-1 tvg-id="fixed",换址测试\n'+line(k)).join('\n')})
    })
    await page.addInitScript(()=>{
      localStorage.interval='0'
      localStorage.weeklyHealth='false'
      localStorage.delivery=JSON.stringify({mode:'origin',mirror:''})
      window.calls=[]
      window.Xiaoju={bounds(){},transport(){},volume(){},fullscreen(){},resizeVideo(){},
        start:(id,url)=>calls.push([id,url])}
      window.LivingRoom={ready(){},edit(){}}
    })
    const key=(...events)=>page.evaluate(events=>events.forEach(k=>remoteKey(k)),events)
    const signal=kind=>page.evaluate(kind=>mobileState(calls.at(-1)[0],kind,0),kind)
    const addresses=()=>page.evaluate(()=>calls.map(row=>row[1]))
    await page.goto('http://app.localhost/index.html')
    if(tv){
      await page.waitForSelector('.channel.focus')
      await key('menu','down','down','down','ok')
      await page.evaluate(url=>remoteText('feed',url),feed)
      await page.getByText('订阅已添加',{exact:true}).waitFor()
      await key('back','1','ok')
    }else{
      await page.locator('.channel').first().waitFor()
      await page.locator('.sourceOpen').click()
      await page.getByLabel('电视源名称').fill('换址清单')
      await page.getByLabel('订阅地址').fill(feed)
      await page.getByText('添加订阅',{exact:true}).click()
      await page.locator('.channel[title="换址测试"]').click()
    }
    await page.waitForFunction(()=>calls.length===1)
    await signal('playing')
    if(tv){
      await key('back','menu','down','down','ok','ok','down','ok')
    }else{
      await page.locator('.sourceOpen').click()
      await page.getByLabel('更新 换址清单').click()
    }
    await page.getByText('电视源已更新',{exact:true}).waitFor()
    if(tv){
      await key('back','back','back')
      await page.getByText(/原线路 · 清单已更新/).first().waitFor()
    }else{
      await page.getByLabel('关闭',{exact:true}).click()
      assert.equal(await page.locator('.linePick select').inputValue(),'-1')
      assert.equal(await page.locator('.linePick option:enabled').count(),1)
    }
    assert.equal(revision,2)
    assert.deepEqual(await addresses(),[line('a')],'refresh should leave the running decoder alone')
    await signal('network')
    await page.waitForFunction(()=>calls.length>=2)
    await signal('playing')
    assert.deepEqual(await addresses(),[line('a'),line('c')],'never start the deleted backup')
    // A partially refreshed region survives restart. Only its missing inputs
    // should be requested by either the batch or the per-region retry button.
    const openUs=async()=>{
      await key('menu','down','down','ok')
      for(let i=0;i<35;i++){
        if((await page.locator('.option.focus b').innerText()).includes('美国 · 多源')){
          await key('ok')
          return
        }
        await key('down')
      }
      throw Error('United States pack not in TV settings')
    }
    const formTop=()=>page.locator('.addbox').evaluate(el=>el.offsetTop)
    let top
    if(tv){
      await openUs()
      await key('down','ok')
    }else{
      await page.locator('.sourceOpen').click()
      await page.getByLabel('电视源名称').fill('正在填写')
      top=await formTop()
      await page.getByLabel('更新 美国 · 多源').click()
    }
    await page.locator('.toast').filter({hasText:'1 个源部分更新'}).waitFor()
    if(!tv){
      assert.equal(await formTop(),top,'new warning cards must not shift the subscription form')
      assert.equal(await page.getByLabel('电视源名称').inputValue(),'正在填写')
    }
    assert.ok(requests.includes(primary))
    const missing=requests.filter(url=>url!==primary).sort()
    assert.ok(missing.length)
    requests.length=0
    await page.reload()
    await page.locator('.channel').first().waitFor()
    if(tv){
      await openUs()
      await key('down','down')
      assert.match(await page.locator('.option.focus b').innerText(),/重试未更新项/)
      await key('ok')
    }else{
      await page.locator('.sourceOpen').click()
      await page.locator('.retrySummary button').click()
    }
    await page.locator('.toast').filter({hasText:'1 个源更新失败'}).waitFor()
    assert.deepEqual(requests.sort(),missing)
    assert.equal(revision,2,'personal subscription is not part of this retry')
    assert.deepEqual(errors,[])
    console.log('PASS '+(tv?'TV':'phone / Windows UI')+' playlist rotation, fallback, partial status and retry after reload')
  }catch(e){
    console.error({tv,revision,errors,focus:await page.locator('.focus').allTextContents()})
    throw e
  }finally{await page.close()}
}
async function run(){
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{for(const tv of [false,true])await rotation(browser,tv)}
  finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
