<p align="center">
  <img src="public/logo.png" width="108" alt="此时天涯">
</p>

<h1 align="center">此时天涯-webTV · WanderScreen-WebTV</h1>

<p align="center">简体中文 · <a href="README.en.md">English</a></p>

<p align="center">在手机、电脑和电视上，看看此刻的远方。</p>

<p align="center">
  <a href="https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/v0.8.17"><strong>下载最新版</strong></a> ·
  <a href="docs/development.md">开发指南</a> ·
  <a href="docs/guide.md">使用指南</a> ·
  <a href="docs/tv.md">电视遥控器</a> ·
  <a href="docs/mirror.md">国内网络更新</a> ·
  <a href="docs/mainland.md">国内频道</a> ·
  <a href="LICENSE">MIT</a>
</p>

**此时天涯**是一款公益直播播放器，支持 Android 手机和平板、Windows 及 Android TV。无需注册，应用不插播广告。订阅、收藏、观看记录和节目单保存在设备本地。直播节目本身可能包含广告。

## 下载安装

| 设备 | 下载 | 使用提示 |
| --- | --- | --- |
| Android 8.0+ 手机和平板 | [0.8.17 APK](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-WebTV-0.8.17-Android.apk) | 点频道播放，全屏上下滑动换台，可锁定防误触 |
| Windows 10 / 11 x64 | [0.8.17 便携版 ZIP](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-WebTV-0.8.17-Windows-x64.zip) | 完整解压后运行 `此时天涯-webTV.exe`。↑ ↓ 换台，← → 调音量，R 换线路，L 回上一台 |
| Android TV 8.0+ 电视和盒子 | [0.3.20 电视版 APK](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-TV-0.3.20.apk) | 方向键选台，确定全屏，长按确定收藏，播放时按右键打开菜单 |

[版本说明与所有附件](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/v0.8.17) · [SHA-256 校验文件](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-0.8.17-TV-0.3.20-SHA256.txt) · [历史版本](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases)

两个 APK 均使用项目预览证书签名。升级时请选择同一平台、相同签名的安装包。手机和电视版可分别安装，数据各自保存在本机。Windows 便携包未签名。

