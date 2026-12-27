const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const regions=require('../public/regions.json')

// Exercise the shipped TV interface; intercept every network request.
module.exports=async function maintenance(browser){
  const page=await browser.newPage({viewport:{width:960,height:540}})
  page.setDefaultTimeout(8000)
  const updates=[],checks=[],errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  try{
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.hostname!=='tv.localhost'||url.pathname==='/favicon.ico')return route.abort()
      if(url.pathname!=='/playlist')return route.fulfill({path:resolve(__dirname,'../dist-tv',url.pathname.slice(1))})
      const target=url.searchParams.get('url')
      if(url.searchParams.has('probe')){
        checks.push(target)
        return route.fulfill({body:'#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\npart.ts\n'})
      }
      updates.push(target)
      const country=target.match(/^https:\/\/iptv-org\.github\.io\/iptv\/countries\/(us|uk)\.m3u$/)?.[1]
      if(!country)return route.fulfill({status:404})
      const fixture=regions['pack/'+country].filter(c=>c.provider==='org')
      const body=fixture.map(c=>'#EXTINF:-1 tvg-id="'+c.id+'",'+c.name+'\n'+c.urls[0]).join('\n')
      return route.fulfill({body:'#EXTM3U\n'+body+'\n#EXTINF:-1 tvg-id="Demo.'+country+'",Demo\nhttps://example.org/'+country+'.m3u8\n'})
    })
    await page.addInitScript(()=>{
      localStorage.interval='6'
      localStorage.weeklyHealth='true'
      localStorage.delivery=JSON.stringify({mode:'origin',mirror:''})
      window.Xiaoju={bounds(){},transport(){},start(){},resizeVideo(){}}
      window.LivingRoom={ready(){window.ready=true}}
    })
    const key=(...keys)=>page.evaluate(events=>events.forEach(k=>remoteKey(k)),keys)
    const down=count=>Array(count).fill('down')
    const ready=()=>page.waitForFunction(()=>window.ready&&localStorage.tvAutoChecks!==undefined)
    await page.goto('http://tv.localhost/index.html')
    await ready()
    assert.deepEqual(await page.evaluate(()=>[localStorage.tvAutoChecks,localStorage.tvUpdateHours]),['false','0'])
    assert.deepEqual(updates,[])
    await key('menu',...down(5),'ok','down','ok','down','ok','menu')
    assert.match(await page.locator('.option.focus').innerText(),/已选 2 个/)
    await key('ok')
    await page.waitForFunction(()=>document.querySelector('.toast')?.textContent.includes('2 个源部分更新'))
    assert.ok(updates.some(u=>u.endsWith('countries/us.m3u')))
    assert.ok(updates.some(u=>u.endsWith('countries/uk.m3u')))
    // Some backups are indexed by publisher instead of country. Only the
    // selected countries' exact feed URLs are allowed and each is fetched once.
    const backups=new Set(Object.values(require('../src/line-catalog.json').feeds)
      .filter(f=>['us','uk'].includes(f.region)).map(f=>f.url))
    assert.ok(updates.every(u=>backups.has(u)||/\/(us|uk)[/._-]|playlist_(usa|uk)\./.test(u)),updates.join('\n'))
    for(const url of backups)assert.equal(updates.filter(u=>u===url).length,1,url)
    assert.deepEqual(checks,[])
    await key('down','ok')
    await page.waitForFunction(()=>document.querySelector('.option.focus')?.textContent.includes('停止检测'))
    await page.waitForFunction(()=>/1\s*\/\s*\d+/.test(document.querySelector('.option.focus')?.textContent))
    await key('ok')
    assert.equal(checks.length,1)
    await page.waitForTimeout(950)
    assert.equal(checks.length,1,'stopping a manual scan must disarm the next probe')
    await key('back',...down(11),'ok')
    assert.equal(await page.locator('main.low-effects').count(),1)
    await page.reload()
    await ready()
    assert.equal(await page.locator('main.low-effects').count(),1)
    assert.deepEqual(await page.evaluate(()=>[localStorage.tvAutoChecks,localStorage.tvUpdateHours]),['false','0'])
    const restored=updates.length
    await key('menu',...down(5),'ok','menu')
    assert.match(await page.locator('.option.focus').innerText(),/已选 2 个/)
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.maintenanceCountries)),['us','uk'])
    assert.equal(updates.length,restored)
    assert.equal(checks.length,1)
    await key('down','down','ok','menu')
    assert.match(await page.locator('.option.focus').innerText(),/已选 0 个/)
    await key('back','back')
    await key(...down(5))
    await page.waitForFunction(()=>document.querySelector('.focus .number')?.textContent==='006')
    assert.equal(await page.locator('.channel .number').first().textContent(),'001')
    await key('down')
    await page.waitForFunction(()=>document.querySelector('.focus .number')?.textContent==='007')
    assert.equal(await page.locator('.channel .number').first().textContent(),'007')
    const prior=updates.length
    await key('menu',...down(10),'ok','up','up','up','ok','up','up','up','ok','back')
    await page.waitForFunction(()=>localStorage.tvAutoChecks==='true'&&localStorage.tvUpdateHours==='6')
    const resumed=page.waitForRequest(r=>new URL(r.url()).pathname==='/playlist')
    await page.reload()
    await ready()
    assert.deepEqual(await page.evaluate(()=>[localStorage.tvAutoChecks,localStorage.tvUpdateHours]),['true','6'])
    await resumed
    assert.ok(updates.length>prior,'opting into scheduled updates survives a restart')
    assert.deepEqual(errors,[])
    console.log('TV maintenance QA passed: opt-in after upgrade, US/UK only, manual checks, cancellation and lightweight rendering')
  }finally{await page.close()}
}
