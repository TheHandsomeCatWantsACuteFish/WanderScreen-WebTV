const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')

// Exercise the packaged page, including its script tag and locally served assets.
module.exports=async function startup(browser){
  const asset=name=>resolve(__dirname,'../dist-tv',name)
  const html=readFileSync(asset('index.html'),'utf8')
  assert.doesNotMatch(html,/type="module"/)
  const bundle=html.match(/<script defer src="([^"]+)"/)
  assert.ok(bundle,'one classic entry point for non-module WebViews')
  for(const file of [bundle[1],'station.js']){
    const code=readFileSync(asset(file),'utf8')
    assert.doesNotMatch(code,/\?\?|\?\.[a-zA-Z_$[(]/)
  }
  const direct=JSON.parse(readFileSync(asset('direct.json'),'utf8'))
  assert.ok(direct.length>1000&&direct.some(c=>c.name==='ABC News Live'))
  assert.ok(direct.some(c=>c.name.startsWith('CCTV-1 ')))
  assert.ok(direct.every(c=>c.name&&c.urls.length&&c.urls.every(u=>
    /^https?:\/\/.+\.(m3u8|webm|mp4|m4v|ts|mp3)($|\?)/i.test(u))))

  for(const mode of ['legacy-offline','slow-network','blocked-db','bad-cache','stalled-snapshot',
    'snapshot-retry','bad-preferences','bad-autoplay']){
    const page=await browser.newPage({viewport:{width:960,height:540}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    try{
      await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.hostname!=='tv.localhost'||url.pathname==='/favicon.ico'||url.pathname==='/playlist')return route.abort()
        return route.fulfill({path:asset(url.pathname.slice(1))})
      })
      await page.addInitScript(mode=>{
        window.signals={ready:0,downloads:0,writes:0,snapshots:0,starts:0}
        if(mode==='slow-network')localStorage.tvUpdateHours='6'
        window.LivingRoom={ready(){signals.ready++}}
        if(mode==='bad-preferences'){
          localStorage.history='{}'
          localStorage.favorites='42'
          localStorage.delivery='{"mode":{},"mirror":7}'
        }
        if(mode==='bad-autoplay'){
          localStorage.tvAutoplay='"false"'
          localStorage.history=JSON.stringify([null,JSON.stringify(['public','ZhejiangInternationalChannel.cn@SD'])])
          localStorage.favorites=localStorage.history
        }
        if(mode==='bad-preferences'||mode==='bad-autoplay'||mode==='snapshot-retry')localStorage.interval='0'
        if(mode==='legacy-offline'){
          Object.defineProperty(navigator,'onLine',{value:false})
          delete Object.fromEntries
          delete String.prototype.replaceAll
          delete String.prototype.trimStart
          delete Array.prototype.flatMap
          delete Promise.prototype.finally
          delete window.AbortController
          delete window.AbortSignal
        }
        const fetch=window.fetch.bind(window)
        window.fetch=(url,...args)=>{
          const path=new URL(url,location.href).pathname
          if(path==='/regions.json'){
            signals.snapshots++
            if(mode==='stalled-snapshot')return new Promise(()=>{})
            if(mode==='snapshot-retry'&&signals.snapshots===1)return Promise.reject(Error('transient read error'))
          }
          if(path==='/playlist'){
            signals.downloads++
            return new Promise(()=>{})
          }
          return fetch(url,...args)
        }
        window.Xiaoju={bounds(){},transport(){},resizeVideo(){},start(){signals.starts++},inlineStart(){signals.starts++}}
        const store=IDBObjectStore.prototype
        const get=store.get,put=store.put
        store.get=function(key){
          if(key!=='feeds'||!['blocked-db','bad-cache'].includes(mode))return get.call(this,key)
          const request={result:[{id:'broken'}]}
          if(mode==='bad-cache')setTimeout(()=>request.onsuccess())
          else window.releaseRead=()=>request.onsuccess()
          return request
        }
        store.put=function(value,key){
          if(key==='feeds')signals.writes++
          return put.call(this,value,key)
        }
      },mode)
      await page.goto('https://tv.localhost/index.html')
      await page.waitForFunction(()=>signals.ready&&document.querySelector('.channel.focus'),null,{timeout:8500})
      if(mode==='bad-autoplay'){
        assert.equal(await page.locator('.channel.focus .number').textContent(),'004')
        assert.equal(await page.locator('.channel.focus .loved').count(),1)
      }
      if(mode==='bad-preferences'){
        await page.evaluate(()=>remoteKey('menu'))
        assert.match(await page.locator('aside').innerText(),/设置/)
        await page.evaluate(()=>remoteKey('back'))
      }
      if(mode==='snapshot-retry'){
        assert.ok(Number((await page.locator('.catalog-name small').textContent()).split('/')[1])>3000)
      }
      await page.evaluate(()=>{
        if(window.releaseRead)window.releaseRead()
        remoteKey('down')
        return new Promise(requestAnimationFrame)
      })
      assert.equal(await page.locator('.channel.focus .number').textContent(),mode==='bad-autoplay'?'005':'002',mode)
      if(mode==='legacy-offline'){
        await page.evaluate(()=>remoteText('search','央视一套'))
        assert.match(await page.locator('.channel.focus').innerText(),/CCTV-1 /)
      }
      const signals=await page.evaluate(()=>window.signals)
      assert.equal(signals.ready,1,mode)
      assert.equal(signals.starts,0,mode)
      assert.equal(signals.writes,0,mode)
      if(['snapshot-retry','stalled-snapshot'].includes(mode))assert.equal(signals.snapshots,2,mode)
      if(mode==='slow-network')assert.ok(signals.downloads>0,mode)
      else assert.equal(signals.downloads,0,mode)
      assert.deepEqual(errors,[],mode)
    }finally{await page.close()}
  }
  console.log('TV startup QA passed: legacy browser, offline, stalled updates, delayed storage, bad cache, stalled asset and direct catalogue')
}
