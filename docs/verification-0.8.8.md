# 此时天涯 0.8.8 · Android TV 0.3.8 播放复查

2026 年 12 月 22 日（北京时间）。对照[首次复查](verification-0.8.5.md)的联网目录，保留当时的频道 ID、地区和台号。同一频道的多条线路只计一台。台号仅供本次对照，用户设备上的台号可能不同。

[逐台记录 CSV](recheck-0.8.8.csv) · [随包频道统计](coverage.md) · [新增与历史备用线路](../src/reserves.json) · [每条线路的来源](../src/line-catalog.json)

## 复查结论

| 最初线路数 | 目标频道 | 本轮实播通过 | 本轮未确认 | 首次通过 | 上轮通过但本次未确认 | 两轮至少一次通过 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 一条 | 905 | 120 | 785 | 13 | 9 | 129 |
| 多条 | 87 | 16 | 71 | 2 | 1 | 17 |
| 合计 | 992 | 136 | 856 | 15 | 10 | 146 |

- **8 台通过新线路首次出画**。美国目录下的 CBS Sports Golazo Network、Tastemade Travel 和 Lone Star · US，日本目录下的英语 Euronews，德国的 ANIXE+ 和 Aristo TV，澳大利亚的 Sky Racing 2，以及意大利的 Italia 8 Prestige。
- **7 台原地址复测通过**。NBC KXAS-TV、DASDING 90.8、München TV、Oberpfalz TV、TV Oberfranken、TVA 和 TV Yes Italia。这些频道均来自原单线路组。
- 上轮确认的 131 台中，121 台本轮再次通过。澳大利亚 9Gem、9Go!、9Life 和 4 个 Channel 9 条目只显示访问限制提示。德国 Parlamentsfernsehen 2 只显示停播提示，意大利 Donna TV、Alma TV 在测试窗口内没有出画。这 10 台保留原记录，本次未计入通过数。
- 两轮累计仍有 846 台没有通过记录。本轮未确认的 856 台中也包含上次通过的 10 台。测试仅反映当前网络和节目时段，不能推断其他地区永久不可用。

## 新增线路

