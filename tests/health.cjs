// Verify the health feature against an isolated loopback subscription with no real media.
const {_electron}=require('playwright-core')
const http=require('node:http')
const assert=require('node:assert/strict')

async function run(){
  let hits=0,headers=0,segments=0,rev=1
  const server=http.createServer((req,res)=>{
    res.setHeader('Content-Type','text/plain;charset=utf-8')
    if(req.url==='/feed'){
      res.end('#EXTM3U\n#EXTINF:-1 tvg-id="a",清单测试\nmain.m3u8?v='+rev+
        '\n#EXTINF:-1 tvg-id="b",无效清单\nfail.m3u8\n#EXTINF:-1 tvg-id="c",普通媒体\nfixture.mp4')
      return
    }
    if(req.url==='/fixture.mp4'&&req.method==='HEAD'){headers++;res.end();return}
    hits++
    if(req.url.startsWith('/main.m3u8'))res.end('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=123\nmedia.m3u8')
    else if(req.url==='/media.m3u8')res.end('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts\n'+'#EXTINF:6,\nsegment.ts\n'.repeat(22000))
    else if(req.url==='/fail.m3u8')res.end('<html>unavailable</html>')
    else {segments++;res.end('not a playlist')}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  let app
  try{
    app=await _electron.launch({args:['.','--mute-audio'],env:{...process.env,XIAOJU_TEST:'1'}})
    const page=await app.firstWindow()
    page.setDefaultTimeout(14000)
    page.on('pageerror',err=>console.error(err.message))
    const close=()=>page.getByLabel('关闭',{exact:true}).click()
    const manage=()=>page.locator('.sourceOpen').click()
    const feed=page.locator('.feed').filter({hasText:'回环线路'})
    await manage()
    await page.getByLabel('自动更新',{exact:true}).selectOption('0')
    const enabled=await page.locator('.feed:has(button[title="停用"]) .feedName strong').allTextContents()
    for(const name of enabled){
      await page.locator('.feed').filter({hasText:name}).getByTitle('停用',{exact:true}).click()
      await page.locator('.feed').filter({hasText:name}).getByTitle('启用',{exact:true}).waitFor()
    }
    await page.getByLabel('电视源名称').fill('回环线路')
    await page.getByLabel('订阅地址').fill('http://127.0.0.1:'+server.address().port+'/feed')
    await page.getByText('添加订阅',{exact:true}).click()
    await page.getByLabel('收藏 无效清单',{exact:true}).click()
    await manage()
    assert.equal(hits,0)
    await page.getByLabel('检测 回环线路').click()
    await feed.getByText(/0 未测/).waitFor()
    assert.equal(headers,1)
    assert.equal(hits,3)
    assert.equal(segments,0)
    await close()
    await page.reload()
    await page.locator('.lineDot.passed').first().waitFor()
    assert.equal(await page.locator('.lineDot.passed').count(),2)
    await page.locator('.lineDot.accent').waitFor()
    assert.equal(await page.locator('.name.unavailable').textContent(),'无效清单')
    await page.getByLabel('取消收藏 无效清单',{exact:true}).waitFor()
    assert.equal(await page.locator('.channel').count(),3)
    await manage()
    rev++
    await page.getByLabel('更新 回环线路').click()
    await feed.getByText(/1 未测/).waitFor()
    assert.equal(hits,3)
    assert.equal(await page.getByLabel('自动检测线路').isChecked(),true)
    await page.getByLabel('检测 回环线路').click()
    await feed.getByText(/0 未测/).waitFor()
    assert.equal(hits,5)
    await page.getByLabel('检测 回环线路').click()
    await page.getByText('这些线路在七天内已检测过').waitFor()
    assert.equal(hits,5)
    await page.evaluate(()=>{const t=Date.now();Date.now=()=>t+7*86400000+10;window.dispatchEvent(new Event('resume'))})
    await page.getByLabel('检测 回环线路').click()
    await page.waitForFunction(()=>!document.querySelector('.lineCheck button').disabled)
    assert.equal(hits,8)
    assert.equal(headers,2)
    assert.equal(segments,0)
    assert.equal(await page.locator('.feed .lineCheck').count(),1)
    console.log('PASS manual, weekly cooldown, header-only files, disabled sources, URL change, persistence, no video requests or lost favorites')
  }finally{
    if(app)await app.close()
    server.close()
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
