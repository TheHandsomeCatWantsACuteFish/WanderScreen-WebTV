# 此时天涯 0.8.9 · Android TV 0.3.9 重点地区复查

2026 年 12 月 22 日（北京时间）。[上轮逐台记录](recheck-0.8.8.csv)中，最初的 992 个频道有 846 个在两轮中均未确认可播。此次从中选取中国（含中国香港、中国澳门、中国台湾）、英国、美国、澳大利亚、加拿大和新西兰的 539 个频道。只统计本轮范围，原台号用于对照旧记录。

**新增 27 条实播通过的备用线路，覆盖 27 个原单线路频道。另有中国香港 RTHK TV 31 的原地址复播成功。** 539 台中仍有 511 台未确认，其中 457 台原先仅有一条线路。其他地区的 307 台不在本轮统计内。按原始目录累计，992 台中有 174 台至少一次实播通过，818 台尚未确认。原单线路组 905 台中有 156 台至少一次通过，749 台尚未确认。

[539 台逐台结果 CSV](recheck-0.8.9.csv) · [随包频道统计](coverage.md) · [上次复查](verification-0.8.8.md) · [来源与更新方式](../src/line-catalog.json)

## 按原目录地区统计

| 地区 | 待查频道 | 原单线路 | 补入新线路 | 仅原线路恢复 | 本轮未确认 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 中国大陆 | 54 | 52 | 1 | 0 | 53 |
| 中国香港 | 8 | 5 | 0 | 1 | 7 |
| 中国澳门 | 1 | 0 | 0 | 0 | 1 |
| 中国台湾 | 4 | 4 | 0 | 0 | 4 |
| 英国 | 37 | 33 | 0 | 0 | 37 |
| 美国 | 321 | 279 | 24 | 0 | 297 |
| 澳大利亚 | 56 | 54 | 0 | 0 | 56 |
| 加拿大 | 43 | 42 | 1 | 0 | 42 |
| 新西兰 | 15 | 15 | 1 | 0 | 14 |
| 合计 | 539 | 484 | 27 | 1 | 511 |

## 如何复查