14 个目录条目共增加 16 条备用线路。原单线路组的 11 台分到其中 13 条，6 台首次获得备选。日本和澳大利亚目录中的 Euronews 原本都提供英语节目，核对了 [SBS 的语言说明](https://www.sbs.com.au/ondemand/tv-program/euronews/2386187843983)，两者共用相同的两条新线路。新增记录对应 14 个不同地址，部分地址在其他频道条目中已经存在。同一分发平台的不同地址可能共用后台。

以下为每条新增线路的单独试播结果。复测过的地址列出较长一次的有效采样，时间为播放进度的增量，帧数为视频帧计数器增量。自动更新的 6 条记录使用固定的分地区清单、标题、台号字段和主机名进行匹配。其余 10 条由版本更新维护。Aristo TV 的上游清单使用 HTTP，本次验证和纳入的是同一地址的 HTTPS 版本。

| 原台号 | 频道 | 清单来源 | 播放入口主机 | 更新方式 | 播放进度 | 帧数 |
| ---: | --- | --- | --- | --- | ---: | ---: |
| 519 | Billiard TV | iptvjs/m3u | jmp2.uk | 随版本 | 4.3 s | 130 |
| 596 | CBS Sports Golazo Network | MarqueraPrime/iptv-org | jmp2.uk | 自动 | 28.5 s | 856 |
| 924 | Laff More | WildContagion/TV | amg01438-ewscrippscompan-laffmore-tablo-c9fo3.amagi.tv | 自动 | 4.6 s | 142 |
| 1337 | Tastemade Travel | WildContagion/TV | cdn-uw2-prod.tsv2.amagi.tv | 自动 | 28.6 s | 857 |
| 1830 | Lone Star · US | iptvjs/m3u | jmp2.uk | 随版本 | 4.4 s | 133 |
| 2268 | Euronews | WildContagion/TV | cdn-euronews.akamaized.net | 随版本 | 4.4 s | 111 |
| 2268 | Euronews | iptvjs/m3u | jmp2.uk | 随版本 | 28.5 s | 713 |
| 2555 | Anixe + | WildContagion/TV | wow.anixa.tv | 自动 | 4.7 s | 117 |
| 2558 | Aristo TV | WildContagion/TV | wow.anixa.tv | 随版本 | 4.7 s | 119 |
| 3096 | Sky Racing 2 | MarqueraPrime/iptv-org | 636ffd31f0e12.streamlock.net | 自动 | 4.4 s | 133 |
| 3245 | BBC News | iptvjs/m3u | wurlrainbowmedia.global.transmit.live | 随版本 | 29.1 s | 873 |
| 3296 | Moviesphere | iptvjs/m3u | cdn-uw2-prod.tsv2.amagi.tv | 随版本 | 28.6 s | 863 |
| 3303 | France 24 | iptvjs/m3u | jmp2.uk | 随版本 | 4.4 s | 112 |
| 3304 | euronews | WildContagion/TV | cdn-euronews.akamaized.net | 随版本 | 4.4 s | 111 |
| 3304 | euronews | iptvjs/m3u | jmp2.uk | 随版本 | 28.5 s | 713 |
| 3720 | Italia 8 Prestige | gcardinale/onairtv-playlist | 64b16f23efbee.streamlock.net | 自动 | 28.6 s | 721 |

## 实测过程

1. 对 992 台的 1,108 条原线路按地址去重，检查全部 1,106 个地址。检查入口清单、子清单及可读取的媒体样本。遇到超时、大清单或需要原站播放器的情况，分别复查。对上次增补的 134 条备用线路也重新检查了入口。清单返回 200、短暂出现台标或显示网站提示均不足以确认节目播放。
2. 交叉比对 117 个来源的 590 份清单，包含以往保存的快照及本轮新读取的清单。候选库涵盖 [IPTV-org](https://github.com/iptv-org/iptv)、[Free-TV](https://github.com/Free-TV/IPTV)、[Kodinerds](https://github.com/jnk22/kodinerds-iptv)、[YueChan](https://github.com/YueChan/Live)、[ParaTV](https://github.com/Paradise-91/ParaTV) 和 [reysc](https://github.com/reysc/M3U8) 等。实际增补取自 [WildContagion](https://github.com/WildContagion/TV)、[onairtv](https://github.com/gcardinale/onairtv-playlist)、[MarqueraPrime](https://github.com/MarqueraPrime/iptv-org) 和 [iptvjs](https://github.com/iptvjs/m3u)。清单数量包含同一内容的镜像和不同快照。
3. 在 Windows 播放器中每次只提供一个待测地址，禁止测试时回退到其他线路。要求视频宽度大于零，播放进度增加至少 4.2 秒且帧数增加超过 26 帧。另行核对台标、画面和语言。开头为广告、片头或平台动画的部分候选延长至约 29 秒。排除了返回 HTML 错误页、已结束的点播清单、串台和版本不明的候选。例如一条标作 Sky News 的线路播出美国地方天气，一条标作 Radio Roma 的线路显示 Radio Mambo。
4. 短时试播无法证明整天稳定、音轨完整或所有时段的节目一致。本轮没有在中国内地多运营商环境或 Android 真机上逐台复测。应用内每周巡检仅读清单或响应头，继续跳过中国大陆，与本次人工复查分开。
5. 比较更新前后的频道索引。精简模式随包 3,777 台、5,560 条候选线路，846 台有多条线路。联网对照快照 4,317 台、6,324 条候选线路。新增 16 条均可在两份目录中定位，原有地址未丢失。已核对 6 条自动更新线路在本轮上游清单的匹配结果。个人订阅保持独立。

## 如何读取逐台记录

CSV 不含播放地址。可用 `region` 和 `directory_id` 对照增补表。下次优先筛选 `original_routes=1` 且 `verified_088=no` 的 785 台。若要排除上次已通过的频道，再限定 `verified_085=no`。

| 字段 | 含义 |
| --- | --- |
| snapshot_no / channel | 原台号和频道名 |
| original_routes / original_probe | 原线路数和逐地址初筛结果，按原顺序列出。sample 表示读到样本，protected 表示遇到加密清单。初筛与实际播放器结果可能不同 |
| verified_085 / verified_088 | 对应轮次至少有一条实播通过。no 包含未找到可试播候选的频道 |
| evidence_088 | 本轮通过的线路类型，或未确认原因。original 为原地址，previous backup 为上次备用，new backup 为本次增补，access notice 和 slate 为访问提示或占位画面 |
| added_routes / auto_update_routes / added_sources | 本次新增线路数、其中可随清单更新的数量和来源 |
| first_verified_088 | 上次未通过而本次通过 |
