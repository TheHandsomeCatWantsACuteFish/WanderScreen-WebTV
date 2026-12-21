# 0.8.4 与 Android TV 0.3.4 播放验证

## 结论

本轮在 Windows 播放器和 Android 手机模拟器上逐台抽样。两端各有 18 个央视主频道和 31 个省级主频道出现持续推进的画面。联网精简目录去重后，中央台分类中 35 个频道通过，省级卫视分类中 37 个通过、2 个未通过。另抽查 14 个国际新闻频道，均找到可播放的线路。

| 仍未播出 | 本轮现象 |
| --- | --- |
| 安多卫视 | 现有三条线路均连接失败。公开备选还出现了空清单、超时或连接重置。 |
| 东方卫视国际版 | 入口返回 HTTP 404。东方卫视国内版可播，未替代国际版。 |

这些结果是本次联网测试的短时样本。没有覆盖大陆各省运营商、所有设备或所有节目时段。标称 4K、8K 的频道按频道入口归类，本次画面样本不能验证超高清分辨率。首屏成功也无法保证整场节目可连续观看。

## 播放验证方法

- 同一批联网精简清单先确定 79 条中央台与卫视记录。合并重复的 CCTV-5+ 以及四种语言的 CGTN 入口后，保留 74 个不同频道。省级主频道包括东方卫视、东南卫视等，每个省级行政区一个主频道。深圳卫视仍在地方卫视分类。
- Windows 通过应用切台，要求视频有宽度、正在播放、时间推进至少 2 秒且累计帧数增加至少 12 帧。新版按默认顺序复测了全部 49 个主频道。广东卫视原入口尝试约 21 秒才换线，调整后约 3.8 秒通过连续画面检查。
- Android 通过独立测试包调用应用的 Media3 和隔离网页播放器。直连要求首帧和播放时间推进，短滑窗另用视频渲染计数复核。网页要求视频有画面、未暂停且多次采样的时间在推进。部分频道经重试或换线后才通过。西藏藏语卫视的清单仅保留 3 个约 3 秒的片段，时间轴会回跳，复测时记录到实际渲染计数从 5 增至 74。
- Android TV 共用播放器，使用电视模拟器验证直连和网页选台，另用签名安装包检查升级、启动和西藏藏语卫视播放。电视端未独立逐台复测全部 74 个频道。手机签名安装包从 0.8.3 覆盖升级后检查了陕西卫视画面。两份 APK 均通过 v2 和 v3 签名检查。
- 表中列出一次通过的主机名，可能来自首次测试、备用线或后续复测。线路数为联网目录中的候选总数，包含网页。主机相同的不同频道使用各自的地址或台内选项。没有保存视频、账号数据、请求参数或带签名的链接。

## 修复和边界

