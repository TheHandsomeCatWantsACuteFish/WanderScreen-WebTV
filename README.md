<p align="center">
  <img src="public/logo.png" width="108" alt="此时天涯">
</p>

<h1 align="center">此时天涯-webTV · WanderScreen-WebTV</h1>

<p align="center">在手机、电脑和电视上，看看此刻的远方。</p>

<p align="center">
  <a href="docs/guide.md">使用指南</a> ·
  <a href="docs/tv.md">电视遥控器</a> ·
  <a href="docs/mirror.md">国内网络更新</a> ·
  <a href="docs/mainland.md">国内频道</a> ·
  <a href="LICENSE">MIT</a>
</p>

**此时天涯**是一款公益直播播放器，支持 Android 手机和平板、Windows 及 Android TV。无需注册，应用不插播广告。订阅、收藏、观看记录和节目单保存在设备本地。直播节目本身可能包含广告。

WanderScreen-WebTV is an open-source live TV player for Android, Android TV and Windows. Browse by country and category, import playlists and refresh them automatically. No account required.

![Android TV 首页与频道列表](docs/tv-home.png)

<table>
  <tr>
    <td width="27%"><img src="docs/android-tools-07.png" alt="手机播放菜单"></td>
    <td><img src="docs/windows-tools-07.png" alt="Windows 选台和画面设置"></td>
  </tr>
</table>

## 从这里开始

| 平台 | 版本 | 操作 |
| --- | --- | --- |
| Android 8.0+ 手机和平板 | 0.7.0 | 点频道播放，全屏上下滑动换台，可锁定防误触 |
| Windows 10 / 11 x64 | 0.7.0 | ↑ ↓ 换台，← → 调音量，L 回上一台，Ctrl + F 搜索 |
| Android TV 8.0+ | 0.2.0 | 方向键选台，确定全屏，长按确定收藏，全屏右键打开播放菜单 |

Android 设备需要较新的系统 WebView。电视版需要兼容 Android TV 的启动器，可与手机版分别安装。两端数据独立。

- **选台**　首页「全部」列出所有已启用来源，可组合选择国家、地区和类别。选择「中国」后，可进一步筛选中国大陆、中国香港、中国澳门和中国台湾。搜索支持频道名和 `#004` 这样的精确台号。
- **节目和线路**　支持 M3U、M3U8、TXT 和 XMLTV 节目单。优先使用近期成功的线路，播放失败时尝试备选线路。仅有官网入口的频道标有「官网」。[示例清单](docs/example.m3u)使用测试视频。
- **更新**　默认每 6 小时检查网络清单。应用退出后不常驻，下次打开补检。更新失败保留上次有效内容。无法直连 GitHub 时，可选择「不直连 GitHub」并点「全部更新」。个人订阅、节目单和播放地址不会转给清单镜像。
- **检测**　可以手动检测，也可选择开启前台自动检测。检测读取 HLS 清单，不下载视频分片。清单可达并不保证视频可播放。

[全球频道目录](docs/world.md) · [更多播放操作和源格式](docs/guide.md) · [国内网络和镜像配置](docs/mirror.md)

## 从源码构建

这里发布的是源代码。GitHub 的 **Download ZIP** 包含工程文件。以下命令在 Windows x64、PowerShell 7 和 Node.js 22.12+ 或 24 环境下运行。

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
| Windows 便携包 | `npm.cmd run windows` | `release/WanderScreen-WebTV-0.7.0-Windows-x64.zip` |
| 手机调试包 | `npm.cmd run android` | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 电视调试包 | `npm.cmd run android:tv` | `android/tv/build/outputs/apk/debug/tv-debug.apk` |

Windows 便携包请完整解压后运行 `此时天涯-webTV.exe`。Android 构建需要 JDK 17、Android SDK Platform 35、Build Tools 34.0.0 和 35.0.0，设置 `JAVA_HOME` 与 `ANDROID_HOME`。项目自带 Gradle Wrapper。调试包与不同证书签名的安装包无法直接覆盖安装。正式分发请自行管理签名，切勿提交密钥。

## 开发和验证

- `src/` 包含 React 界面与共享频道逻辑。`desktop/` 使用 Electron 和 hls.js，`android/app/` 使用 Java 与 Media3。`tv/` 和 `android/tv/` 分别实现电视界面和原生遥控器适配。
- `npm.cmd run test:player` 和 `npm.cmd run test:tv` 分别验证播放操作和电视遥控器。需要 Edge 或 Chrome，可用环境变量 `TV_CHROME` 指定浏览器路径。
- `npm.cmd run test:sync`、`npm.cmd run test:health` 和 `npm.cmd run test:delivery` 验证订阅同步、线路检测和更新切换。部分集成测试会连接外部网络。[测试说明](docs/verification-0.7.md)记录了此前测试包的验证范围。

内置快照用于首次启动。生成脚本会跳过带查询参数、疑似临时凭据等地址。应用仍可从上游正常更新。频道数量随来源变化，条目数包含官网入口，不能用作可播放数量。

[项目调研](docs/research.md) · [图标设计](branding/README.md) · [封面素材](docs/art.md) · [反馈问题](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/issues)

反馈时请注明平台、版本、复现步骤和实际现象。请先遮盖订阅地址、访问令牌、设备标识和个人信息。欢迎提交修复和测试。

## 许可证与内容来源

本项目原创代码采用 [MIT 许可证](LICENSE)。允许商业使用、修改和闭源再分发，复制或分发软件或其实质部分时须保留版权和许可声明。

第三方依赖、频道清单、台标和节目内容的权利归各自权利人。清单来源包括 [IPTV-org](https://github.com/iptv-org/iptv)、[Free-TV](https://github.com/Free-TV/IPTV)、[ralph2009/live](https://github.com/ralph2009/live)、[vbskycn/iptv](https://github.com/vbskycn/iptv) 和 [Guovin/iptv-api](https://github.com/Guovin/iptv-api)。详见[第三方声明](public/NOTICE.txt)。

本项目不托管或转播电视信号。请只使用有权访问的来源，遵守节目方的地区和使用限制。若发现频道链接失效或需移除，可通过 Issues 提供频道名称和公开来源。
