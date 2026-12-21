const {_electron}=require('playwright-core')
const assert=require('node:assert/strict')

async function run(){
 const app=await _electron.launch({args:['.','--mute-audio'],env:{...process.env,XIAOJU_TEST:'1'}})
 try{
  const page=await app.firstWindow()
  page.setDefaultTimeout(25000)
  page.on('pageerror',err=>console.error(err.message))
  const field=name=>page.getByLabel(name,{exact:true})
  const settle=async()=>page.waitForFunction(()=>!document.querySelector('.sourceOpen .spin'),undefined,{timeout:140000})
  const open=()=>page.locator('.sourceOpen').click()
  const close=()=>field('关闭').click()
  const probe=async block=>app.evaluate(({session},block)=>{
    const history=globalThis.trace=[]
    session.defaultSession.webRequest.onBeforeRequest({urls:['https://*/*']},(r,reply)=>{
      const u=new URL(r.url)
      const cancel=block==='all'||(block==='github'&&/(^|\.)(github\.io|github\.com|githubusercontent\.com)$/.test(u.hostname))
      history.push([u.hostname,cancel,u.pathname])
      reply({cancel})
    })
  },block)
  const requestLog=()=>app.evaluate(()=>globalThis.trace)
  const summary=()=>page.locator('.feed').evaluateAll(feeds=>feeds.map(x=>[x.querySelector('strong').textContent,x.querySelector('p').textContent,x.querySelector('.warning')?.textContent]))
  const clock=async n=>{
    await page.evaluate(n=>{
      const old=Date.now
      Date.now=()=>old()+n
      window.dispatchEvent(new Event('online'))
    },n)
    await page.waitForFunction(()=>!!document.querySelector('.sourceOpen .spin'),undefined,{polling:25,timeout:7000})
    await settle()
  }
  await field('国家').waitFor({state:'attached'})
  await settle()
  await page.screenshot({path:'.tools/cn6-home.png'})
  await probe('github')
  await clock(7*3600000)
  await open()
  const logs=await requestLog()
  assert.ok(logs.some(x=>x[1])&&logs.some(x=>x[0].endsWith('jsdelivr.net')&&!x[1]))
  for(const repo of ['gchust/iptv-daily','best-fan/iptv-sources','AdeelWajid/iptv_validated_list','CCSH/IPTV','bstillitano/free-iptv',
    'GoonhoLee/koreaiptv-auto-updater','streamline-iptv/iptv-playlists','jnk22/kodinerds-iptv','skinred78/jp-iptv-epg']){
    assert.ok(logs.some(([host,blocked,path])=>!blocked&&host.endsWith('jsdelivr.net')&&path.includes(repo+'@')),repo)
  }
  const good=await summary()
  console.log('Auto update with GitHub blocked',JSON.stringify(good))
  assert.equal(good.filter(row=>row[0].endsWith(' · 多源')).length,18)
  assert.ok(good.every(row=>!row[2]))
  assert.equal(good.filter(row=>row[1].includes('更新于')).length,23)
  await page.screenshot({path:'.tools/cn6-settings.png'})
  await field('清单更新网络').selectOption('cdn')
  await probe('github')
  await field('更新 美国 · 多源').click()
  await settle()
  const cdn=await requestLog()
  assert.ok(cdn.length&&!cdn.some(x=>x[1]))
  assert.ok(!(await summary()).some(row=>row[2]))
  await close()
  const count=await page.locator('.listHead small').textContent()
  await field('收藏 兰州文旅').click()
  await open()
  await probe('all')
  await field('更新 美国 · 多源').click()
  await page.locator('.feed').filter({hasText:'美国 · 多源'}).getByText(/继续使用原清单/).waitFor()
  await close()
  await page.reload()
  await field('取消收藏 兰州文旅').waitFor()
  await settle()
  assert.equal(await page.locator('.listHead small').textContent(),count)
  await open()
  assert.equal(await field('清单更新网络').inputValue(),'cdn')
  assert.ok((await summary()).some(row=>row[2]))
  console.log('Failed while offline', (await summary()).filter(row=>row[2]).map(row=>row[0]))
  await probe('github')
  await clock(61000)
  const remaining=(await summary()).filter(row=>row[2]).map(row=>row[0])
  console.log('After first retry',remaining)
  if(remaining.length){
    assert.deepEqual(remaining,['美国 · 多源'])
    await clock(61000)
  }
  console.log('Recovered',await requestLog())
  assert.ok(!(await summary()).some(row=>row[2]))
  await close()
  console.log('PASS CDN preference, failed mirrors, cache and favorites after restart, successful recovery')
 }finally{await app.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
