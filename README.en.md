<p align="center">
  <img src="public/logo.png" width="108" alt="WanderScreen">
</p>

<h1 align="center">WanderScreen-WebTV · 此时天涯-webTV</h1>

<p align="center"><a href="README.md">简体中文</a> · English</p>

<p align="center">
  <a href="https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/v0.8.17"><strong>Download the latest release</strong></a> ·
  <a href="docs/development.md">Developer guide</a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="docs/tv.md">TV remote</a> ·
  <a href="docs/mirror.md">Playlist mirrors</a> ·
  <a href="LICENSE">MIT</a>
</p>

**WanderScreen** is a free, open-source live TV player for Android phones and tablets, Windows and Android TV. No account is required. The app stores subscriptions, favorites, viewing history and program guides on your device. It inserts no ads. Broadcasters may include advertising.

## Download and install

| Device | Download | Getting started |
| --- | --- | --- |
| Android 8.0+ phone or tablet | [0.8.17 APK](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-WebTV-0.8.17-Android.apk) | Tap a channel to play. Swipe vertically in full screen to switch channels. |
| Windows 10 / 11 x64 | [0.8.17 portable ZIP](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-WebTV-0.8.17-Windows-x64.zip) | Extract the entire ZIP and run `此时天涯-webTV.exe`. Use ↑ ↓ to change channels, ← → for volume, R to switch streams and L to return to the previous channel. |
| Android TV 8.0+ or TV box | [0.3.20 TV APK](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-TV-0.3.20.apk) | Use the D-pad to browse. Press OK for full screen, hold OK to favorite, or press Right during playback for the menu. |

[Release notes and files](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/v0.8.17) · [SHA-256 checksums](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/v0.8.17/WanderScreen-0.8.17-TV-0.3.20-SHA256.txt) · [Previous releases](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases)

Both APKs use the project’s preview certificate. To upgrade in place, choose the same platform and signing certificate. The two Android apps store data separately. The Windows portable build is unsigned. The interface and guides are primarily in Chinese.

