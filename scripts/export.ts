import {writeFileSync} from 'node:fs'
import {options,globalNews} from '../src/world'
const places=options('countries'), languages=options('languages')
const regions=['cn','hk','mo','tw']
const output=[
  '# 全球电视源目录',
  '',
  '此时天涯-webTV 0.6.0 · 2026-12-21 目录快照。来源为 [IPTV-org](https://github.com/iptv-org/iptv/blob/master/PLAYLISTS.md)。',
  '',
  '下方是可独立添加的地区、语言订阅。首页还会合并国内地方台和央视、卫视官网，详见[国内频道核对表](mainland.md)。',
  '',
  '点开链接可下载或查看远程清单。也可以在「此时天涯」中打开右上角的地球图标，直接搜索并筛选，或在地区订阅和语言订阅中添加单独的清单。订阅源会按设置更新，下载到本地的文件不会自动更新。',
  '',
  '广播覆盖区域可能重叠，清单中包括其他地区向此处播出的频道。目录记录不代表所有节目均能在当地播放或允许重新分发。部分链接有地域、设备、播出时段等限制。客户端目录仅选取 HTTPS 视频清单及兼容的直链。请使用可信、本人有权观看的来源。',
  '',
  '## 中国','','| 地区 | 订阅 |','| --- | --- |',
  ...regions.map(code=>places.find(x=>x.code===code)!).map(x=>'| '+x.name+' | ['+x.code+'.m3u]('+x.url+') |'),
  '','## 其他国家和地区','','| 地区 | 英文名 | 订阅 |','| --- | --- | --- |',
  ...places.filter(x=>!regions.includes(x.code)).map(x=>'| '+x.name+' | '+x.en+' | ['+x.code+'.m3u]('+x.url+') |'),
  '','## 语言（'+languages.length+'）','','| 语言 | 英文名 | 订阅 |','| --- | --- | --- |',
  ...languages.map(x=>'| '+x.name+' | '+x.en+' | ['+x.code+'.m3u]('+x.url+') |'),
]
writeFileSync('docs/world.md',output.join('\n')+'\n')
const entries=globalNews.channels.flatMap(c=>c.urls.flatMap(url=>[
  '#EXTINF:-1 tvg-id="'+c.id+'" group-title="'+c.country+'",'+c.name,url
]))
writeFileSync('release/International-News.m3u',['#EXTM3U',...entries,''].join('\n'))
