import {readFileSync,writeFileSync} from 'node:fs'
import {preset,directory} from '../src/catalog'
import {globalNews} from '../src/world'
import {indexChannels,includeGlobal} from '../src/global'
import {includeChina,official} from '../src/mainland'

const rows=includeGlobal([{name:'公共频道',url:directory,id:'public',updated:0,channels:preset},globalNews],
 JSON.parse(readFileSync('public/channels.json','utf8')))
const {all}=indexChannels(includeChina(rows,JSON.parse(readFileSync('public/mainland.json','utf8'))))
const cn=all.filter(c=>c.region==='cn')
const main=official.channels.map(ch=>cn.find(c=>c.website===ch.website)!)
const report=[
 '# 中国大陆频道核对表',
 '',
 '本表按仓库内的频道快照生成。'+cn.length+' 条记录中，'+cn.filter(c=>c.urls.length).length+' 条带视频候选地址，'+cn.filter(c=>!c.urls.length).length+' 条仅有官方页面。电视源更新会改变数量。下表的“直连线路”只表示清单提供的候选地址数，实际播放受地区、授权、网络与播出时间影响。',
 '',
 '## 央视及主要卫视',
 '',
 '包含 CCTV-1 至 CCTV-17 和 CCTV-5+。省级卫视覆盖中国大陆 31 个省级行政区，上海对应东方卫视，福建对应东南卫视。另列深圳卫视。官网入口不计为直连线路。',
 '',
 '| 频道 | 直连线路 | 官方入口 |',
 '| --- | ---: | --- |',
 ...main.map(c=>'| '+c.name+' | '+c.urls.length+' | ['+(c.website!.includes('cctv.com')?'央视网':'央视频')+']('+c.website+') |'),
 '',
 '## 其他收录条目',
 '',
 '包含地方台、国际版本等。分类可重叠，海外版单独列出。部分台在测试网络无法连接。',
 '',
 '| 频道 | 主分类 | 直连线路 |',
 '| --- | --- | ---: |',
 ...cn.filter(c=>!c.website).map(c=>'| '+c.name.replaceAll('|','｜')+' | '+c.group+' | '+c.urls.length+' |')
]
writeFileSync('docs/mainland.md',report.join('\n')+'\n')
console.log('All',all.length,'Mainland',cn.length,'Official',main.length,'Web only',main.filter(c=>!c.urls.length).length)