The mobile app and full TV interface use the system WebView. If the TV stays on the logo, press Menu to open compatibility mode. The app also tries to switch automatically after about 10 seconds. Compatibility mode uses bundled direct streams. The full interface keeps your subscriptions and favorites. [TV startup help](docs/tv.md#打开应用后只看到图标)

## What’s new

- **Find a source.** Search by name or hostname and filter for personal sources, updates to retry, or disabled sources. Tap the magnifying glass in the source manager, press `Ctrl+F` on Windows, or press Right in the TV source list. Filters leave the scope of bulk updates unchanged. [Screenshots](docs/guide.md#查找电视源)
- **Edit a subscription.** Rename it or change its URL in place. Phones and Windows can also replace an imported file. If validation fails, the app keeps the old playlist. Favorites and history carry over when channel identifiers stay the same.
- **Get started sooner.** On phones and Windows, you can type a subscription while local data loads and save it once ready. The source list loads 32 cards at a time and searches all entries. TV navigation handles rapid taps and long presses more smoothly.
- **Choose countries.** In Settings, select countries for manual playlist updates or stream checks. All three apps remember your selection. TV disables automatic updates and background checks by default.
- **Keep watching.** A refresh keeps the current stream running. If it fails, the player tries the latest addresses. You can pin a favorite to the top of your list or remove a single history entry.

![Android TV home and channel list](docs/tv-home.png)

<table>
  <tr>
    <td width="27%"><img src="docs/android-tools-07.png" alt="Mobile playback menu"></td>
    <td><img src="docs/windows-tools-07.png" alt="Windows channel and picture controls"></td>
  </tr>
</table>

## Browse and play

- **Lite mode** is on by default. It displays and refreshes channels from China (including Hong Kong, Macao and Taiwan), the US, the UK, Japan, South Korea, France, Germany, Canada, Australia, Singapore, Ireland, Austria, North Korea, New Zealand and Italy, plus channels with no country label. Turn it off in Settings to restore the full catalog. Hidden subscriptions, favorites and history are retained. Both modes filter channels tagged as religious.
- **Filters and search** work together. Select a country, region and category. Under China, choose Mainland China, Hong Kong (China), Macao (China) or Taiwan (China). Mainland groups include national, provincial satellite and local channels. Search by name or use an exact number such as `#004`.
- **Playback** remembers each channel’s last successful stream and tries alternatives if it fails. A recently failed stream moves down the list for 10 minutes during the current session. You can still retry it manually. Open Playback settings → Stream details on mobile or Windows. On TV, press Right and choose a stream to see its source and update method.
- **Embedded players** open broadcaster pages inside the app for some channels, including CCTV. Android allows first-party cookies for the broadcaster session and blocks third-party cookies. Login, broadcast hours and geographic restrictions can affect playback. US ABC News Live and Australian ABC News have separate entries.
- **Playlists and guides** support M3U, M3U8, TXT and XMLTV. Try the [sample playlist](docs/example.m3u) with test videos. [Version 0.8.7](docs/verification-0.8.7.md) added 128 streams to 113 other channels outside this audit.

## Updates and checks

Android phones and Windows check remote playlists every six hours by default and catch up when reopened. Starting with TV 0.3.12, automatic updates and background checks are off by default. TV users can select countries for manual updates. Failed updates preserve the last usable data. Where direct GitHub access is unavailable, choose **不直连 GitHub** and then **全部更新**. Your subscriptions, guides and playback URLs are kept out of mirror requests.

The player retries your manually selected stream when the network reconnects. After a partial update you can retry just the missing playlists. Phones and Windows keep your place in the channel list during a refresh.

## Channel coverage

The [bundled Lite catalog](docs/coverage.md) contains **3,837 channels**, including 898 with multiple candidates, and 5,693 streams or embedded pages. Availability varies by network, region, time and broadcast rights. Counts may change after updates.

The [0.8.9 review](docs/verification-0.8.9.md) revisited 539 of the [original 992 channels](docs/recheck-0.8.8.csv) and confirmed playback for 28 more. Of these, 27 originally had one stream and received a working backup. The [per-channel results](docs/recheck-0.8.9.csv) describe that test period.

Android and Windows 0.8.11 and TV 0.3.14 added [65 streams checked by decoding and inspecting video frames](docs/verification-0.8.11.md). These cover 33 new channels and 32 existing ones. Another 44 existing streams now have online updates. Backup playlists can update when the primary lists are offline.

The [previous Guovin IPTV-API update](docs/verification-0.8.10.md) switched to GitHub Pages. Guovin publishes on demand. Public CDN mirrors for this provider only carry the older Git archive.

While you watch, an optional low-rate check reads manifests or response headers without downloading video segments. It skips mainland Chinese channels, checks each address at most once in seven days and resumes after a restart. A channel turns red only when all its streams fail the check. A reachable manifest alone cannot confirm playback.

[Mobile settings](docs/android-lite-08.png) · [TV settings](docs/tv-lite-03.png) · [World directory](docs/world.md) · [Mainland channels](docs/mainland.md)

## Build from source

Use Windows x64, PowerShell 7 and Node.js 22.12+ or 24. The first install downloads Electron.

```powershell
git clone https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV.git
cd WanderScreen-WebTV
npm.cmd ci
npm.cmd test
npm.cmd start
```

`npm.cmd start` builds and launches the Windows app. A browser preview is available with `npm.cmd run dev`, though browser cross-origin rules may affect subscriptions and playback.

| Target | Command | Output |
| --- | --- | --- |
| Windows portable | `npm.cmd run windows` | `release/WanderScreen-WebTV-0.8.17-Windows-x64.zip` |
| Android debug | `npm.cmd run android` | `android/app/build/outputs/apk/debug/app-debug.apk` |
| Android TV debug | `npm.cmd run android:tv` | `android/tv/build/outputs/apk/debug/tv-debug.apk` |

Android builds use JDK 17, Android SDK Platform 35 and Build Tools 34.0.0 and 35.0.0. Set `JAVA_HOME` and `ANDROID_HOME`. The Gradle Wrapper is included. Updating an installed APK requires a matching signing certificate. Keep release keys private.

## Development

The [developer guide (Chinese)](docs/development.md) covers the shared playback queue, update state, build steps and device checks. Run `npm.cmd run test:collections` to check favorites, history, reconnects and scroll position. Run `npm.cmd run test:rotation` to test playlist changes during playback and selective retries across restarts using local fixtures.

`src/` contains React components and shared channel logic. Windows uses Electron and hls.js in `desktop/`. Android uses Java and Media3 in `android/app/`. The TV interface and native remote controls live in `tv/` and `android/tv/`.

See the [developer guide](docs/development.md) for regression tests and package checks. Run `npm.cmd run test:source-browser` to check source filters, startup and storage failures. Run `npm.cmd run test:player` and `npm.cmd run test:tv` with Edge or Chrome. Set `TV_CHROME` to override the browser path. Other checks include `test:sync`, `test:health`, `test:weekly` and `test:delivery`. When [reporting an issue](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/issues), include your platform, version, reproduction steps and symptoms. Remove subscription URLs, tokens, device identifiers and personal information first.

[Research](docs/research.md) · [Branding](branding/README.md) · [Artwork](docs/art.md)

## License and content

The project's original code uses the [MIT License](LICENSE). Commercial use, modification and closed-source redistribution are permitted with the copyright and license notice included in copies or substantial portions of the software.

Dependencies, lists, channel logos and programs belong to their respective owners. Sources include [IPTV-org](https://github.com/iptv-org/iptv), [Free-TV](https://github.com/Free-TV/IPTV), [WebViewTV](https://github.com/qq994865664/WebViewTV), [WildContagion](https://github.com/WildContagion/TV), [onairtv](https://github.com/gcardinale/onairtv-playlist), [MarqueraPrime](https://github.com/MarqueraPrime/iptv-org) and [iptvjs](https://github.com/iptvjs/m3u). This follow-up also uses public streams from [Cablecast community stations](https://github.com/trms/cablecast-public-site), [Sooriyan TV](https://www.sooriyantv.ca/) and [Channel 200](https://ch200.co.nz/watch-live/). See [third-party notices](public/NOTICE.txt).

WanderScreen does not host or rebroadcast TV signals. Use only sources you are authorized to access and respect providers' regional and usage restrictions. Report broken links or removal requests via Issues with the channel name and public source.
