# 此时天涯 0.8.5 与 Android TV 0.3.5 播放验证

2026 年 12 月 21 日。复核对象为[上一次检测](verification-0.8.4.md)中全部候选均报错的 992 个频道。沿用当时的精简模式联网目录及地区分类，频道号只用于本次对照。各端的当前频道顺序取决于各自最后一次同步。

| 上版线路数 | 目标频道 | 补入已实播的新线路 | 仅原线路复测通过 | 至少一条实播通过 | 未确认可播 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 一条 | 905 | 79 | 37 | 116 | 789 |
| 多条 | 87 | 11 | 4 | 15 | 72 |
| 总计 | 992 | 90 | 41 | 131 | 861 |

表内为 Windows 结果。共加入 134 条线路，其中 128 条为 HLS，6 条为[澳广视官方直播页](https://www.tdm.com.mo/zh-hant/live)。原有 905 个单线路频道分到 115 条新增线路，79 个由单线路变为多线路，17 个获得了两条或更多新增线路。29 个原单线路频道在本轮至少有两条实播成功，全部目标中有 33 个达到这一标准。同一服务的不同分发地址可能共用后台。

56 个频道的原线路在本次实播中通过，其中 15 个也获得了新线路，按频道去重后总共验证到 131 个。其余 861 个暂未验证到可播线路，不能据此认定它们在所有地区永久停播。

## 线路筛选与维护

- 查阅了 71 个公开仓库的 177 份清单，结合现有目录和台方页面，除原线路外还检查了约 1,500 个候选地址。交叉对照了 [IPTV-org](https://github.com/iptv-org/iptv)、[Free-TV](https://github.com/Free-TV/IPTV)、[KodiNerds](https://github.com/jnk22/kodinerds-iptv)、[iptvjs](https://github.com/iptvjs/m3u)、[app-m3u-generator](https://github.com/BuddyChewChew/app-m3u-generator) 和[澳新频道清单](https://github.com/zero-context/tv)等目录。
- 按地区、频道 ID、版本和节目语言核对。WDR 分开匹配地方版，澳大利亚 France 24 只保留与 [SBS 播出说明](https://www.sbs.com.au/aboutus/2025/06/30/sbs-on-demand-boosts-global-news-offering-with-launch-of-france-24-fast-channel/)一致的英语版。淘汰了只有预告、静态占位、同名异台和实播失败的候选。不同平台分发的主题频道可能有广告、清晰度或节目时序差异，未逐分钟比对节目单。
- [增补表](../src/reserves.json)随应用发布。每次更新内置目录后按完整频道标识重新匹配，优先保留上游新提供的地址，再插入备用线路。仍存在的旧故障地址移至后面。保留用户手动选择和收藏，不给个人订阅添加线路。增补表自身的修订需要更新应用。
- 用上版 4,317 个频道的联网目录回放同步流程，90 个目标频道均匹配增补表。安装包[离线快照](coverage.md)可直接匹配 88 个，其余洛阳新闻综合、洛阳科教需要先同步目录。目录可能随上游变化。

## 实播和局限

- 对 1,108 条原线路记录按地址去重，复核了 1,106 个 URL。初筛出现 466 个 HTTP 403、222 个 HTTP 404、98 个连接重置和 97 个超时。另有 27 条返回非 HLS 内容。抽查的 AuroraTV、City of Fairfield 和 CreaTV Channel 15 返回 HTTP 200，但正文是 404 错误页。未绕开地区、付费或登录限制。
- 发现 19 个频道的 20 份长时回看清单超过了旧探测器的大小上限。新版依然只分析最多 128 KiB，检查截断前的完整媒体项，避免仅因清单很长就直接判错。用户端每周探测不会下载视频分片或密钥，仍跳过中国大陆。逐条取片和解码属于本轮开发测试。
- 使用 Windows 应用播放器逐条验证新增入口，要求视频有宽度、播放时间推进至少 2.6 秒且视频帧数增加超过 12。所有新增入口至少一次通过。对 6 个澳广视页面还核对了节目页选中台号，重复两轮均成功的有 2 个，其余有超时。通过表示抽测时能出画面，无法保证长期可用或声音正常。
- 从完整频道列表进行最后点播，12 / 12 个通过，包括 ABC News Live、CCTV-8、陕西卫视和部分新增线路。另有 5 / 5 个频道通过至少 24 秒、240 帧的加长检查。通过的频道有洛阳新闻综合、平泉影视、CBS News、NHK World Japan、France 24。
- Android 手机模拟器通过 Media3 核对新增直连的解码器渲染帧，84 个频道中 83 个至少有一条新增线路通过，共 88 条新增直连出画面。还复验了 16 条原线路。部分首次超时的地址重复实测才出画面。本轮手机上两次超时的频道为 RTL Super HD (576p)。
- 手机端签名安装包从 0.8.4 覆盖升级至 0.8.5，经搜索和点播确认 CBS News、ABC News Live 有画面。电视版从 0.3.4 升级到 0.3.5，CBS News 显示 4 条线路，实测前三条均出画面。自动化回归测试覆盖订阅更新、GitHub 不可达时的镜像回退、缓存恢复、手动选线、每周检测和遥控操作。
- 6 个澳广视页面在手机模拟器中仅澳视葡文进入播放状态，其他 5 个超时。网页播放器未按原生渲染帧标准统计。电视版未逐台实播。尚未在中国内地多运营商和用户真机上验证。

## 按上次目录分组

| 国家或地区 | 目标 | 新增线路可播 | 仅原线路通过 | 合计通过 | 未确认 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 美国 | 363 | 20 | 18 | 38 | 325 |
| 意大利 | 149 | 3 | 4 | 7 | 142 |
| 德国 | 91 | 17 | 12 | 29 | 62 |
| 澳大利亚 | 87 | 30 | 0 | 30 | 57 |
| 中国大陆 | 57 | 3 | 0 | 3 | 54 |
| 英国 | 47 | 7 | 3 | 10 | 37 |
| 法国 | 46 | 1 | 2 | 3 | 43 |
| 加拿大 | 45 | 0 | 2 | 2 | 43 |
| 未标注 | 29 | 1 | 0 | 1 | 28 |
| 新西兰 | 15 | 0 | 0 | 0 | 15 |
| 韩国 | 14 | 0 | 0 | 0 | 14 |
| 日本 | 13 | 0 | 0 | 0 | 13 |
| 中国香港 | 8 | 0 | 0 | 0 | 8 |
| 奥地利 | 7 | 2 | 0 | 2 | 5 |
| 中国澳门 | 7 | 6 | 0 | 6 | 1 |
| 新加坡 | 5 | 0 | 0 | 0 | 5 |
| 爱尔兰 | 5 | 0 | 0 | 0 | 5 |
| 中国台湾 | 4 | 0 | 0 | 0 | 4 |

## 90 个补充线路的频道

频道号、名称、国家或地区均沿用原目录。实播通过数包含原线路。完整 992 行明细随本地构建提供，文件名为 WanderScreen-WebTV-0.8.5-checks.csv。

| 原频道号 | 频道 | 目录分组 | 原线路 | 新增 | Windows 通过 | 新增入口域名 |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 239 | 平泉影视 | 中国大陆 | 1 | 1 | 1 | jwcdnqx.hebyun.com.cn |
| 277 | Clubbing TV | 未标注 | 1 | 1 | 1 | a-cdn.klowdtv.com |
| 457 | Animation+ (1080p) · 限地区 | 美国 | 1 | 1 | 1 | jmp2.uk |
| 482 | Backstage (1080p) | 美国 | 3 | 1 | 1 | jmp2.uk |
| 519 | Billiard TV (1080p) · 限地区 | 美国 | 1 | 1 | 1 | jmp2.uk |
| 657 | CNN Headlines (1080p) · 限地区 | 美国 | 1 | 2 | 2 | jmp2.uk |
| 735 | Electric Now (720p) | 美国 | 3 | 1 | 1 | jmp2.uk |
| 756 | FilmRise Forensic Files (720p) · 限地区 | 美国 | 1 | 1 | 1 | jmp2.uk |
| 807 | Fubo Sports Network (1080p) | 美国 | 2 | 1 | 1 | jmp2.uk |
| 852 | HerSphere (1080p) · 限地区 | 美国 | 1 | 1 | 1 | cdn-uw2-prod.tsv2.amagi.tv |
| 871 | Hungry (720p) | 美国 | 1 | 1 | 1 | wurljansonmedia.global.transmit.live |
| 924 | Laff More (1080p) · 限地区 | 美国 | 1 | 1 | 1 | wurlewscripps.global.transmit.live |
| 948 | Lone Star (1080p) | 美国 | 1 | 1 | 1 | wurlcineverse.global.transmit.live |
| 1005 | Movies! (480p) | 美国 | 1 | 1 | 1 | 2-fss-2.streamhoster.com |
| 1084 | Newsy (1080p) | 美国 | 2 | 1 | 1 | content.uplynk.com |
| 1087 | NHRA TV (1080p) | 美国 | 1 | 2 | 2 | jmp2.uk |
| 1285 | Shemaroo Bollywood (1080p) | 美国 | 3 | 1 | 1 | jmp2.uk |
| 1335 | Tapesh 2 | 美国 | 1 | 1 | 1 | iptv.tapesh.tv |
| 1373 | The Doctors (720p) · 限地区 | 美国 | 1 | 1 | 1 | jmp2.uk |
| 1414 | True History (720p) | 美国 | 1 | 1 | 2 | jmp2.uk |
| 1523 | Wired2FishTV (720p) · 限地区 | 美国 | 1 | 1 | 1 | jmp2.uk |
| 1687 | CBS News | 美国 | 1 | 3 | 3 | cbsn-us.cbsnstream.cbsnews.com、dai.google.com |
| 2135 | Mr Bean Live Action (1080p) | 英国 | 1 | 1 | 1 | amg00627-amg00627c40-rakuten-uk-5725.playouts.now.amagi.tv |
| 2203 | BBC One Ⓖ | 英国 | 1 | 1 | 1 | r.eu.cdn-redge.media |
| 2206 | BBC Four Ⓖ | 英国 | 1 | 1 | 1 | r.eu.cdn-redge.media |
| 2213 | Sky News Ⓖ | 英国 | 1 | 2 | 2 | dbrb49pjoymg4.cloudfront.net、jmp2.uk |
| 2215 | NHK World Japan | 英国 | 1 | 4 | 4 | masterpl.hls.nhkworld.jp、media-osa.hls.nhkworld.jp、nhk.lls.pbs.org、media-tyo.hls.nhkworld.jp |
| 2236 | BBC Drama · US | 英国 | 1 | 2 | 3 | linear-938.frequency.stream、jmp2.uk |
| 2242 | Jail | 英国 | 1 | 1 | 1 | langleyproductions-jail-1-us.vizio.wurl.tv |
| 2518 | CGTN Français | 法国 | 1 | 2 | 2 | francais-liveali.cgtn.com、amg01314-cgtn-amg01314c2-rakuten-us-1319.playouts.now.amagi.tv |
| 2576 | Das Erste HD (1080p) | 德国 | 2 | 2 | 3 | derste247liveint.akamaized.net、derste247livede.akamaized.net |
| 2584 | DMAX (Germany) HD (576p) | 德国 | 1 | 1 | 1 | jmp2.uk |
| 2652 | Parlamentsfernsehen 2 (1080p) · 非全天 | 德国 | 1 | 1 | 1 | cldf-hlsgw.r53.cdn.tv1.eu |
| 2697 | RTL Super HD (576p) | 德国 | 1 | 1 | 1 | dash4.antik.sk |
| 2726 | TELE 5 (576p) | 德国 | 1 | 1 | 1 | jmp2.uk |
| 2731 | TLC (Germany) (576p) | 德国 | 1 | 1 | 1 | jmp2.uk |
| 2734 | TV Mainfranken (1080p) · 非全天 | 德国 | 1 | 1 | 1 | stream01.welocal.stream |
| 2743 | WDR Fernsehen Aachen (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2744 | WDR Fernsehen Bielefeld (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2745 | WDR Fernsehen Bonn (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2746 | WDR Fernsehen Dortmund (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2747 | WDR Fernsehen Duisburg (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2748 | WDR Fernsehen Dusseldorf (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2749 | WDR Fernsehen Essen (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2750 | WDR Fernsehen Munster (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2751 | WDR Fernsehen Siegen (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 2752 | WDR Fernsehen Wuppertal (720p) · 限地区 | 德国 | 1 | 1 | 2 | wdr-live.ard-mcdn.de |
| 3057 | 9Gem (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3058 | 9Go! (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3059 | 9Life (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3072 | Ausbiz TV (720p) · 非全天 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3074 | Channel 9 (Australia) (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3075 | Channel 9 (Australia) Adelaide (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3076 | Channel 9 (Australia) Brisbane (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3077 | Channel 9 (Australia) Perth (720p) · 限地区 | 澳大利亚 | 1 | 1 | 1 | i.mjh.nz |
| 3215 | Wicked Tuna | 澳大利亚 | 2 | 3 | 4 | amg00353-amg00353c25-rakuten-us-4896.playouts.now.amagi.tv、jmp2.uk |
| 3229 | Antiques Road Trip | 澳大利亚 | 1 | 3 | 3 | d3v8uchko88gmi.cloudfront.net、jmp2.uk |
| 3231 | Hells Kitchen | 澳大利亚 | 1 | 2 | 2 | itv-hellskitchen-rakuten.amagi.tv、jmp2.uk |
| 3233 | Escape to the Country | 澳大利亚 | 1 | 1 | 1 | amg00145-amg00145c11-samsung-au-6579.playouts.now.amagi.tv |
| 3238 | Million Dollar Listing VAULT | 澳大利亚 | 1 | 2 | 2 | xumo-xumoent-ch838-coy7x.fast.nbcuni.com、jmp2.uk |
| 3245 | BBC News | 澳大利亚 | 2 | 2 | 2 | vs-hls-push-ww.live.cf.md.bbci.co.uk、jmp2.uk |
| 3248 | BBC Top Gear | 澳大利亚 | 1 | 1 | 1 | amg00793-bbcstudios-amg00793c4-lg-us-2527.playouts.now.amagi.tv |
| 3258 | BBC Food | 澳大利亚 | 1 | 1 | 1 | d74d877d.wurl.com |
| 3265 | 8 Out Of 10 Cats | 澳大利亚 | 1 | 1 | 1 | d1l7vcuh4hn9ei.cloudfront.net |
| 3273 | rookie-blue | 澳大利亚 | 1 | 1 | 1 | jmp2.uk |
| 3276 | Project Runway | 澳大利亚 | 1 | 3 | 3 | amg02189-amg02189c1-samsung-au-5798.playouts.now.amagi.tv、d2zkt0rpioct1v.cloudfront.net、jmp2.uk |
| 3280 | Undercover Boss | 澳大利亚 | 1 | 1 | 1 | all3media-international-undercoverboss-1-au.samsung.wurl.tv |
| 3282 | Highway Thru Hell | 澳大利亚 | 1 | 3 | 3 | duplpbng64yvf.cloudfront.net、amg00627-amg00627c15-rakuten-uk-4803.playouts.now.amagi.tv、jmp2.uk |
| 3285 | Deadly Women | 澳大利亚 | 1 | 2 | 2 | d1mgh147xpmgs8.cloudfront.net、jmp2.uk |
| 3289 | Haunt TV | 澳大利亚 | 1 | 6 | 6 | amg01446-blueantmediacan-haunttvaus-samsungnz-xo5xf.amagi.tv、jmp2.uk、amg01446-blueantmediacan-haunttvaussam-samsungau-vcnai.amagi.tv、bamcahaunttvrakuten.amagi.tv |
| 3293 | History & Warfare | 澳大利亚 | 1 | 1 | 1 | jmp2.uk |
| 3296 | Moviesphere | 澳大利亚 | 1 | 3 | 3 | amg00353-lionsgatestudio-moviesphere-xumo-zh5u0.amagi.tv、jmp2.uk |
| 3303 | France 24 | 澳大利亚 | 1 | 6 | 6 | live.france24.com、amg00106-france24-france24-samsunguk-qvpp8.amagi.tv、a-cdn.klowdtv.com、dash3.antik.sk、mumbai-edge.smartplaytv.in |
| 3304 | euronews | 澳大利亚 | 1 | 1 | 1 | jmp2.uk |
| 3307 | FIFA+ | 澳大利亚 | 1 | 6 | 6 | a62dad94.wurl.com、ba3e2e93.wurl.com、95cedebd.wurl.com、5d95f7d7.wurl.com、jmp2.uk |
| 3318 | Sky Racing #1 | 澳大利亚 | 1 | 1 | 1 | 636ffd31f0e12.streamlock.net |
| 3319 | Sky Racing #2 | 澳大利亚 | 1 | 1 | 1 | 636ffd31f0e12.streamlock.net |
| 3368 | ServusTV (576p) | 奥地利 | 3 | 1 | 1 | freqsyndlin.servustv.com |
| 3381 | Red Bull TV (1080p) | 奥地利 | 3 | 5 | 5 | 3ea22335.wurl.com、d1hlbgn3fph0cz.cloudfront.net、freqsyndlin.redbull.com、jmp2.uk |
| 3437 | ACI Sport TV SD (1080p) | 意大利 | 1 | 1 | 2 | webstream.multistream.it |
| 3473 | Donna TV (480p) | 意大利 | 2 | 1 | 1 | 5f11919dca3bd.streamlock.net |
| 3674 | Alma TV | 意大利 | 1 | 1 | 1 | 5f11919dca3bd.streamlock.net |
| 3890 | Canal Macau (720p) · 非全天 | 中国澳门 | 1 | 1 | 1 | www.tdm.com.mo |
| 3892 | TDM Entertainment (720p) | 中国澳门 | 1 | 1 | 1 | www.tdm.com.mo |
| 3893 | TDM Information (720p) · 非全天 | 中国澳门 | 1 | 1 | 1 | www.tdm.com.mo |
| 3894 | TDM Sports (720p) | 中国澳门 | 1 | 1 | 1 | www.tdm.com.mo |
| 3895 | TDM-Macau Satellite (720p) | 中国澳门 | 1 | 1 | 1 | www.tdm.com.mo |
| 3896 | TDM Ou Mun Macau Ch. 91 (720p) | 中国澳门 | 1 | 1 | 1 | www.tdm.com.mo |
| 4087 | 洛阳新闻综合 | 中国大陆 | 1 | 1 | 1 | live.lytv.com.cn |
| 4088 | 洛阳科教 | 中国大陆 | 1 | 1 | 1 | live.lytv.com.cn |
