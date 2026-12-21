// Stress test channel navigation and exercise real HLS requests against a local, media-free server.
const {_electron}=require('playwright-core')
const path=require('node:path')
const assert=require('node:assert/strict')
const http=require('node:http')
async function test(){
 const requests=[]
 const server=http.createServer((req,res)=>{
  requests.push(req.url)
  if(req.url==='/good.m3u8'){
    res.setHeader('Content-Type','application/vnd.apple.mpegurl')
    res.end('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:5\n#EXTINF:6,\nseg.ts')
  }else if(req.url==='/seg.ts'){
    // Leave the player buffering so we can exercise its controls and stale-request cancellation.
    const timer=setTimeout(()=>res.end(),9000)
    res.on('close',()=>clearTimeout(timer))
  }else{res.statusCode=404;res.end('not found')}
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+server.address().port+'/'
 const exe=process.argv[2]
 let app
 try{
  app=await _electron.launch({...(exe?{executablePath:path.resolve(exe)}:{}),
    args:[exe?'--user-data-dir='+path.resolve('.tools/view-'+process.pid):'.','--mute-audio'],
    env:{...process.env,XIAOJU_TEST:'1'}})
  const page=await app.firstWindow()
  const exceptions=[]
  page.on('pageerror',e=>exceptions.push(e.message))
  page.setDefaultTimeout(14000)
  const manage=()=>page.locator('.sourceOpen').click()
  const close=()=>page.getByLabel('关闭',{exact:true}).click()
  const search=page.getByLabel('搜索频道',{exact:true})
  const upload=async (name,content)=>{
    await manage()
    await page.getByRole('button',{name:'添加电视源',exact:true}).click()
    await page.locator('input[type=file]').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(content)})
    await page.locator('.scopeName').filter({hasText:name}).waitFor()
  }
  await page.locator('.channel').first().waitFor()
  await page.getByTitle('播放设置',{exact:true}).click()
  await page.getByText('铺满裁切',{exact:true}).click()
  await page.getByLabel('定时停止').selectOption('30')
  assert.equal(await page.locator('video').evaluate(v=>v.style.objectFit),'cover')
  await page.screenshot({path:'.tools/win07-tools.png'})
  await page.getByLabel('定时停止').selectOption('0')
  await page.getByText('原比例',{exact:true}).click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('video').evaluate(v=>v.volume),0.8)
  await page.keyboard.press('ArrowLeft')
  await search.fill('英国  ＢＢＣ')
  await page.locator('.rows .name').getByText('BBC News',{exact:true}).waitFor()
  assert.ok(await page.locator('.channel').count()>=1)
  await search.fill('')
  await page.getByLabel('类别',{exact:true}).selectOption({label:'新闻'})
  await page.getByLabel('国家',{exact:true}).selectOption({label:'英国'})
  assert.ok(await page.locator('.channel').count()>0)
  await page.getByTitle('定位当前频道').click()
  await page.locator('.rows .selected').waitFor()
  await page.locator('.volume').evaluate(v=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(v,'0.32')
    v.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await page.getByTitle('静音 / 取消静音').click()
  assert.equal(await page.locator('video').evaluate(v=>v.volume),0)
  await page.getByTitle('静音 / 取消静音').click()
  assert.equal(await page.locator('video').evaluate(v=>v.volume),0.32)
  await page.locator('.touch').dblclick({position:{x:106,y:108}})
  await page.locator('.isFull').waitFor()
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.screen .bigplay').count(),1)
  await page.keyboard.press('Control+f')
  await page.locator('.drawer aside').waitFor()
  await search.fill('美国 ABC')
  await page.locator('.rows .name').getByText('ABC News Live',{exact:true}).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.isFull:not(.drawer)').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.top').waitFor()
  await search.fill('')
  const large=Array.from({length:12000},(_,i)=>'样例台'+(i+1)+','+base+'l'+i+'.m3u8').join('\n')
  await upload('万台.txt',large)
  const rows=page.locator('.rows')
  await page.locator('.listHead small').getByText('12000',{exact:true}).waitFor()
  const count=()=>page.locator('.channel').count()
  const top=await count()
  await rows.evaluate(r=>{r.scrollTop=r.scrollHeight/2})
  await page.locator('.name').getByText('样例台6001',{exact:true}).waitFor()
  const middle=await count()
  await rows.evaluate(r=>{r.scrollTop=r.scrollHeight})
  await page.locator('.name').getByText('样例台12000',{exact:true}).waitFor()
  const end=await count()
  assert.ok(Math.max(top,middle,end)<60)
  console.log('12000 channels. Mounted rows (first, middle, last):',top,middle,end)
  await search.fill('样例台12000')
  assert.equal(await count(),1)
  await search.fill('')
  await page.getByText('样例台1',{exact:true}).last().waitFor()
  await upload('线路测试.txt','测试线路,'+base+'missing.m3u8#'+base+'good.m3u8')
  await manage()
  await page.getByLabel('检测 线路测试.txt',{exact:true}).click()
  await page.locator('.feed').filter({hasText:'线路测试.txt'}).getByText(/1 可达/).waitFor()
  await close()
  requests.length=0
  await page.locator('.channel').first().click()
  const wait=async route=>{
    for(let i=0;i<80&&!requests.includes(route);i++)await page.waitForTimeout(100)
    assert.ok(requests.includes(route),JSON.stringify(requests))
  }
  await wait('/good.m3u8')
  assert.equal(requests[0],'/good.m3u8')
  const pick=page.getByLabel('切换线路',{exact:true})
  assert.equal(await pick.inputValue(),'1')
  requests.length=0
  await pick.selectOption('0')
  await wait('/missing.m3u8')
  await wait('/good.m3u8')
  await page.waitForFunction(()=>document.querySelector('.linePick select')?.value==='1')
  assert.deepEqual(exceptions,[])
  console.log('PASS search, categories, restore volume, double-click fullscreen, live channel drawer, keyboard, virtual scroll, automatic and manual routes')
 }finally{
  if(app)await app.close()
  server.closeAllConnections()
  server.close()
 }
}
test().catch(e=>{console.error(e);process.exitCode=1})
