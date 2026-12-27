import {test} from 'node:test'
import assert from 'node:assert/strict'
import {filterSources,needsRetry} from '../src/sourceFilter'
import type {Source} from '../src/playlist'

function source(id:string,properties:Partial<Source>={}):Source{
  return {id,name:id,url:'https://news.example.org/watch?key=private#signed',channels:[],updated:0,...properties}
}
test('个人筛选保留本地文件和已停用的个人订阅，排除内置和地区目录',()=>{
  const local=source('file',{url:''})
  const paused=source('paused',{disabled:true})
  const list=[source('public'),source('global-index'),local,source('directory/countries/us'),paused]
  assert.deepEqual(filterSources(list,'personal',''),[local,paused])
  assert.deepEqual(filterSources(list,'disabled',''),[paused])
  assert.equal(filterSources(list,'all','  '),list)
})
test('待重试只包含启用的网络源，整份失败和部分失败都可查',()=>{
  const error=source('bad',{error:'下载失败'})
  const partial=source('partial',{pendingInputs:['region']})
  const list=[source('ok'),error,partial,source('empty',{pendingInputs:[]}),
    source('disabled',{disabled:true,error:'旧错误'}),source('file',{url:'',error:'旧错误'})]
  assert.deepEqual(list.filter(needsRetry),[error,partial])
  assert.deepEqual(filterSources(list,'retry','news.EXAMPLE'),[error,partial])
  assert.deepEqual(filterSources(list,'retry','par'),[partial])
})
test('名称和域名搜索兼容全角，忽略网址路径、参数和锚点，换址后更新索引',()=>{
  const original=source('纪实ＡＢＣ')
  const other=source('失效地址',{url:'bad link'})
  const list=[original,other]
  for(const q of [' abc ','ＮＥＷＳ.example'])assert.deepEqual(filterSources(list,'all',q),[original])
  for(const q of ['watch','private','signed','bad link'])assert.deepEqual(filterSources(list,'all',q),[])
  assert.deepEqual(filterSources(list,'personal','失效'),[other])
  const changed={...original,name:'新清单',url:'https://next.example.org'}
  assert.deepEqual(filterSources([changed],'all','news'),[])
  assert.deepEqual(filterSources([changed],'all','next'),[changed])
})
