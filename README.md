<p align="center">
  <img src="public/logo.png" width="108" alt="此时天涯">
</p>

<h1 align="center">此时天涯-webTV · WanderScreen-WebTV</h1>

<p align="center">简体中文 · <a href="README.en.md">English</a></p>

<p align="center">在手机、电脑和电视上，看看此刻的远方。</p>

<p align="center">
  <a href="https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/tv-v0.3.11"><strong>电视版下载</strong></a> ·
  <a href="https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/v0.8.7"><strong>手机与 Windows 下载</strong></a> ·
  <a href="docs/guide.md">使用指南</a> ·
  <a href="docs/tv.md">电视遥控器</a> ·
  <a href="docs/mirror.md">国内网络更新</a> ·
  <a href="docs/mainland.md">国内频道</a> ·
  <a href="LICENSE">MIT</a>
</p>

**此时天涯**是一款公益直播播放器，支持 Android 手机和平板、Windows 及 Android TV。无需注册，应用不插播广告。订阅、收藏、观看记录和节目单保存在设备本地。直播节目本身可能包含广告。

## Android TV 0.3.11

[下载电视版 APK](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/tv-v0.3.11/WanderScreen-TV-0.3.11.apk) · [更新说明与校验文件](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/tv-v0.3.11) · [电视操作指南](docs/tv.md)

启动时若一直停在图标页，可按遥控器菜单键进入兼容模式。首页约 10 秒仍未就绪时，应用会尝试自动切换。兼容模式使用内置直连频道，收藏和订阅会保留在完整版中。本版还修复了连接时切到后台、快速暂停与继续、重复按播放键误换线路等问题。

## 重点地区复查

**本轮首次确认 28 个频道可以播放。** 其中 27 个原单线路频道获得了实播通过的新备用源，另外 1 个是中国香港 RTHK 31 的原线路恢复。

- 从[上轮记录](docs/verification-0.8.8.md)中选出仍未确认的 539 个频道，覆盖中国（含中国香港、中国澳门、中国台湾）、英国、美国、澳大利亚、加拿大和新西兰。其中 484 个最初只有一条线路。
- 本轮新增美国地方台 24 条、中国大陆通化新闻 1 条、加拿大 Sooriyan TV 1 条、新西兰 Channel 200 1 条。均使用 Windows 播放器逐条实播，保留旧线路。当前范围内仍有 511 台未确认，其中 457 台原先只有一条线路。
- 最初的 992 台中，历轮累计有 174 台至少一次通过，818 台尚未确认。不同网络、地区和播出时段的结果会有差异。
- 这些线路已纳入手机和 Windows 版 0.8.9 源码，也已随电视版 0.3.11 发布。各平台安装包见下方下载表。

[本轮实播记录](docs/verification-0.8.9.md) · [539 台逐台结果 CSV](docs/recheck-0.8.9.csv) · [随包频道统计](docs/coverage.md) · [原始 992 台对照表](docs/recheck-0.8.8.csv)

![Android TV 首页与频道列表](docs/tv-home.png)

<table>
  <tr>
    <td width="27%"><img src="docs/android-tools-07.png" alt="手机播放菜单"></td>
    <td><img src="docs/windows-tools-07.png" alt="Windows 选台和画面设置"></td>
  </tr>
</table>

## 精简模式

三端默认开启。只显示和更新中国（含中国香港、中国澳门和中国台湾）、美国、英国、日本、韩国、法国、德国、加拿大、澳大利亚、新加坡、爱尔兰、奥地利、朝鲜、新西兰、意大利，以及未标注的频道。进入「设置 → 精简模式」可恢复完整频道库。范围外的订阅、收藏和观看记录会保留。两种模式都过滤标为宗教的频道。

