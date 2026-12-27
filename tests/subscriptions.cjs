// Exercise the real IndexedDB write queue with local subscription responses.
const assert=require('node:assert/strict')
const {existsSync}=require('node:fs')
const {resolve}=require('node:path')
const {chromium}=require('playwright-core')
const old='https://example.org/old.m3u?key=private-fixture'
const next='https://example.org/new.m3u?key=renewed'
const broken='https://example.org/truncated'
const errors=[]
async function fixture(browser,tv){
  const page=await browser.newPage({viewport:{width:tv?960:320,height:tv?540:780}})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.hostname!=='app.localhost'||url.pathname==='/favicon.ico'||url.pathname==='/playlist')return route.abort()
    return route.fulfill({path:resolve(__dirname,tv?'../dist-tv':'../dist',url.pathname.slice(1))})
  })
  await page.addInitScript(({old,next,broken})=>{
    localStorage.interval='0'
    localStorage.weeklyHealth='false'
    const get=IDBObjectStore.prototype.get,put=IDBObjectStore.prototype.put
    if(!localStorage.seeded){
      localStorage.seeded='1'
      localStorage.favorites=JSON.stringify([JSON.stringify(['mine','stable'])])
      IDBObjectStore.prototype.get=function(key){
        if(key!=='feeds')return get.call(this,key)
        IDBObjectStore.prototype.get=get
        const channel=(id,name)=>({id,name,group:'综合',urls:['https://example.org/'+id+'.m3u8']})
        const result=[
          {id:'mine',url:old,name:'个人频道',channels:[channel('stable','原节目')],updated:Date.now()},
          {id:'file',url:'',name:'本地列表',channels:[channel('local','文件节目')],updated:Date.now()}
        ]
        const request={result}
        setTimeout(()=>request.onsuccess())
        return request
      }
    }
    window.log={requests:[],writes:0,starts:[],edits:[],aborted:0}
    IDBObjectStore.prototype.put=function(value,key){
      if(key==='feeds'){
        log.writes++
        log.feeds=value.filter(s=>['mine','file'].includes(s.id))
      }
      return put.call(this,value,key)
    }
    const native=window.fetch.bind(window)
    window.fetch=(address,opts)=>{
      const u=new URL(address,location.href)
      if(u.pathname!=='/playlist')return native(address,opts)
      const url=u.searchParams.get('url')
      log.requests.push(url)
      const content=name=>new Response('#EXTM3U\n#EXTINF:-1 tvg-id="stable",'+name+'\nhttps://example.org/updated.m3u8')
      if(url===broken)return Promise.resolve(new Response('#EXTM3U\n#EXT-X-TARGETDURATION:8'))
      if(url===next)return Promise.resolve(content('新节目'))
      if(url==='https://example.org/list.m3u')return Promise.resolve(new Response(
        '#EXTM3U\n#EXTINF:-1 tvg-id="direct",频道原名\nhttps://example.org/real.m3u8'))
      if(url===old&&!window.hold)return Promise.resolve(content('旧地址'))
      return new Promise((resolve,reject)=>{
        opts.signal.addEventListener('abort',()=>{
          log.aborted++
          reject(new DOMException('Cancelled','AbortError'))
        })
        window.finish=()=>resolve(content('迟到的旧清单'))
      })
    }
    window.Xiaoju={bounds(){},volume(){},resizeVideo(){},fullscreen(){},transport(){},
      start:(id,url)=>log.starts.push([id,url])}
    window.LivingRoom={ready(){},edit:(field,initial)=>log.edits.push([field,initial])}
  },{old,next,broken})
  await page.goto('http://app.localhost/index.html')
  await page.locator('.channel').first().waitFor()
  return page
}
const key=(p,...keys)=>p.evaluate(keys=>keys.forEach(k=>remoteKey(k)),keys)
const stats=p=>p.evaluate(()=>log)
async function duplicate(page,tv){
  if(tv)await page.evaluate(link=>remoteText('feed',link),old+'#bookmark')
  else{
    await page.locator('.sourceOpen').click()
    await page.getByLabel('订阅地址',{exact:true}).fill(old+'#bookmark')
    await page.getByText('添加订阅',{exact:true}).click()
  }
  await page.getByText('该订阅地址已经添加',{exact:true}).waitFor({timeout:3000})
  assert.equal((await stats(page)).requests.length,0)
  assert.equal((await stats(page)).writes,0)
}
async function phone(page){
  const field=name=>page.getByLabel(name,{exact:true})
  const save=()=>page.getByText('保存更改',{exact:true}).click()
  await page.locator('.channel[title="原节目"]').click()
  await page.waitForFunction(()=>log.starts.length===1)
  await page.evaluate(()=>mobileState(log.starts[0][0],'playing',0))
  await page.locator('.sourceOpen').click()
  await field('编辑 个人频道').click()
  assert.equal(await field('新订阅地址').inputValue(),'')
  assert.ok(!(await page.locator('.dialog').innerText()).includes('private-fixture'))
  assert.ok(await page.locator('.dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  if(process.env.QA_SCREEN){
    await page.locator('.personalEditor').evaluate(el=>el.scrollIntoView({block:'center'}))
    await page.screenshot({path:process.env.QA_SCREEN+'-phone.png'})
  }
  await page.context().setOffline(true)
  await field('修改电视源名称').fill('家里常看')
  await save()
  await field('编辑 家里常看').waitFor()
  assert.deepEqual((await stats(page)).requests,[])
  await page.context().setOffline(false)
  await field('编辑 家里常看').click()
  await field('新订阅地址').fill(broken)
  await save()
  await page.locator('.personalEditor [role=alert]').waitFor()
  assert.equal((await stats(page)).writes,1)
  assert.equal((await stats(page)).feeds[0].url,old)
  await field('新订阅地址').fill('https://example.org/hanging')
  await save()
  await page.waitForFunction(()=>log.requests.length===2)
  await page.locator('.personalEditor').getByText('取消',{exact:true}).click()
  await page.waitForFunction(()=>log.aborted===1)
  assert.equal((await stats(page)).writes,1)
  await page.evaluate(()=>window.hold=true)
  await field('更新 家里常看').click()
  await page.waitForFunction(()=>log.requests.length===3)
  await field('编辑 家里常看').click()
  await field('新订阅地址').fill(next)
  await save()
  await page.waitForFunction(()=>log.aborted===2)
  await page.evaluate(()=>window.finish())
  await field('关闭').click()
  await page.locator('.channel[title="新节目"]').waitFor()
  assert.equal((await stats(page)).starts.length,1,'replacing a playlist restarted healthy playback')
  await field('取消收藏 新节目').waitFor()
  await page.evaluate(()=>mobileState(log.starts[0][0],'network',0))
  await page.waitForFunction(()=>log.starts.length===2)
  assert.equal((await stats(page)).starts[1][1],'https://example.org/updated.m3u8')
  await page.reload()
  await field('取消收藏 新节目').waitFor()
  await page.locator('.sourceOpen').click()
  await field('更新 家里常看').click()
  await page.waitForFunction(()=>log.writes===1)
  assert.deepEqual((await stats(page)).requests,[next])
}
async function localFile(page){
  await page.locator('.sourceOpen').click()
  await page.getByLabel('编辑 本地列表',{exact:true}).click()
  const input=page.getByLabel('替换本地清单',{exact:true})
  const choose=async text=>{
    await input.setInputFiles({name:'本地更新.m3u',mimeType:'text/plain',buffer:Buffer.from(text)})
    await page.getByText('保存更改',{exact:true}).click()
  }
  await choose('<html>error</html>')
  await page.locator('.personalEditor [role=alert]').waitFor()
  assert.equal((await stats(page)).writes,0)
  await choose('#EXTM3U\n#EXTINF:-1 tvg-id="local",新文件节目\nhttps://example.org/local-new.m3u8')
  await page.getByText('已保存更改').waitFor()
  const saved=await stats(page)
  assert.equal(saved.feeds[1].id,'file')
  assert.equal(saved.feeds[1].url,'')
  assert.equal(saved.requests.length,0)
  await page.reload()
  await page.locator('.channel[title="新文件节目"]').waitFor()
}
async function directId(page){
  await page.locator('.sourceOpen').click()
  await page.getByLabel('订阅地址',{exact:true}).fill('https://example.org/list.m3u')
  await page.getByText('添加订阅',{exact:true}).click()
  await page.locator('.channel[title="频道原名"]').click()
  await page.waitForFunction(()=>log.starts.length===1)
  assert.equal((await stats(page)).starts[0][1],'https://example.org/real.m3u8')
  await page.locator('.sourceOpen').click()
  await page.getByLabel('编辑 example.org',{exact:true}).click()
  await page.getByLabel('修改电视源名称',{exact:true}).fill('新清单名')
  await page.getByText('保存更改',{exact:true}).click()
  await page.getByText('已保存更改').waitFor()
  await page.getByLabel('关闭',{exact:true}).click()
  assert.equal(await page.locator('.channel[title="频道原名"]').count(),1)
}
async function tv(page){
  const edit=async (label,field,text)=>{
    const labels=await page.locator('.options .option b').allTextContents()
    const at=labels.indexOf(label)
    assert.ok(at>=0,label+' missing: '+labels.join(','))
    await key(page,...Array(labels.length).fill('up'),...Array(at).fill('down'),'ok')
    const args=(await stats(page)).edits.at(-1)
    assert.equal(args[0],field)
    if(field==='feedAddress')assert.equal(args[1],'')
    await page.evaluate(([field,value])=>remoteText(field,value),[field,text])
  }
  await key(page,'menu','down','down','ok','ok')
  if(process.env.QA_SCREEN)await page.screenshot({path:process.env.QA_SCREEN+'-tv.png'})
  await edit('修改电视源名称','feedName','客厅订阅')
  await page.waitForFunction(()=>log.writes===1)
  await page.locator('.options').waitFor()
  assert.equal((await stats(page)).requests.length,0)
  await edit('更换订阅地址','feedAddress',broken)
  await page.locator('.toast').filter({hasText:'没有有效频道'}).waitFor()
  assert.equal((await stats(page)).writes,1)
  await edit('更换订阅地址','feedAddress',next)
  await page.waitForFunction(()=>log.writes===2)
  const saved=await stats(page)
  assert.equal(saved.feeds[0].name,'客厅订阅')
  assert.equal(saved.feeds[0].url,next)
  await page.reload()
  await page.locator('.channel').filter({hasText:'新节目'}).locator('.loved').waitFor()
}
async function removeWhilePending(page){
  await key(page,'menu','down','down','ok','ok')
  const labels=await page.locator('.options .option b').allTextContents()
  const row=labels.indexOf('更换订阅地址')
  assert.ok(row>0)
  await key(page,...Array(row).fill('down'),'ok')
  await page.evaluate(()=>remoteText('feedAddress','https://example.org/slow'))
  await page.waitForFunction(()=>typeof window.finish==='function')
  await key(page,'down','ok','down','ok')
  await page.waitForFunction(()=>log.writes===1)
  await page.evaluate(()=>finish())
  await page.locator('.toast').filter({hasText:'原订阅已变更'}).waitFor()
  assert.equal((await stats(page)).writes,1)
  await page.reload()
  await page.locator('.channel').first().waitFor()
  assert.equal(await page.locator('.channel').filter({hasText:/原节目|迟到的旧清单/}).count(),0)
}
async function pending(page){
  const address='https://example.org/pending'
  await page.evaluate(link=>{
    remoteText('feed',link)
    remoteText('feed',link)
  },address)
  await page.waitForFunction(()=>typeof window.finish==='function')
  await page.evaluate(()=>finish())
  await page.waitForFunction(()=>log.writes>0)
  await page.waitForTimeout(100)
  assert.equal((await stats(page)).writes,1,'a second rapid submission created another subscription')
  assert.equal((await stats(page)).requests.length,1)
}
async function run(){
  const executablePath=[process.env.TV_CHROME,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    for(const [test,isTV] of [[directId,false],[duplicate,false],[duplicate,true],[phone,false],[localFile,false],[tv,true],[pending,true],[removeWhilePending,true]]){
      const page=await fixture(browser,isTV)
      try{await test(page,isTV);console.log('PASS',isTV?'TV':'phone',test.name)}
      catch(e){console.error('FAIL',test.name,e);process.exitCode=1}
      finally{await page.close()}
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