- 从 [Carl-Vince 的公开目录](https://github.com/Carl-Vince/iptv/blob/main/tv.m3u)和 [wnhhh 的公开目录](https://github.com/wnhhh/iptv-list/blob/main/iptv.m3u)等清单核对频道路径。为 17 个央视主频道、27 个卫视频道（含深圳）及 3 个其他频道增加独立 HTTPS 直连候选。CCTV-16 保留央视网和央视频。CCTV-6 增加 [1905 电影网](https://www.1905.com/cctv6/live/)入口，该入口在 Windows 通过，安卓未通过，安卓仍有其他实测入口。
- 央视网的 CCTV-8 在首轮出现不可播提示，改为优先直连。陕西、青海、宁夏卫视原有央视频页没有出画面，新增直连在两个播放器上均通过。国际新闻中，澳大利亚 ABC News 首轮在安卓超时，两次复测通过。美国 ABC News Live 单独测试。
- 内蒙古、江苏、江西、北京、云南的 46 条共享网页记录加入本地选台规则。仅使用已知页面上的频道菜单，无法确认选中时不把默认画面算作成功。重点复测了内蒙古、江苏和江西的部分频道。个人订阅不套用这些选台规则。
- 另外 13 个频道的原首选线路多次异常，同频道备选能返回视频分片，已调序。用户手选、近期播放结果和本机检测仍参与实际线路排序。大陆频道继续免于用户设备上的自动巡检。

## 其他频道的异常复查

从近期新增、有过失败记录或需要复核的直连线路中，扣除中央台和省级卫视的地址后，检查了 1,676 个不同地址。这批样本刻意集中于问题线路，不能据此推算全库失败率。291 条收到了可识别的视频分片，96 条受保护，未继续取片，1,289 条在本次请求中报错。其中 HTTP 403 有 572 条，HTTP 404 有 211 条，超时有 213 条，连接重置有 101 条。地区、时段、网络环境及服务端访问规则都会影响结果。

按新版目录合并到 1,433 个其他频道。其中 992 个频道本轮所有候选都报错，含 905 个单线路频道。另有 271 个收到视频分片，87 个还有未测线路，83 个有受保护的线路待判定。分片探测不验证解码。此表按批量探测当次状态统计，后续单台实播有可能成功。详细结果随本地构建提供为 WanderScreen-WebTV-0.8.4-checks.csv。

此批量检查在开发环境中单独执行，不改变用户端一周最多一次、跳过大陆、只读清单或响应头的低速检测行为。未通过的频道没有被删除，也没有将此网络的结果推送给其他用户。

## 逐台样本

### 央视主频道

| 频道 | 候选数 | Android 手机 | Windows |
| --- | ---: | --- | --- |
| CCTV-1 综合 | 5 | tv.cctv.com | tv.cctv.com |
| CCTV-2 财经 | 4 | tv.cctv.com | tv.cctv.com |
| CCTV-3 综艺 | 3 | tv.cctv.com | tv.cctv.com |
| CCTV-4 中文国际（亚洲） | 4 | tv.cctv.com | tv.cctv.com |
| CCTV-5 体育 | 3 | tv.cctv.com | tv.cctv.com |
| CCTV-5+ 体育赛事 | 4 | tv.cctv.com | tv.cctv.com |
| CCTV-6 电影 | 5 | tv.cctv.com | tv.cctv.com |
| CCTV-7 国防军事 | 4 | tv.cctv.com | tv.cctv.com |
| CCTV-8 电视剧 | 3 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| CCTV-9 纪录 | 5 | tv.cctv.com | tv.cctv.com |
| CCTV-10 科教 | 5 | tv.cctv.com | tv.cctv.com |
| CCTV-11 戏曲 | 3 | tv.cctv.com | tv.cctv.com |
| CCTV-12 社会与法 | 3 | tv.cctv.com | tv.cctv.com |
| CCTV-13 新闻 | 4 | tv.cctv.com | tv.cctv.com |
| CCTV-14 少儿 | 4 | tv.cctv.com | tv.cctv.com |
| CCTV-15 音乐 | 3 | tv.cctv.com | tv.cctv.com |
| CCTV-16 奥林匹克 | 2 | tv.cctv.com | tv.cctv.com |
| CCTV-17 农业农村 | 3 | tv.cctv.com | tv.cctv.com |

### 省级主频道

| 频道 | 候选数 | Android 手机 | Windows |
| --- | ---: | --- | --- |
| 吉林卫视 | 2 | www.yangshipin.cn | www.yangshipin.cn |
| 江西卫视 | 3 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 山东卫视 | 2 | www.yangshipin.cn | www.yangshipin.cn |
| 湖北卫视 | 3 | www.yangshipin.cn | www.yangshipin.cn |
| 重庆卫视 | 2 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 云南卫视 | 5 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 陕西卫视 | 2 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 青海卫视 | 2 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 宁夏卫视 | 2 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 新疆卫视 | 4 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 贵州卫视 | 4 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 北京卫视 | 3 | www.yangshipin.cn | www.yangshipin.cn |
| 天津卫视 | 2 | www.yangshipin.cn | www.yangshipin.cn |
| 河北卫视 | 4 | event.pull.hebtv.com | event.pull.hebtv.com |
| 山西卫视 | 3 | apphhplushttps.sxrtv.com | apphhplushttps.sxrtv.com |
| 内蒙古卫视 | 3 | www.nmtv.cn | www.nmtv.cn |
| 辽宁卫视 | 2 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 黑龙江卫视 | 4 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 东方卫视 | 4 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 江苏卫视 | 3 | live.jstv.com | live.jstv.com |
| 浙江卫视 | 6 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 安徽卫视 | 3 | www.yangshipin.cn | www.yangshipin.cn |
| 东南卫视 | 3 | live.fjtv.net | live.fjtv.net |
| 河南卫视 | 5 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 湖南卫视 | 2 | www.yangshipin.cn | www.yangshipin.cn |
| 广东卫视 | 5 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 广西卫视 | 4 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |
| 海南卫视 | 2 | www.yangshipin.cn | www.yangshipin.cn |
| 四川卫视 | 3 | www.yangshipin.cn | www.yangshipin.cn |
| 西藏卫视 | 3 | pili-live-hls-zdzz-tv.zzxwcm.cn | pili-live-hls-zdzz-tv.zzxwcm.cn |
| 甘肃卫视 | 4 | shangyan-livod-cdn.cmsrict.com | shangyan-livod-cdn.cmsrict.com |

### 其他中央台及相关频道

| 频道 | 候选数 | Android 手机 | Windows |
| --- | ---: | --- | --- |
| CCTV+ 1 (600p) · 非全天 | 1 | cd-live-stream.news.cctvplus.com | cd-live-stream.news.cctvplus.com |
| CCTV+ 2 (600p) · 非全天 | 1 | cd-live-stream.news.cctvplus.com | cd-live-stream.news.cctvplus.com |
| CCTV-4 中文国际（欧洲） | 3 | dash2.antik.sk | r.eu.cdn-redge.media |
| CGTN (1080p) | 12 | amg00405-rakutentv-cgtn-rakuten-i9tar.amagi.tv | amg00405-rakutentv-cgtn-rakuten-i9tar.amagi.tv |
| CGTN Documentary (1080p) | 7 | amg00405-rakutentv-cgtndocumentary-rakuten-0ql8j.amagi.tv | amg00405-rakutentv-cgtndocumentary-rakuten-0ql8j.amagi.tv |
| CGTN-Español | 7 | espanol.cgtn.com | espanol.cgtn.com |
| CCTV-4 中文国际（美洲） | 4 | cdnbarinas.tvzamora.com | cdnbarinas.tvzamora.com |
| CGTN-العربية | 4 | arabic.cgtn.com | arabic.cgtn.com |
| CGTN-Français | 6 | francais.cgtn.com | francais.cgtn.com |
| CGTN-Русский | 4 | russian.cgtn.com | russian.cgtn.com |
| CGTN Global Biz | 1 | fastlive.cctvplus.com | fastlive.cctvplus.com |
| CCTV-16 奥林匹克（4K） | 1 | www.yangshipin.cn | www.yangshipin.cn |
| CCTV-4K 超高清 | 2 | www.yangshipin.cn | www.yangshipin.cn |
| CCTV-8K 超高清 | 1 | www.yangshipin.cn | www.yangshipin.cn |
| CETV-1 综合教育 | 2 | www.yangshipin.cn | tv.gxtv.cn |
| CETV-2 空中课堂 | 1 | tv.gxtv.cn | tv.gxtv.cn |
| CETV-4 职业教育 | 2 | edu.cctv.com | tv.gxtv.cn |

### 其他省级卫视

| 频道 | 候选数 | Android 手机 | Windows |
| --- | ---: | --- | --- |
| 西藏藏语卫视 | 1 | live.vtibet.cn | live.vtibet.cn |
| 内蒙古蒙古语卫视 | 3 | www.nmtv.cn | www.nmtv.cn |
| 安多卫视 | 3 | 未通过 | 未通过 |
| 东方卫视国际版 | 1 | 未通过 | 未通过 |
| 大湾区卫视 | 1 | m.gdtv.cn | m.gdtv.cn |
| 大湾区卫视（海外版） | 1 | m.gdtv.cn | m.gdtv.cn |
| 海峡卫视 | 1 | www.fjtv.net | www.fjtv.net |
| 康巴卫视 | 2 | www.kangbatv.com | www.kangbatv.com |

### 国际新闻抽查

| 频道 | 候选数 | Android 手机 | Windows |
| --- | ---: | --- | --- |
| ABC News Live | 4 | abcnews-streams.akamaized.net | abcnews-streams.akamaized.net |
| BBC News | 4 | vs-hls-push-ww-live.akamaized.net | vs-hls-push-ww-live.akamaized.net |
| NBC News NOW | 6 | d1si3n1st4nkgb.cloudfront.net | d1si3n1st4nkgb.cloudfront.net |
| GB News | 12 | live-gbnews.simplestreamcdn.com | live-gbnews.simplestreamcdn.com |
| NHK WORLD JAPAN | 8 | media-osa.hls.nhkworld.jp | media-osa.hls.nhkworld.jp |
| DW English | 8 | dwamdstream102.akamaized.net | dwamdstream102.akamaized.net |
| Global News | 2 | live.corusdigitaldev.com | live.corusdigitaldev.com |
| ABC News Australia | 2 | abc-news-dmd-streams-1.akamaized.net | abc-news-dmd-streams-1.akamaized.net |
| CNA · 限地区 | 2 | d2e1asnsl7br7b.cloudfront.net | d2e1asnsl7br7b.cloudfront.net |
| Rai News 24 | 3 | d3k8wzt41aflvx.cloudfront.net | d3k8wzt41aflvx.cloudfront.net |
| France 24 西语 | 10 | live.france24.com | live.france24.com |
| Reuters TV | 6 | amg00453-reuters-amg00453c1-rakuten-uk-2110.playouts.now.amagi.tv | amg00453-reuters-amg00453c1-rakuten-uk-2110.playouts.now.amagi.tv |
| CNBC UK | 2 | amg01079-nbcuuk-amg01079c2-samsung-gb-1258.playouts.now.amagi.tv | amg01079-nbcuuk-amg01079c2-samsung-gb-1258.playouts.now.amagi.tv |
| LiveNOW from FOX | 6 | aka-live1050.delivery.roku.com | aka-live1050.delivery.roku.com |

## 回归验证

63 项单元测试通过。另检查 Windows 换线、暂停与恢复、按周续检、手动检测，以及 Android TV 遥控器导航、快速切台、收藏和设置恢复。联网测试结果随时间变化。上版检测规则见[按周续检验证](verification-0.8.3.md)。
