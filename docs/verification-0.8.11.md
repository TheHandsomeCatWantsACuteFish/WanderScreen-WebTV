# 频道更新核对记录

2026 年 12 月 27 日。对应手机和 Windows 0.8.11、Android TV 0.3.14 源码。与上版相比，精简模式从 3,804 个频道增至 3,837 个，线路与网页共 5,693 条。

## 核对结果

- 从 43 个公开仓库读取了 125 份清单，包含不同国家的分表和内容有重叠的清单。按地区、台名、域名、协议等筛选后，尝试了 289 个不同的候选播放地址。
- 对 HTTPS 直播短分片使用 FFmpeg 解码至少三帧。109 条候选有视频画面，再按台标、画面、地区和来源筛选。没有收录彩条、无信号、身份不明、与频道名不符、宗教类或超出本轮范围的地址。
- 最终新增 65 条线路，其中 33 条对应新收录频道，32 条用于已有频道。本次离线快照没有移除上版的播放地址。短时解码结果不能保证持续可用。不同地区、运营商和设备可能有不同结果，部分线路是同一服务的不同码率。
- 除新增的 65 条，另为原有的 44 条线路匹配了在线清单。对这 44 条做的是更新匹配核对。完整的地址、目录标识和上游台名见[来源表](../src/line-catalog.json)。

## 上游及自动更新