手机和电视完整版使用系统 WebView。若电视启动时一直停在图标页，按遥控器菜单键可进入兼容模式。约 10 秒后仍未就绪时，应用也会尝试自动切换。兼容模式只提供内置直连频道，完整版的订阅和收藏仍会保留。[电视启动排查](docs/tv.md#打开应用后只看到图标)

## 新版用法

- **查找电视源**　按名称或域名搜索，可同时筛选「个人」「待重试」或「已停用」。手机和 Windows 点管理窗口的放大镜，Windows 也可按 `Ctrl+F`，电视在来源列表按右键。筛选不会缩小批量更新的范围。[操作图解](docs/guide.md#查找电视源)
- **更换订阅**　可直接[改名或更换地址](docs/guide.md#更换订阅地址或本地清单)，手机和 Windows 也能替换本地清单。新清单未通过检查时保留旧数据。频道标识不变时可继续使用原收藏和观看记录。
- **减少等待**　手机和 Windows 读取本机清单时可以先填订阅，读完再保存。来源卡片每批显示 32 个，搜索会查找完整列表。电视版优化了连续按键和长按换台。
- **按国家维护**　在「设置 → 按国家更新与检测」中勾选常看的国家，再选更新清单或检测线路。三端都记住上次选择。电视版默认关闭自动更新和后台检测。
- **继续观看**　更新时保持当前播放，断流后使用新清单切线。网络恢复后优先重试手选线路。支持把常看的频道移到收藏首位、移除单条历史记录。

![Android TV 首页与频道列表](docs/tv-home.png)

<table>
  <tr>
    <td width="27%"><img src="docs/android-tools-07.png" alt="手机播放菜单"></td>
    <td><img src="docs/windows-tools-07.png" alt="Windows 选台和画面设置"></td>
  </tr>
</table>

## 精简模式

三端默认开启。只显示和更新中国（含中国香港、中国澳门和中国台湾）、美国、英国、日本、韩国、法国、德国、加拿大、澳大利亚、新加坡、爱尔兰、奥地利、朝鲜、新西兰、意大利，以及未标注的频道。进入「设置 → 精简模式」可恢复完整频道库。范围外的订阅、收藏和观看记录会保留。两种模式都过滤标为宗教的频道。

选择「中国 → 中国大陆」后，可以进一步选择中央台、省级卫视或地方卫视，并叠加节目类别。手机和 Windows 默认在观看期间低速检测线路。电视版可在设置里单独开启自动任务。检测跳过中国大陆，每个地址七天最多一次，退出后保存进度。仅在全部线路都检测失败时，频道名才标红。详见[线路检测](docs/guide.md#线路检测)。

## 频道与线路

[精简模式内置快照](docs/coverage.md)共 **3,837 个频道**，其中 898 个有多条候选线路，共 5,693 条直连线路或网页入口。实际播放受网络、地区、时段和授权影响。在线更新后，数量会发生变化。

[0.8.9 重点地区复查](docs/verification-0.8.9.md)从原有 992 个待核对频道中选出 539 个，确认 28 个频道可以播放，其中 27 个单线路频道补入了备用源。[逐台结果](docs/recheck-0.8.9.csv)和[原始对照表](docs/recheck-0.8.8.csv)保留了当时的测试结果。

[Guovin IPTV-API](docs/verification-0.8.10.md) 与[后续来源核对](docs/verification-0.8.11.md)记录了清单来源和测试方法。后一次核对新增 65 条经过解码与画面抽查的线路，覆盖 33 个新频道和 32 个已有频道。另为 44 条旧线路接入在线更新。主清单暂时无法访问时，备用清单也可独立更新。

[0.8.7](docs/verification-0.8.7.md) 为另外 113 个频道补入 128 条线路。手机和 Windows 在「播放设置 → 线路详情」查看来源、检测情况和更新方式，电视按右键进入「选择线路」。默认会记住每台上次成功播放的线路，失效时尝试其他线路。

[0.8.4](docs/verification-0.8.4.md) 增加了央视和卫视的直连候选。美国 ABC News Live 提供自适应和省流两种选择。播放器会在本次使用期间将刚播放失败的线路后移 10 分钟，仍可手动重试。

央视主频道保留央视网和央视频入口，CCTV-8 与部分省级卫视优先尝试实测可播的直连线路。选台后在当前画面播放，失败时尝试其他候选线路。电视上按右键打开播放菜单，再选「选择线路」。安卓内嵌官网允许原站保存第一方 Cookie 以建立播放会话，第三方 Cookie 保持禁用。需要登录、存在地区限制或当前时段停播时，页面可能无法播放。

[手机设置](docs/android-lite-08.png) · [电视设置](docs/tv-lite-03.png) · [各国频道及多线路统计](docs/coverage.md) · [线路验证记录](docs/verification-0.8.11.md)

## 选台和更新

- **选台**　首页「全部」列出所有已启用来源，可组合选择国家、地区和类别。选择「中国」后，可进一步筛选中国大陆、中国香港、中国澳门和中国台湾。搜索支持频道名和 `#004` 这样的精确台号。
- **节目和线路**　支持 M3U、M3U8、TXT 和 XMLTV 节目单。优先使用近期成功的线路，播放失败时尝试备选线路。首选网页播放器的频道标有「内嵌」。[示例清单](docs/example.m3u)使用测试视频。
- **更新**　手机和 Windows 默认每 6 小时检查网络清单。应用退出后不常驻，下次打开补检。更新失败保留上次有效内容。无法直连 GitHub 时，可选择「不直连 GitHub」并点「全部更新」。Guovin 的公共 CDN 只提供历史归档，按需发布的新清单可通过原站或[自建镜像](docs/mirror.md)获取。个人订阅、节目单和播放地址不会转给清单镜像。
- **检测**　可在设置中关闭自动检测。检测读取 HLS 清单或其他地址的响应头，必要时尝试第二个码率，不下载视频分片。清单可达并不保证视频可播放。

[全球频道目录](docs/world.md) · [更多播放操作和源格式](docs/guide.md) · [国内网络和镜像配置](docs/mirror.md)

## 从源码构建

GitHub 的 **Code → Download ZIP** 包含工程文件。以下命令在 Windows x64、PowerShell 7 和 Node.js 22.12+ 或 24 环境下运行。

```powershell
git clone https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV.git
cd WanderScreen-WebTV
npm.cmd ci
npm.cmd test
npm.cmd start
```

`npm.cmd start` 会构建并启动 Windows 应用。首次安装依赖需联网下载 Electron。只预览网页时可运行 `npm.cmd run dev`，浏览器的跨域限制可能影响订阅和播放。

| 目标 | 在项目根目录执行 | 本机生成的文件 |
| --- | --- | --- |
| Windows 便携包 | `npm.cmd run windows` | `release/WanderScreen-WebTV-0.8.17-Windows-x64.zip` |
| 手机调试包 | `npm.cmd run android` | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 电视调试包 | `npm.cmd run android:tv` | `android/tv/build/outputs/apk/debug/tv-debug.apk` |

Windows 便携包请完整解压后运行 `此时天涯-webTV.exe`。Android 构建需要 JDK 17、Android SDK Platform 35、Build Tools 34.0.0 和 35.0.0，设置 `JAVA_HOME` 与 `ANDROID_HOME`。项目自带 Gradle Wrapper。调试包与不同证书签名的安装包无法直接覆盖安装。正式分发请自行管理签名，切勿提交密钥。

## 开发和验证

[开发指南](docs/development.md)列出了三端入口、更新与切线流程、离线测试、真机复测和打包校验。运行 `npm.cmd run test:source-browser` 可复测来源筛选、启动和读写失败恢复。运行 `npm.cmd run test:collections` 可检查收藏、历史记录、断网重连和列表定位。运行 `npm.cmd run test:rotation` 可复现播放中换址及重启后补齐清单。

- `src/` 包含 React 界面与共享频道逻辑。`desktop/` 使用 Electron 和 hls.js，`android/app/` 使用 Java 与 Media3。`tv/` 和 `android/tv/` 分别实现电视界面和原生遥控器适配。
- `npm.cmd run test:player` 和 `npm.cmd run test:tv` 分别验证播放操作和电视遥控器。需要 Edge 或 Chrome，可用环境变量 `TV_CHROME` 指定浏览器路径。
- `npm.cmd run test:sync`、`npm.cmd run test:health`、`npm.cmd run test:weekly` 和 `npm.cmd run test:delivery` 验证订阅同步、线路检测和更新切换。部分集成测试会连接外部网络。[测试说明](docs/verification-0.7.md)记录了此前测试包的验证范围。

内置快照用于首次启动。生成脚本会跳过带查询参数、疑似临时凭据等地址。应用仍可从上游正常更新。频道数量随来源变化，条目数包含内嵌网页线路，不能用作可播放数量。

[项目调研](docs/research.md) · [图标设计](branding/README.md) · [封面素材](docs/art.md) · [反馈问题](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/issues)

反馈时请注明平台、版本、复现步骤和实际现象。请先遮盖订阅地址、访问令牌、设备标识和个人信息。欢迎提交修复和测试。

## 许可证与内容来源

本项目原创代码采用 [MIT 许可证](LICENSE)。允许商业使用、修改和闭源再分发，复制或分发软件或其实质部分时须保留版权和许可声明。

第三方依赖、频道清单、台标和节目内容的权利归各自权利人。清单来源包括 [IPTV-org](https://github.com/iptv-org/iptv)、[Free-TV](https://github.com/Free-TV/IPTV)、[ralph2009/live](https://github.com/ralph2009/live)、[vbskycn/iptv](https://github.com/vbskycn/iptv) 和 [Guovin/iptv-api](https://github.com/Guovin/iptv-api)。另有 [Nexonic](https://github.com/nexonic-technologies/nexonic-iptv)、[澳新频道](https://github.com/zero-context/tv)、[Carl-Vince](https://github.com/Carl-Vince/iptv)、[wnhhh](https://github.com/wnhhh/iptv-list) 和 [WebViewTV 网页目录](https://github.com/qq994865664/WebViewTV)。以往增补还参考了 [WildContagion](https://github.com/WildContagion/TV)、[onairtv](https://github.com/gcardinale/onairtv-playlist)、[MarqueraPrime](https://github.com/MarqueraPrime/iptv-org) 和 [iptvjs](https://github.com/iptvjs/m3u)。本轮采用了 [Cablecast 社区电视](https://github.com/trms/cablecast-public-site)、[Sooriyan TV](https://www.sooriyantv.ca/) 和 [Channel 200](https://ch200.co.nz/watch-live/) 公布的直播地址。详见[第三方声明](public/NOTICE.txt)。

本项目不托管或转播电视信号。请只使用有权访问的来源，遵守节目方的地区和使用限制。若发现频道链接失效或需移除，可通过 Issues 提供频道名称和公开来源。
