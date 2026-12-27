// Integration test. Uses an isolated desktop profile and a loopback server, no real TV subscription.
const { _electron }=require('playwright-core')
const assert=require('node:assert/strict')
const http=require('node:http')
const openSources=require('./source-startup.cjs')
async function run(){
 let revision=1,hits=0
 const server=http.createServer((req,res)=>{
   if(req.url==='/guide.xml.gz'){
     const date=ms=>new Date(Date.now()+ms).toISOString().replace(/\D/g,'').slice(0,14)+' +0000'
     const xml='<tv><channel id="stable"><display-name>测试频道1</display-name></channel><programme channel="stable" start="'+date(-900000)+'" stop="'+date(900000)+'"><title>测试节目</title></programme></tv>'
     res.end(require('node:zlib').gzipSync(xml));return
   }
   ++hits
   res.setHeader('Content-Type','text/plain;charset=utf-8')
   if(!revision){res.end('<html>Unexpected error</html>');return}
   res.end('#EXTM3U\n#EXTINF:-1 tvg-id="stable" group-title="测试",测试频道'+revision+'\n./one.m3u8?rev='+revision)
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const source='http://127.0.0.1:'+server.address().port+'/tv.m3u'
 let app
 const started=performance.now()
 const elapsed=()=>Math.round(performance.now()-started)
 try{
  app=await _electron.launch({args:['.','--mute-audio'],env:{...process.env,XIAOJU_TEST:'1'}})
  const win=await app.firstWindow()
  const windowAt=elapsed()
  console.log('Electron first window (ms)',windowAt)
  win.setDefaultTimeout(9000)
  win.on('pageerror',e=>console.error(e.message))
  win.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
  await openSources(win,()=>elapsed()-windowAt)
  await win.getByLabel('电视源名称').fill('回环清单')
  await win.getByLabel('订阅地址').fill(source)
  await win.getByText('添加订阅',{exact:true}).click()
  await win.locator('.rows').getByText('测试频道1',{exact:true}).waitFor()
  await win.getByLabel('收藏 测试频道1',{exact:true}).click()
  assert.equal(hits,1)
  await win.locator('.sourceOpen').click()
  revision=0
  await win.getByLabel('更新 回环清单').click()
  await win.getByText(/没有有效频道/).waitFor()
  await win.reload()
  await win.getByLabel('搜索频道',{exact:true}).fill('测试频道')
  await win.locator('.rows').getByText('测试频道1',{exact:true}).waitFor()
  assert.equal(hits,2)
  revision=2
  // Move just this renderer clock past retry time to trigger the real foreground check.
  await win.evaluate(()=>{const t=Date.now();Date.now=()=>t+61000; window.dispatchEvent(new Event('online'))})
  await win.locator('.rows').getByText('测试频道2',{exact:true}).waitFor()
  assert.equal(hits,3)
  await win.getByLabel('取消收藏 测试频道2',{exact:true}).waitFor()
  await win.getByTitle('设置',{exact:true}).click()
  await win.getByLabel('节目单地址').fill(source.replace('tv.m3u','guide.xml.gz'))
  await win.getByText('同步',{exact:true}).click()
  await win.getByText(/已载入 1 个频道/).waitFor()
  await win.getByLabel('关闭',{exact:true}).click()
  await win.getByText('测试节目',{exact:true}).click()
  await win.locator('.slot').waitFor()
  await win.getByLabel('关闭',{exact:true}).click()
  await win.locator('.sourceOpen').click()
  await win.getByLabel('自动更新').selectOption('0')
  await win.getByLabel('关闭',{exact:true}).click()
  await win.evaluate(()=>{const t=Date.now();Date.now=()=>t+86400000;window.dispatchEvent(new Event('focus'))})
  await win.waitForTimeout(500)
  assert.equal(hits,3)
  await win.locator('.sourceOpen').click()
  const personal=win.locator('.feed').first()
  await personal.getByTitle('停用',{exact:true}).click()
  await personal.getByTitle('启用',{exact:true}).waitFor()
  await win.getByLabel('编辑 回环清单',{exact:true}).click()
  await win.getByLabel('修改电视源名称',{exact:true}).fill('更名清单')
  await win.getByLabel('新订阅地址',{exact:true}).fill(source.replace('tv.m3u','renewed.m3u'))
  await win.getByText('保存更改',{exact:true}).click()
  await win.getByLabel('编辑 更名清单',{exact:true}).waitFor()
  assert.equal(hits,4)
  assert.ok(await win.getByLabel('更新 更名清单',{exact:true}).isDisabled())
  await personal.getByTitle('启用',{exact:true}).click()
  await win.getByLabel('关闭',{exact:true}).click()
  await win.getByLabel('取消收藏 测试频道2',{exact:true}).waitFor()
  await win.locator('.sourceOpen').click()
  await win.getByTitle('删除电视源').first().click()
  await win.getByText('确认删除此源和缓存').click()
  await win.locator('.feed').getByText('更名清单',{exact:true}).waitFor({state:'detached'})
  await win.reload()
  await win.locator('.channel').first().waitFor()
  assert.equal(await win.locator('.rows').getByText('测试频道2',{exact:true}).count(),0)
  await win.locator('.sourceOpen').click()
  await win.locator('input[type=file]').setInputFiles({name:'样例.txt',mimeType:'text/plain',buffer:Buffer.from('演示,#genre#\n本地示例,https://example.org/live.m3u8')})
  await win.locator('.rows').getByText('本地示例',{exact:true}).waitFor()
  console.log('PASS subscribe, reject malformed feed, cache across reload, automatic retry, stable favorites, disabled interval, edit disabled subscription, delete, TXT import')
 }finally{
  if(app)await app.close()
  server.close()
 }
}
run().catch(err=>{console.error(err);process.exitCode=1})
