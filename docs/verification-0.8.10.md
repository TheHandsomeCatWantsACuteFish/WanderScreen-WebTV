# Guovin IPTV-API 线路核对记录

2026 年 12 月 27 日核对，适用于 Android 手机和 Windows 0.8.10、Android TV 0.3.13。

从 [Guovin 项目](https://github.com/Guovin/iptv-api)的主表、IPv4 和 IPv6 分表收集线路。下表按每条地址最近出现的清单标注，分别对应 [8 月 Git 归档](https://github.com/Guovin/iptv-api/commit/57ac0b5ce3998470bd9e39e4925b1c3a88302a87)、[9 月预发布附件](https://github.com/Guovin/iptv-api/releases)和 [10 月 12 日的 Pages 发布结果](https://github.com/Guovin/iptv-api/releases/tag/playlist-20261012-112551-utc-plus-0800)。同一域名下的不同地址或码率可能共享同一上游。

## 核对方法和结果

- 筛出 218 个公开 HTTPS 直播候选地址。对原清单中的部分 HTTP 链接，单独测试了同一主机和路径的 HTTPS 版本。未把任意 HTTP 地址自动转成可用线路。
- 读取直播清单和短视频分片，使用 FFmpeg 解码至少三帧。101 条通过解码，其中 47 条已在精简频道库中。对余下 54 条抽查画面，排除测试图、停播公告、播放限制、错台和无法确认身份的 12 条。例如标作 CCTV-13 和 CCTV-14 的两条河北活动信号均是测试卡。
- 收录 42 条新线路，同时保留 29 条复核过的旧线路。可查阅[随包地址](../src/guovin-verified.json)。电脑端短时抽检无法确认各地运营商及全部电视、手机型号的持续播放效果。
- 甘孜综合与泸县新闻综合曾共用一条甘孜地址，现已分开。精简模式新增 26 个频道，加上拆分出的甘孜综合，合计从 3,777 个变为 3,804 个。另去掉一条无法连接的西宁旧地址，直连和网页合计从 5,587 条变为 5,628 条。

## 新收录的 26 个频道

| 频道 | 新增线路 | 播放域名 | 清单来源 |
| --- | ---: | --- | --- |
| 东阳影视生活 | 1 | l.cztvcloud.com | 8 月归档 |
| 洞头综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 缙云新闻综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 井研综合 | 1 | tvfile.jyrmt.cn | 9 月预发布 |
| 开化国家公园 | 1 | l.cztvcloud.com | 8 月归档 |
| 兰溪新闻综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 龙泉新闻综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 滦平新闻 | 1 | jwplay.hebyun.com.cn | 10 月 Pages |
| 南京教科 | 1 | nklive.nbs.cn | 10 月 Pages |
| 南京新闻综合 | 1 | nklive.nbs.cn | 10 月 Pages |
| 普陀新闻综合 | 1 | l.cztvcloud.com | 10 月 Pages |
| 青川综合 | 1 | qcfile.qcrmt.com | 10 月 Pages |
| 青田电视台 | 1 | l.cztvcloud.com | 8 月归档 |
| 庆元综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 松阳综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 旺苍新闻综合 | 1 | channel.wcrmt.cn | 10 月 Pages |
| 文成新闻综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 武义新闻综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 新昌生活 | 1 | l.cztvcloud.com | 8 月归档 |
| 新野综合 | 1 | tvpull.dxhmt.cn | 8 月归档 |
| 荥阳综合 | 1 | tvpull.dxhmt.cn | 8 月归档 |
| 永城综合 | 1 | tvpull.dxhmt.cn | 8 月归档 |
| 余杭未来频道 | 1 | l.cztvcloud.com | 8 月归档 |
| 余杭综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 云和新闻综合 | 1 | l.cztvcloud.com | 8 月归档 |
| 镇江二套社会民生 | 1 | zjtv-wshls.homecdn.com | 8 月归档 |

## 9 个已有频道的 16 条新增线路

| 频道 | 新增线路 | 播放域名 | 清单来源 |
| --- | ---: | --- | --- |
| 河北卫视 | 1 | event.pull.hebtv.com | 10 月 Pages |
| 泸县新闻综合 | 1 | lxfile.lxxcb.cn | 10 月 Pages |
| 浙江国际 | 1 | ali-m-l.cztv.com | 9 月预发布 |
| 浙江教科 | 2 | ali-m-l.cztv.com | 10 月 Pages、8 月归档 |
| 浙江经济生活 | 3 | ali-m-l.cztv.com | 8 月归档、10 月 Pages |
| 浙江民生休闲 | 2 | ali-m-l.cztv.com | 9 月预发布、10 月 Pages |
| 浙江钱江 | 1 | ali-xwl.cztv.com | 10 月 Pages |
| 浙江卫视 | 3 | ali-m-l.cztv.com、ali-xwl.cztv.com | 8 月归档、10 月 Pages |
| 浙江新闻 | 2 | ali-m-l.cztv.com | 10 月 Pages |

## 更新复核

先在「不直连 GitHub」模式下通过公共 CDN 取得 8 月 27 日归档，再在自动模式下从 Pages 取得 10 月 12 日清单，两次合并后均保留了 71 条抽检地址。已知较旧的清单不能覆盖较新清单。电视可在「按国家更新与检测」中勾选「中国」进行手动更新，兼容模式从本地直连目录加载。
