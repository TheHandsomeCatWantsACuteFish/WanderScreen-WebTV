# 小橘电视 0.1 · 开源调研与取舍

调研采用项目说明、功能文档、格式规范和公开清单抽样。下表共覆盖 10 个开源项目，另外核对了两个播放内核的资料。没有把竞品 README 中的功能声明当成独立性能测试。实际播放结果见[三端验证记录](verification-0.7.md)。

| 项目和一手资料 | 值得借鉴的能力 | 本版采用或改进的方式 |
| --- | --- | --- |
| [IPTVnator](https://github.com/4gray/iptvnator/blob/master/docs/features.md) | 启动更新、文件与远程订阅、频道搜索、XMLTV 节目单 | 两个平台都支持这些基础流程。增加使用中到期检查，避免长时间开着播放器时错过更新 |
| [Kodi IPTV Simple](https://github.com/kodi-pvr/pvr.iptvsimple/blob/Omega/README.md) | 支持定期更新、多份 M3U 和 XMLTV。该分支说明自动刷新时会停用缓存 | 本版保留上次成功的有效清单，更新失败按源退避重试。多个订阅独立刷新 |
| [Jellyfin Live TV](https://jellyfin.org/docs/general/server/live-tv/setup-guide/) | 将电视调谐器和节目指南分开配置 | 在本机分别导入频道与节目单，不要求家庭另装服务器 |
| [M3UAndroid](https://github.com/oxyroid/M3UAndroid) | 面向手机和平板的无广告播放器，使用用户自己的源 | 采用触屏单列界面、大字模式、无账号。播放器不插播广告，不集成统计 SDK |
| [Fermata](https://github.com/AndreyPavlenko/Fermata) | 收藏、播放列表及含 XMLTV 的 IPTV 扩展 | 收藏以来源和频道标识绑定。线路网址更换时尽量保留收藏，播放成功后才记录历史 |
| [Hypnotix](https://github.com/linuxmint/hypnotix) | 预设提供方，同时允许用户维护自己的来源 | 首次启动就能选台。用户可以停用公共频道、添加多份个人订阅，并按来源筛选 |
| [Open TV](https://github.com/Fredolx/open-tv) | M3U 文件、链接、快捷键、收藏、缓冲参数 | 桌面提供键盘操作、故障重连和多线路顺序切换。当前未实现录制、转播或共享 |
| [Free-TV](https://github.com/Free-TV/IPTV) | 以免费频道、质量和可维护性为清单筛选方向 | 选用少量完成播放验证的示例频道。只取配置的频道标识和对应 HTTPS 站点 |
| [IPTV-org](https://github.com/iptv-org/iptv) | 从社区目录按国家、语言、类型获取 M3U。该项目只维护指向外部站点的链接 | 从[中国区清单](https://iptv-org.github.io/iptv/countries/cn.m3u)匹配 12 个预设 ID，使用本地中文名称。用户可以独立提供授权清单。不会自动收录整个目录 |
| [IPTV-org EPG](https://github.com/iptv-org/epg) | 节目数据与频道索引可分开维护 | 用户提供自己的 XMLTV 文件网址，支持 XML 和 Gzip。客户端不采集节目网站 |

## 具体问题和处理方式

- **清单可下载，视频却无法播放**。抽样中部分网址返回了 HTML 页面、空响应或超时。首轮只检查 HTTP 状态会误判。预设频道用播放器验证分辨率和播放进度。应用运行中按需播放，避免定期探测所有视频产生流量。
- **线路变化让收藏失效**。优先以 M3U 的 tvg-id 标识频道，缺失时使用分组和频道名。同源同标识的线路按顺序去重。切换订阅、改名或提供方换 ID 可能需要重新收藏。
- **错误更新清空频道**。拒收非清单、空结果和大幅缩水的更新。原有频道数至少 5 个时，新数量不足原来一半会触发保护。写入按顺序提交到 IndexedDB，每个源的错误单独显示。超过阈值的正常精简需要核实后重新导入。
- **低门槛与隐私**。开播前只显示封面。无需登录，播放历史可关闭或清空。不请求订阅中的远程台标。默认会联网向 IPTV-org 检查预设清单，选择频道后设备直接向直播服务请求视频。关闭全局自动更新可取消定时请求，也可单独停用公共源。
- **频道和节目单错配**。按照[XMLTV DTD](https://github.com/XMLTV/xmltv/blob/master/xmltv.dtd)解析节目时刻并换算到本地时区。优先精确匹配 ID，随后尝试去掉 @ 后缀、台名和 display-name。未匹配时不编造当前节目。

## 两个平台

Windows 使用 Electron 和 [hls.js](https://github.com/video-dev/hls.js)，播放器与频道列表同时可见。窗口只载入应用资源。预加载接口限于窗口操作，禁用 Node 集成、外部导航和弹窗。单独会话允许内置前端读取跨站直播资源，取消 Cookie 和授权请求头。Android 采用本地 WebView 界面与 [Media3 ExoPlayer](https://developer.android.com/media/media3/exoplayer/hls) 原生播放。媒体和订阅限制在 HTTP(S) 路径。未实现会员认证、DRM、组播、录制或回看。手机和平板以触屏操作，独立 TV 版本另行设计。

## 公益分发边界

清单项目的[许可证](https://github.com/iptv-org/iptv/blob/master/LICENSE)与各频道的节目权利需要分别核对。本地试用版本含公开目录中的链接，尚未核实每个频道的二次分发许可。面向公众推广前请逐项取得适用授权，核对播出地区、反馈与下架流程，必要时移除预设源。应用本身不托管或转发视频。电视台原有内容可能包含广告。
