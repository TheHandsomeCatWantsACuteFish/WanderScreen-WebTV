// Use an isolated profile even for the packaged build. Optional second path is the previous executable.
const {_electron}=require('playwright-core')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const target=process.argv[2]
const previous=process.argv[3]
if(!target)throw Error('Usage: node tests/brand.cjs <new-exe> [old-exe]')
const profile=path.resolve('.tools','brand-'+process.pid)
async function visit(executable,lang,run){
  const app=await _electron.launch({executablePath:path.resolve(executable),
    args:['--user-data-dir='+profile,'--lang='+lang,'--mute-audio']})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(12000)
    const context=await app.evaluate(({app,BrowserWindow})=>({
      profile:app.getPath('userData'),locale:app.getLocale(),title:BrowserWindow.getAllWindows()[0].getTitle()
    }))
    console.log(context)
    assert.equal(path.normalize(context.profile),profile)
    await page.locator('.channel').first().waitFor()
    await run(page,context)
  }finally{await app.close()}
}
async function checkBrand(page,context){
  assert.equal(context.title,context.locale.startsWith('zh')?'此时天涯-webTV':'WanderScreen-WebTV')
  assert.equal(await page.title(),'此时天涯')
  assert.equal(await page.locator('.top .brand').textContent(),'此时天涯')
  await page.waitForFunction(()=>document.querySelector('.top .brand img')?.naturalWidth===256)
  await page.getByTitle('设置',{exact:true}).click()
  await page.getByRole('heading',{name:'此时天涯',exact:true}).waitFor()
  assert.doesNotMatch(await page.locator('body').innerText(),/小橘电视|WanderScreen|webTV|Xiaoju/i)
  await page.getByLabel('关闭',{exact:true}).click()
}
async function run(){
  fs.mkdirSync(profile,{recursive:true})
  if(previous)await visit(previous,'zh-CN',async page=>{
    await page.locator('.collect').click()
    await page.locator('.sourceOpen').click()
    await page.locator('input[type=file]').setInputFiles({name:'旧版本地清单.txt',mimeType:'text/plain',buffer:Buffer.from('测试频道,https://example.org/test.m3u8')})
    await page.locator('.rows').getByText('测试频道',{exact:true}).waitFor()
  })
  await visit(target,'zh-CN',async (page,context)=>{
    await checkBrand(page,context)
    if(previous){
      await page.getByLabel('取消收藏 兰州文旅',{exact:true}).waitFor()
      await page.getByLabel('搜索频道',{exact:true}).fill('测试频道')
      await page.locator('.rows').getByText('测试频道',{exact:true}).waitFor()
      await page.getByLabel('搜索频道',{exact:true}).fill('')
      await page.locator('.sourceOpen').click()
      await page.getByTitle('删除电视源').first().click()
      await page.getByText('确认删除此源和缓存').click()
      await page.getByText('旧版本地清单.txt',{exact:true}).waitFor({state:'detached'})
      await page.getByLabel('关闭',{exact:true}).click()
      await page.getByLabel('取消收藏 兰州文旅',{exact:true}).click()
      await page.reload()
      await page.locator('.top .brand').waitFor()
    }
    await page.waitForFunction(()=>Number(document.querySelector('.listHead small')?.textContent)>1000&&!document.querySelector('.top .spin'))
    await page.screenshot({path:'.tools/brand-desktop.png'})
    await page.locator('.worldOpen').click()
    await page.getByRole('region',{name:'中国',exact:true}).waitFor()
    await page.screenshot({path:'.tools/brand-directory.png'})
  })
  await visit(target,'en-US',checkBrand)
  console.log('PASS short in-app name, full system names, artwork'+(previous?', old favorites and sources':''))
}
run().catch(e=>{console.error(e);process.exitCode=1})
