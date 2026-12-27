// Exercise the built UI, local IndexedDB and actual scheduling with a virtual clock.
// The Android bridge and all test URLs are local fixtures. No external requests.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {existsSync}=require('node:fs')
;(async()=>{
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    const page=await browser.newPage({viewport:{width:360,height:800}})
    const hits=[],errors=[]
    page.setDefaultTimeout(5000)
    page.on('pageerror',e=>errors.push(String(e)))
    await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url())
      if(u.hostname!=='weekly.localhost'||u.pathname==='/favicon.ico')return route.abort()
      if(u.pathname==='/playlist'){
        const key=new URL(u.searchParams.get('url')).pathname
        hits.push(key)
        if(key==='/slow.m3u8'&&hits.filter(v=>v===key).length===1)return
        const ok=key==='/good.m3u8'
        return route.fulfill({status:ok?200:404,body:ok?'#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\nvideo.ts':'missing'})
      }
      return route.fulfill({path:resolve(__dirname,'../dist',u.pathname.slice(1))})
    })
    await page.addInitScript(()=>{
      localStorage.interval='0'
      window.Xiaoju={bounds(){},transport(){},volume(){},resizeVideo(){},start(id){window.current=id}}
    })
    await page.goto('http://weekly.localhost/index.html')
    await page.locator('.channel').first().waitFor()
    const field=name=>page.getByLabel(name,{exact:true})
    await field('国家').selectOption('cn')
    await field('中国地区').selectOption('cn')
    const band=field('大陆频道分类')
    const all=Number(await page.locator('.listHead small').textContent())
    let count=0
    for(const [label,example] of [['中央台','CCTV-1 综合'],['省级卫视','北京卫视'],['地方卫视','兰州文旅']]){
      await band.getByText(label,{exact:true}).click()
      count+=Number(await page.locator('.listHead small').textContent())
      await page.locator('.rows .name').getByText(example,{exact:true}).first().waitFor()
    }
    assert.equal(count,all)
    await band.getByText('中央台',{exact:true}).click()
    await field('类别').selectOption('新闻')
    await page.locator('.rows .name').getByText('CCTV-13 新闻',{exact:true}).waitFor()
    const search=field('搜索频道')
    await search.fill('央视五套')
    await page.getByText(/清除类别，查看/).click()
    assert.equal(await field('国家').inputValue(),'cn')
    assert.equal(await field('中国地区').inputValue(),'cn')
    assert.equal(await search.inputValue(),'央视五套')
    assert.equal(await field('类别').locator('option[value="新闻"]').count(),0)
    await search.fill('')
    await field('类别').selectOption('新闻')
    for(const width of [320,360,430,1280]){
      await page.setViewportSize({width,height:800})
      assert.ok(await band.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.children].every(b=>b.scrollWidth<=b.clientWidth+1)))
      if(process.env.QA_SCREEN)await page.screenshot({path:process.env.QA_SCREEN+'-filter-'+width+'.png'})
    }
    await field('中国地区').selectOption('hk')
    assert.equal(await band.count(),0)
    await page.evaluate(async()=>{
      const database=await new Promise(resolve=>{const r=indexedDB.open('xiaoju');r.onsuccess=()=>resolve(r.result)})
      const sample=(id,country,name,...urls)=>({id,country,name,group:'新闻',urls:urls.map(u=>'https://example.org/'+u+'.m3u8')})
      const feeds=[{id:'custom',name:'测试频道',url:'',updated:0,channels:[
        sample('live','cn','正在看','live'),sample('m','cn','大陆台','mainland'),
        sample('a','us','故障台','bad1','bad2'),sample('b','hk','香港台','bad1','good'),
        sample('c','tw','台湾台','slow'),sample('d','mo','澳门台','last')
      ]},{id:'public',name:'公共频道',url:'',disabled:true,updated:0,channels:[]}]
      const tx=database.transaction('catalog','readwrite')
      tx.objectStore('catalog').put(feeds,'feeds')
      await new Promise(resolve=>tx.oncomplete=resolve)
      database.close()
    })
    const forward=async(ms)=>{await page.clock.fastForward(ms);await page.waitForTimeout(160)}
    const state=async kind=>{await page.evaluate(k=>window.mobileState(window.current,k,0),kind);await page.waitForTimeout(110)}
    const tune=async name=>{
      await page.locator('.rows .name').getByText(name,{exact:true}).click()
      await page.waitForTimeout(100)
      await state('playing')
    }
    const red=()=>page.locator('.name.unavailable').allTextContents()
    await page.reload()
    await tune('正在看')
    await forward(12000)
    assert.deepEqual(hits,[])
    await forward(3500)
    assert.deepEqual(hits,['/bad1.m3u8'])
    assert.deepEqual(await red(),[])
    await state('loading')
    await forward(9000)
    assert.equal(hits.length,1)
    await page.reload()
    await tune('正在看')
    await forward(16000)
    assert.deepEqual(hits,['/bad1.m3u8','/bad2.m3u8'])
    assert.deepEqual(await red(),['故障台'])
    if(process.env.QA_SCREEN)await page.screenshot({path:process.env.QA_SCREEN+'-red.png'})
    await forward(8500)
    assert.equal(hits.at(-1),'/good.m3u8')
    assert.deepEqual(await red(),['故障台'])
    await forward(8500)
    assert.equal(hits.at(-1),'/slow.m3u8')
    await page.evaluate(()=>window.dispatchEvent(new Event('pause')))
    await forward(40000)
    assert.equal(hits.length,4)
    await page.reload()
    await tune('正在看')
    await forward(16000)
    assert.equal(hits.at(-1),'/slow.m3u8')
    await forward(8500)
    assert.deepEqual(hits,['/bad1.m3u8','/bad2.m3u8','/good.m3u8','/slow.m3u8','/slow.m3u8','/last.m3u8'])
    await forward(6*86400000)
    assert.equal(hits.length,6)
    await tune('故障台')
    assert.ok(!(await red()).includes('故障台'))
    await forward(86400000+1000)
    await forward(9000)
    assert.equal(hits[6],'/bad2.m3u8',JSON.stringify(hits))
    assert.equal(hits.filter(u=>u==='/bad1.m3u8').length,1)
    assert.deepEqual(errors,[])
    console.log('PASS filters, 15s delay, 8s spacing, mainland exclusion, deduplication, interrupted probe, resume, weekly expiry and live recovery')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