| 仓库 | 清单路径 | 核对时最近一次文件提交（UTC） | 新增线路 | 旧线路接入更新 |
| --- | --- | --- | ---: | ---: |
| [huangsuming/iptv](https://github.com/huangsuming/iptv/blob/main/list/tvlist.m3u8) | list/tvlist.m3u8 | 2026-09-26 | 30 | 0 |
| [akiralereal/iptv](https://github.com/akiralereal/iptv/blob/main/IPTV.m3u) | IPTV.m3u | 2026-12-20 | 3 | 0 |
| [MazinAlzubaidi/canada-m3u-playlist](https://github.com/MazinAlzubaidi/canada-m3u-playlist/blob/main/canada.m3u) | canada.m3u | 2026-12-17 | 1 | 0 |
| [Metruee/IPTV4self](https://github.com/Metruee/IPTV4self/blob/main/output/cn.m3u) | output/cn.m3u | 2026-12-26 | 4 | 0 |
| [IMAN-Py/open-tv-atlas](https://github.com/IMAN-Py/open-tv-atlas/blob/main/playlists/eng/all.m3u) | playlists/eng/all.m3u | 2026-12-26 | 2 | 32 |
| [theflyingdutch789/iptv-verified](https://github.com/theflyingdutch789/iptv-verified/blob/main/countries/us.m3u) | countries/us.m3u | 2026-12-26 | 1 | 0 |
| [suxuang/myIPTV](https://github.com/suxuang/myIPTV/blob/main/ipv4.m3u) | ipv4.m3u | 2026-12-10 | 1 | 0 |
| [yuechan/Live](https://github.com/yuechan/Live/blob/main/GNTV.m3u) | GNTV.m3u | 2026-12-22 | 6 | 1 |
| [revuoeu/tv-streams](https://github.com/revuoeu/tv-streams/blob/master/streams/cn.m3u) | streams/cn.m3u | 2026-07-30 | 4 | 0 |
| [BuddyChewChew/app-m3u-generator](https://github.com/BuddyChewChew/app-m3u-generator/blob/main/playlists/roku_all.m3u) | playlists/roku_all.m3u | 2026-12-25 | 0 | 4 |
| [DMcFee711/free-iptv-playlist](https://github.com/DMcFee711/free-iptv-playlist/blob/main/free_channels.m3u) | free_channels.m3u | 2026-12-14 | 0 | 7 |
| [iptv-org/iptv](https://github.com/iptv-org/iptv/blob/master/streams/cn.m3u) | streams/cn.m3u | 2026-12-25 | 4 | 0 |
| [iptv-org/iptv](https://github.com/iptv-org/iptv/blob/master/streams/us_xumo.m3u) | streams/us_xumo.m3u | 2026-12-23 | 9 | 0 |

以上 13 个地址中，11 个为新增的更新入口，2 个复用已有 IPTV-org 清单。提交日期仅反映上游文件的变动。部分项目发布不定期，尤其是黑龙江地方台所在的 huangsuming/iptv 清单和上虞等地方台所在的 revuoeu/tv-streams 清单。

手机和 Windows 默认每 6 小时检查到期订阅。电视版沿用用户选择，自动更新默认关闭，可在设置启用或按国家手动更新。关闭自动更新时，支持在线更新的备用线路会显示「可手动更新」。多地共用的清单在一轮中复用下载结果，应用仅匹配所选地区登记的线路。更新不会下载各台的视频分片。

## 更新验证

- 分别用原站和 jsDelivr 返回的实际文件运行地区更新逻辑，两轮均匹配 109 条记录。原站和 CDN 是同一内容的两种获取方式。
- 在 Windows 测试配置中阻断其他清单，只放行上述 13 个 CDN 地址，再模拟订阅到期。六个地区包均取得备用清单，共请求这 13 个地址各一次，没有直连 GitHub。
- 主清单暂不可用时保留频道和原顺序。候选线路只允许同台名、同上游标识、同域名的唯一匹配。没有匹配或更新失败时保留上次成功地址，原始地址也可手动切回。
- 电视版验证了默认关闭、分国家手动更新、重新启用自动更新、兼容模式和遥控器操作。测试使用隔离环境，未覆盖所有手机或电视真机。

## 新加入的播放地址

| 地区 | 频道 | 变化 | 播放域名 | 更新来源 |
| --- | --- | --- | --- | --- |
| 中国大陆 | 方正综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 呼兰综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 尚志综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 通河综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 漠河综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 黑河新闻综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 依兰综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 鸡西新闻综合 | 新收录 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 虎林综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 汤原综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 海林综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 嫩江综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 穆棱综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 绥芬河综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 七台河新闻综合 | 新收录 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 勃利综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 拜泉综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 甘南综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 克东综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 龙江综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 讷河综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 泰来综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 依安综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 绥化新闻综合高清 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 青冈综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 东宁综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 望奎综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 伊春综合 | 新收录 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | 铁力综合 | 增补线路 | rmplive.hljtv.com | huangsuming/iptv |
| 中国大陆 | CGTN Documentary (1080p) | 增补线路 | english-livetx.cgtn.com | suxuang/myIPTV |
| 中国大陆 | 浙江影视娱乐 | 新收录 | ali-m-l.cztv.com | huangsuming/iptv |
| 中国大陆 | 洛阳新闻综合 | 新收录 | live.lytv.com.cn | akiralereal/iptv |
| 中国大陆 | 洛阳科教 | 新收录 | live.lytv.com.cn | akiralereal/iptv |
| 中国大陆 | 洛阳文旅 | 新收录 | live.lytv.com.cn | akiralereal/iptv |
| 中国大陆 | 吉林市新闻综合 | 新收录 | stream2.jlntv.cn | iptv-org/iptv |
| 中国大陆 | 白山新闻综合 | 新收录 | stream2.jlntv.cn | iptv-org/iptv |
| 中国大陆 | 通化新闻综合 | 新收录 | live-master.jlntv.cn | Metruee/IPTV4self |
| 中国大陆 | 石狮新闻综合 | 新收录 | live-new.chinashishi.net | Metruee/IPTV4self |
| 中国大陆 | 梅州客家生活 | 新收录 | livepull.hellohakka.cn | Metruee/IPTV4self |
| 中国大陆 | 内江综合 | 新收录 | njzb.scnj.tv | Metruee/IPTV4self |
| 中国大陆 | 南京文旅纪录 | 新收录 | nklive.nbs.cn | yuechan/Live |
| 中国大陆 | 宁德文化旅游 | 新收录 | live.0593tv.cn | yuechan/Live |
| 中国大陆 | 上虞新闻综合 | 新收录 | l.cztvcloud.com | revuoeu/tv-streams |
| 中国大陆 | 上虞新商都 | 新收录 | l.cztvcloud.com | revuoeu/tv-streams |
| 中国大陆 | 上虞经济文化 | 新收录 | l.cztvcloud.com | revuoeu/tv-streams |
| 中国大陆 | 农安新闻综合 | 新收录 | stream2.jlntv.cn | iptv-org/iptv |
| 中国大陆 | 嵊州综合 | 新收录 | l.cztvcloud.com | revuoeu/tv-streams |
| 中国大陆 | 集安综合 | 新收录 | stream2.jlntv.cn | iptv-org/iptv |
| 加拿大 | The Jack Hanna Channel · 加拿大 | 新收录 | littonjackhannah-samsungca.amagi.tv | MazinAlzubaidi/canada-m3u-playlist |
| 美国 | MeTV | 新收录 | sr-live-weigel1.akamaized.net | theflyingdutch789/iptv-verified |
| 澳大利亚 | FUEL TV · 澳大利亚 | 新收录 | amg01074-fueltv-fueltvau-samsungau-g09kq.amagi.tv | IMAN-Py/open-tv-atlas |
| 新西兰 | FUEL TV · 新西兰 | 新收录 | amg01074-fueltv-fueltvnz-samsungnz-i8ani.amagi.tv | IMAN-Py/open-tv-atlas |
| 美国 | Newsmax TV (720p) | 增补线路 | nmx1ota.akamaized.net | yuechan/Live |
| 美国 | One America News Network (720p) | 增补线路 | oneamericanews-roku-us.amagi.tv | yuechan/Live |
| 美国 | Big 12 Studios | 新收录 | amg01258-raycom-amg01258c7-xumo-us-5514.playouts.now.amagi.tv | iptv-org/iptv |
| 美国 | CraftsyTV | 新收录 | linear-492.frequency.stream | iptv-org/iptv |
| 美国 | Family Feud Classic | 新收录 | amg00145-amg00145c3-xumo-us-3802.playouts.now.amagi.tv | iptv-org/iptv |
| 美国 | Property & Reno | 新收录 | linear-476.frequency.stream | iptv-org/iptv |
| 美国 | Real Disaster Channel | 新收录 | linear-475.frequency.stream | iptv-org/iptv |
| 美国 | Rig TV | 新收录 | buzzr-rigtv-xumo.amagi.tv | iptv-org/iptv |
| 美国 | True History (720p) | 增补线路 | linear-188.frequency.stream | iptv-org/iptv |
| 美国 | UFC | 新收录 | linear-893.frequency.stream | iptv-org/iptv |
| 美国 | Wild West TV | 新收录 | linear-799.frequency.stream | iptv-org/iptv |
| 美国 | Reuters TV | 增补线路 | dbrb49pjoymg4.cloudfront.net | yuechan/Live |
| 英国 | History Hit | 增补线路 | cdn-ue1-prod.tsv2.amagi.tv | yuechan/Live |

## 为已有地址补充的更新渠道

| 地区 | 目录标识 | 上游名称 | 更新来源 |
| --- | --- | --- | --- |
| 美国 | BilliardTV.us@SD | Billiard TV | BuddyChewChew/app-m3u-generator |
| 美国 | ElectricNow.us@SD | Electric Now | DMcFee711/free-iptv-playlist |
| 美国 | FilmRiseForensicFiles.us@SD | FilmRise Forensic Files | DMcFee711/free-iptv-playlist |
| 美国 | FuboSportsNetwork.us@SD | Fubo Sports Network | BuddyChewChew/app-m3u-generator |
| 美国 | Newsy.us@SD | Scripps News | IMAN-Py/open-tv-atlas |
| 美国 | NHRATV.us@SD | NHRA TV | BuddyChewChew/app-m3u-generator |
| 美国 | TheDoctors.us@HD | The Doctors | DMcFee711/free-iptv-playlist |
| 澳大利亚 | Au｜Antiques Road Trip | Antiques Road Trip | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Antiques Road Trip | Antiques Road Trip | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Antiques Road Trip | Antiques Road Trip | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Hells Kitchen | Hell's Kitchen | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Hells Kitchen | Hell's Kitchen | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜BBC News | BBC News | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Undercover Boss | Undercover Boss Global | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Deadly Women | Deadly Women | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Deadly Women | Deadly Women | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Haunt TV | HauntTV | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Haunt TV | HauntTV | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Haunt TV | HauntTV | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Haunt TV | HauntTV | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Haunt TV | HauntTV | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Moviesphere | MovieSphere | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Moviesphere | MovieSphere | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜France 24 | France 24 | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜France 24 | France 24 | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜France 24 | France 24 | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜France 24 | France 24 | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜France 24 | France 24 | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜France 24 | France 24 | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜FIFA+ | FIFA+ | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜FIFA+ | FIFA+ | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜FIFA+ | FIFA+ | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜FIFA+ | FIFA+ | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜FIFA+ | FIFA+ | IMAN-Py/open-tv-atlas |
| 澳大利亚 | Au｜Sky Racing #1 | Sky Racing 1 | IMAN-Py/open-tv-atlas |
| 美国 | Circle.us@SD | Circle | IMAN-Py/open-tv-atlas |
| 美国 | Buzzr.us@SD | Buzzr | IMAN-Py/open-tv-atlas |
| 英国 | RugbyPassTV.uk@SD | RugbyPass TV | IMAN-Py/open-tv-atlas |
| 中国大陆 | CGTNDocumentary.cn@SD | CGTN Documentary | yuechan/Live |
| 美国 | FilmRiseClassicTV.us@SD | FilmRise Classic TV | DMcFee711/free-iptv-playlist |
| 美国 | JohnnyCarsonTV.us@SD | Johnny Carson TV | DMcFee711/free-iptv-playlist |
| 美国 | TheCarolBurnettShow.us@SD | The Carol Burnett Show | DMcFee711/free-iptv-playlist |
| 美国 | Crunchyroll.us@SD | Crunchyroll | DMcFee711/free-iptv-playlist |
| 美国 | CineRomantico.us@SD | Cine Romantico | BuddyChewChew/app-m3u-generator |