- 检查 614 条原线路的 612 个不同地址，按连接失败、清单异常、媒体分片和节目版本分别复核。部分候选来自开源目录，另一些来自电视台公开页面及公开播放器。清单中重复出现的地址按实际指向核对。
- 逐条试播时只向 Windows 应用提供一个地址，避免误把切线成功算成当前线路成功。要求视频宽度大于零、播放进度增加至少 7.1 秒且帧数增加超过 50。实际入库样本中最短为 7.4 秒，最低帧数增量为 188。另行核对画面、台方标识和节目版本。部分社区频道正常播出轮换公告、会议与公共活动信息，对疑似静止的画面延长试播并再次取样。
- 通化新闻使用 [IPTV-org 中国清单](https://github.com/iptv-org/iptv/blob/master/streams/cn.m3u)。美国地方台通过 [Cablecast 开源站点](https://github.com/trms/cablecast-public-site)使用的公开播放器核对频道名称和频道号。加拿大与新西兰的新增入口取自 [Sooriyan TV](https://www.sooriyantv.ca/) 和 [Channel 200](https://ch200.co.nz/watch-live/)。
- [中国香港 RTHK TV 31](https://www.rthk.hk/tv)的两条原线路都能播放。[社区清单](https://github.com/s14685/tv/blob/main/iptvhk.txt)中另两条看似不同的码率地址最终都跳转到同一主清单，因此没有重复添加。美国 AuroraTV 两次取样均为会议结束提示，英国 STV 的媒体请求返回 403，这两条候选均未加入。
- 本轮只在 Windows 环境逐条实播。短时出画无法证明全天、跨地区或跨运营商可用。未在 Android 真机和中国内地不同运营商网络逐台验证。应用内后台巡检仍跳过中国大陆，不下载视频分片试播。

## 更新与回退

通化新闻复用已有的 IPTV-org 更新任务。其余 26 条分别随项目维护的[美国](../public/verified/us.m3u)、[加拿大](../public/verified/ca.m3u)、[新西兰](../public/verified/nz.m3u)清单更新。每条记录的 `# Source` 注明公开播放器或台方网页。新地址经维护者核对并更新清单后，应用按设置的周期拉取。应用不会自行扫描电视台网页寻找地址。

仅接受同地区清单中标题、频道标识和主机名一致的 HTTPS 线路。若同一服务商把另一个频道已登记的地址列在本台名下，更新时会拒绝替换。下载失败或匹配有歧义时保留上次有效记录。新版本自带本轮验证的地址，首次使用不依赖联网更新，个人订阅保持独立。

[随包精简目录](coverage.md)仍为 3,777 台，候选线路从 5,560 条增加到 5,587 条，多线路频道由 846 台增加到 873 台。联网对照快照仍为 4,317 台，6,351 条候选线路。两份目录均核对了新增地址、来源和旧线路保留情况。

## 新增线路的实播记录

台名链接指向台方公开入口或对应目录。表中列出每条线路较长的一次有效采样。播放进度与帧数均为增量。

| 原台号 | 频道 | 入口主机 | 播放进度 | 帧数 |
| ---: | --- | --- | ---: | ---: |
| 310 | [Tonghua TV](https://raw.githubusercontent.com/iptv-org/iptv/master/streams/cn.m3u) | stream2.jlntv.cn | 22.4 s | 564 |
| 400 | [Access Sacramento Channel 17](https://reflect-access-sacramento.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-access-sacramento.cablecast.tv | 7.4 s | 223 |
| 624 | [City of Fairfield Channel 26 · 限地区](https://reflect-fairfield-ca.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-fairfield-ca.cablecast.tv | 22.3 s | 668 |
| 626 | [City of Loveland TV](https://reflect-cityofloveland-co.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-cityofloveland-co.cablecast.tv | 7.4 s | 226 |
| 668 | [CommunityTV Channel 189 · 限地区](https://reflect-tacm.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-tacm.cablecast.tv | 7.4 s | 224 |
| 677 | [CreaTV Channel 15](https://reflect-creatv.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-creatv.cablecast.tv | 7.5 s | 224 |
| 678 | [CreaTV Channel 27](https://reflect-creatv.cablecast.tv/cablecastapi/live?channel_id=4&use_cdn=true) | reflect-creatv.cablecast.tv | 22.3 s | 672 |
| 679 | [CreaTV Channel 28](https://reflect-creatv.cablecast.tv/cablecastapi/live?channel_id=5&use_cdn=true) | reflect-creatv.cablecast.tv | 7.4 s | 222 |
| 680 | [CreaTV Channel 30](https://reflect-creatv.cablecast.tv/cablecastapi/live?channel_id=6&use_cdn=true) | reflect-creatv.cablecast.tv | 7.4 s | 223 |
| 810 | [G10TV](https://reflect-jacksonville.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-jacksonville.cablecast.tv | 7.4 s | 221 |
| 819 | [GCO.tv](https://reflect-golden-co.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-golden-co.cablecast.tv | 22.3 s | 672 |
| 857 | [HKTV · 限地区](https://reflect-hktv.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-hktv.cablecast.tv | 7.5 s | 227 |
| 900 | [KBRI-8](https://brightonco.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | brightonco.cablecast.tv | 7.5 s | 225 |
| 901 | [KCAT](https://reflect-kcat-live.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-kcat-live.cablecast.tv | 22.4 s | 678 |
| 926 | [LakeFront TV](https://reflect-lakefront-leesburgflorida.cablecast.tv/cablecastapi/live?channel_id=6&use_cdn=true) | reflect-lakefront-leesburgflorida.cablecast.tv | 7.4 s | 228 |
| 998 | [Monroe Community Media Education Channel](https://reflect-monroe-public-access.cablecast.tv/cablecastapi/live?channel_id=2&use_cdn=true) | reflect-monroe-public-access.cablecast.tv | 22.3 s | 669 |
| 999 | [Monroe Community Media Public Access Channel](https://reflect-monroe-public-access.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-monroe-public-access.cablecast.tv | 22.3 s | 670 |
| 1013 | [MSTV](https://reflect-mcsb-vod.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-mcsb-vod.cablecast.tv | 7.4 s | 226 |
| 1058 | [NCM Educational & Kids Channel](https://reflect-npa.cablecast.tv/cablecastapi/live?channel_id=2&use_cdn=true) | reflect-npa.cablecast.tv | 7.5 s | 226 |
| 1059 | [NCM Government & Politics Channel](https://reflect-npa.cablecast.tv/cablecastapi/live?channel_id=3&use_cdn=true) | reflect-npa.cablecast.tv | 7.4 s | 229 |
| 1060 | [NCM Main Channel](https://reflect-npa.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-npa.cablecast.tv | 7.4 s | 222 |
| 1278 | [SF Commons 29](https://reflect-bayarea.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-bayarea.cablecast.tv | 7.4 s | 224 |
| 1279 | [SF Commons 76](https://reflect-bayarea.cablecast.tv/cablecastapi/live?channel_id=2&use_cdn=true) | reflect-bayarea.cablecast.tv | 7.4 s | 222 |
| 1338 | [TBCN](https://reflect-tampa-bay-community.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-tampa-bay-community.cablecast.tv | 7.4 s | 227 |
| 1397 | [Thornton 8](https://reflect-thornton.cablecast.tv/cablecastapi/live?channel_id=1&use_cdn=true) | reflect-thornton.cablecast.tv | 7.4 s | 222 |
| 2993 | [Sooriyan TV](https://www.sooriyantv.ca/) | 183.giatvcdn.com | 7.5 s | 224 |
| 3392 | [Channel 200](https://ch200.co.nz/watch-live/) | d122edw1u33zd7.cloudfront.net | 7.4 s | 188 |

## 逐台记录说明

`snapshot_no` 是旧目录中的台号，`region` 与 `directory_id` 用于定位对应频道。原线路数由 `original_routes` 记录，`original_probe` 按原顺序列出检查结果。sample 表示读取到媒体样本，ended 表示清单已结束。初筛结果和播放器实测结果可能不同。

`verified_089` 为本轮是否有通过实播的地址。证据列 `evidence_089` 中，new backup 代表本次增补，original 代表原线路恢复，end card 和 media denied 分别代表结束画面和媒体访问受限，unconfirmed 包含尚未找到可试播候选的频道。筛选 `original_routes=1` 且 `verified_089=no` 可定位剩余 457 个原单线路频道。未确认不意味着频道永久停播。
