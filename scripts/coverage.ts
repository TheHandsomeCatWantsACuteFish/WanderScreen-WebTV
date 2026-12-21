import {readFileSync,writeFileSync} from 'node:fs'
import {preset,directory} from '../src/catalog'
import {globalNews} from '../src/world'
import {indexChannels,includeGlobal,selectFeeds,countryOptions,type Item} from '../src/global'
import {includeEditions} from '../src/regional'
import {includeChina,official} from '../src/mainland'

const rows=includeGlobal([{name:'公共频道',url:directory,id:'public',updated:0,channels:preset},globalNews],
 JSON.parse(readFileSync('public/channels.json','utf8')))
const sources=includeEditions(includeChina(rows,JSON.parse(readFileSync('public/mainland.json','utf8'))),
 JSON.parse(readFileSync('public/regions.json','utf8')))
const {all}=indexChannels(selectFeeds(sources,true))
const direct=(c:Item)=>c.urls.filter(u=>!c.pages?.includes(u)).length
const counts=(list:Item[])=>[list.length,list.filter(c=>c.urls.length>1).length,list.reduce((n,c)=>n+c.urls.length,0)].join(' | ')
const stats=['# 精简模式频道覆盖','','下表统计随包快照。每个频道只计一次，多线路包含直连和内嵌播放器。在线同步后数字会变化。实际可播放数量受信号、地区、节目时段和授权影响。','','| 国家 | 频道 | 多线路频道 | 候选线路 |','| --- | ---: | ---: | ---: |',
 ...countryOptions(all).map(({name,value})=>'| '+name+' | '+counts(all.filter(c=>c.nation===value))+' |'),
 '| 总计 | '+counts(all)+' |','','中国包含中国大陆、中国香港、中国澳门和中国台湾。国内地方台的额外网页目录在更新时载入，未计入此表。']
writeFileSync('docs/coverage.md',stats.join('\n')+'\n')
const cn=all.filter(c=>c.region==='cn')
const main=official.channels.map(ch=>cn.find(c=>c.website===ch.website)!)
const report=[
 '# 中国大陆频道核对表',
 '',
 '按精简模式内置快照统计，'+cn.length+' 条记录中，'+cn.filter(c=>direct(c)).length+' 条有直连候选地址，'+cn.filter(c=>!direct(c)).length+' 条仅有内嵌网页。联网同步后可增加地方台。实际播放受地区、授权、网络与播出时间影响。',
 '',
 '## 央视及主要卫视',
 '',
 '包含 CCTV-1 至 CCTV-17 和 CCTV-5+。省级卫视覆盖中国大陆 31 个省级行政区，上海对应东方卫视，福建对应东南卫视。另列深圳卫视。官网入口不计为直连线路。',
 '',
 '| 频道 | 直连线路 | 内嵌线路 | 官方入口 |',
 '| --- | ---: | ---: | --- |',
 ...main.map(c=>'| '+c.name+' | '+direct(c)+' | '+(c.pages?.length||0)+' | ['+(c.website!.includes('cctv.com')?'央视网':'央视频')+']('+c.website+') |'),
 '',
 '## 其他收录条目',
 '',
 '包含地方台、国际版本等。分类可重叠，海外版单独列出。部分台在测试网络无法连接。',
 '',
 '| 频道 | 主分类 | 直连线路 |',
 '| --- | --- | ---: |',
 ...cn.filter(c=>!c.website).map(c=>'| '+c.name.replaceAll('|','｜')+' | '+c.group+' | '+direct(c)+' |')
]
writeFileSync('docs/mainland.md',report.join('\n')+'\n')
console.log('All',all.length,'Mainland',cn.length,'Official',main.length,'Web only',main.filter(c=>!direct(c)).length)
