// Deterministic UI checks against bundled assets and a simulated Android media bridge.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {existsSync}=require('node:fs')
async function main(){
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    const page=await browser.newPage({viewport:{width:400,height:820}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(6000)
    let late=false,fast=false
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url())
      if(url.host!=='player.localhost'||url.pathname==='/favicon.ico')return route.abort()
      if(url.pathname==='/playlist'){
        const feed=url.searchParams.get('url')
        if(feed.includes('live.zbds.top')){
          await new Promise(r=>setTimeout(r,1300))
          late=true
        }else fast=true
        return route.fulfill({status:503,body:'offline'})
      }
      return route.fulfill({path:resolve(__dirname,'../dist',url.pathname.slice(1))})
    })
    await page.addInitScript(()=>{
      window.calls={start:[],bounds:[],volume:[],resizeVideo:[],transport:[],fullscreen:[],station:[]}
      window.Xiaoju=Object.fromEntries(Object.keys(calls).map(k=>[k,(...args)=>calls[k].push(args)]))
    })
    await page.goto('http://player.localhost/index.html')
    await page.waitForSelector('.top .spin')
    await page.waitForSelector('.top .spin',{state:'detached'})
    assert.ok(late&&fast)
    const setting=page.getByTitle('播放设置',{exact:true})
    const search=page.getByLabel('搜索频道',{exact:true})
    const signal=s=>page.evaluate(s=>window.mobileState(calls.start.at(-1)[0],s,0),s)
    const starts=()=>page.evaluate(()=>calls.start.length)
    for(const width of [320,360,400,820,1280]){
      await page.setViewportSize({width,height:width>700?680:820})
      await setting.click()
      assert.ok(await page.locator('.viewerMenu').evaluate(el=>
        el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1 &&
        [...el.querySelectorAll('.segments button')].every(b=>b.scrollWidth<=b.clientWidth+1)), 'fit menu '+width)
      await page.getByTitle('关闭播放设置').click()
    }
    await page.setViewportSize({width:400,height:820})
    await search.fill('#004')
    assert.equal(await page.locator('.channel').count(),1)
    await search.press('Enter')
    await page.waitForFunction(()=>calls.start.length===1)
    await signal('playing')
    await setting.click()
    await page.getByText('铺满裁切',{exact:true}).click()
    assert.equal(await page.evaluate(()=>calls.resizeVideo.at(-1)[0]),'cover')
    await page.getByLabel('定时停止').selectOption('15')
    await page.getByTitle('关闭播放设置').click()
    await page.context().setOffline(true)
    await signal('network')
    await page.getByText('取消重试').waitFor()
    await page.context().setOffline(false)
    await page.waitForFunction(()=>calls.start.length===2)
    await signal('playing')
    await page.getByTitle('暂停',{exact:true}).click()
    await signal('paused')
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    assert.equal(await starts(),2)
    await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+16*60000;window.dispatchEvent(new Event('resume'))})
    await page.getByText('定时结束，已停止播放').waitFor()
    assert.deepEqual(await page.evaluate(()=>calls.transport.at(-1)),['stop'])
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    assert.equal(await starts(),2)
    assert.deepEqual(errors,[])
    console.log('PASS delayed batch flush, compact tools, exact number, picture fit, network recovery, paused player and timer')
  }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