选择「中国 → 中国大陆」后，可以进一步选择中央台、省级卫视或地方卫视，并叠加节目类别。三端默认在观看期间低速检测线路，跳过中国大陆。每个地址七天最多一次，退出后保存进度。仅在全部线路都检测失败时，频道名才标红。详见[线路检测](docs/guide.md#线路检测)。

[0.8.7](docs/verification-0.8.7.md) 为另外 113 个频道补入 128 条线路。手机和 Windows 在「播放设置 → 线路详情」查看来源、检测情况和更新方式，电视按右键进入「选择线路」。默认会记住每台上次成功播放的线路，失效时尝试其他线路。

[0.8.4](docs/verification-0.8.4.md) 增加了央视和卫视的直连候选。美国 ABC News Live 提供自适应和省流两种选择。播放器会在本次使用期间将刚播放失败的线路后移 10 分钟，仍可手动重试。

央视主频道保留央视网和央视频入口，CCTV-8 与部分省级卫视优先尝试实测可播的直连线路。选台后在当前画面播放，失败时尝试其他候选线路。电视上按右键打开播放菜单，再选「选择线路」。安卓内嵌官网允许原站保存第一方 Cookie 以建立播放会话，第三方 Cookie 保持禁用。需要登录、存在地区限制或当前时段停播时，页面可能无法播放。

[手机设置](docs/android-lite-08.png) · [电视设置](docs/tv-lite-03.png) · [各国频道及多线路统计](docs/coverage.md) · [本轮播放验证记录](docs/verification-0.8.9.md)

## 从这里开始

| 平台 | 已发布版本 | 操作 |
| --- | --- | --- |
| Android 8.0+ 手机和平板 | 0.8.7 | 点频道播放，全屏上下滑动换台，可锁定防误触 |
| Windows 10 / 11 x64 | 0.8.7 | ↑ ↓ 换台，← → 调音量，R 换线路，L 回上一台，Ctrl + F 搜索 |
| Android TV 8.0+ | [0.3.11](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/tv-v0.3.11) | 方向键选台，确定全屏，长按确定收藏，连接时右键换线路，播放时右键打开菜单 |

从 [GitHub Releases](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases) 的 Assets 下载对应版本。手机和平板请选择文件名以 `-Android.apk` 结尾的安装包，电视请选择 `WanderScreen-TV-` 开头的 APK，Windows 请选择 `-Windows-x64.zip`，完整解压后运行。当前 APK 使用预览证书签名，Windows 便携包未签名。

手机版和电视完整版使用系统 WebView。电视兼容模式无需 WebView，仅支持内置直连频道。电视版需要兼容 Android TV 的启动器，可与手机版分别安装。两端数据独立。

- **选台**　首页「全部」列出所有已启用来源，可组合选择国家、地区和类别。选择「中国」后，可进一步筛选中国大陆、中国香港、中国澳门和中国台湾。搜索支持频道名和 `#004` 这样的精确台号。
- **节目和线路**　支持 M3U、M3U8、TXT 和 XMLTV 节目单。优先使用近期成功的线路，播放失败时尝试备选线路。首选网页播放器的频道标有「内嵌」。[示例清单](docs/example.m3u)使用测试视频。
- **更新**　默认每 6 小时检查网络清单。应用退出后不常驻，下次打开补检。更新失败保留上次有效内容。无法直连 GitHub 时，可选择「不直连 GitHub」并点「全部更新」。个人订阅、节目单和播放地址不会转给清单镜像。本轮新增的 27 条线路均可随固定清单更新。通化新闻跟随 IPTV-org，其他 26 条由项目分地区维护。应用只接受同名、同频道标识且主机名一致的替代地址。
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
| Windows 便携包 | `npm.cmd run windows` | `release/WanderScreen-WebTV-0.8.9-Windows-x64.zip` |
| 手机调试包 | `npm.cmd run android` | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 电视调试包 | `npm.cmd run android:tv` | `android/tv/build/outputs/apk/debug/tv-debug.apk` |

Windows 便携包请完整解压后运行 `此时天涯-webTV.exe`。Android 构建需要 JDK 17、Android SDK Platform 35、Build Tools 34.0.0 和 35.0.0，设置 `JAVA_HOME` 与 `ANDROID_HOME`。项目自带 Gradle Wrapper。调试包与不同证书签名的安装包无法直接覆盖安装。正式分发请自行管理签名，切勿提交密钥。

## 开发和验证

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
