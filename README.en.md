<p align="center">
  <img src="public/logo.png" width="108" alt="WanderScreen">
</p>

<h1 align="center">WanderScreen-WebTV · 此时天涯-webTV</h1>

<p align="center"><a href="README.md">简体中文</a> · English</p>

<p align="center">
  <a href="https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/tv-v0.3.11"><strong>Download Android TV</strong></a> ·
  <a href="https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/v0.8.7"><strong>Download mobile and Windows</strong></a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="docs/tv.md">TV remote</a> ·
  <a href="docs/mirror.md">Playlist mirrors</a> ·
  <a href="LICENSE">MIT</a>
</p>

**WanderScreen** is a free, open-source live TV player for Android phones and tablets, Windows and Android TV. No account is required. The app stores subscriptions, favorites, viewing history and program guides on your device. It inserts no ads. Broadcasters may include advertising.

## Android TV 0.3.11

[Download the TV APK](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/download/tv-v0.3.11/WanderScreen-TV-0.3.11.apk) · [Release notes and checksum](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/tv-v0.3.11) · [TV guide](docs/tv.md)

If the app stays on the logo, press Menu on the remote during startup. The app also tries to open compatibility mode automatically if the home screen has not loaded after about 10 seconds. This mode uses bundled direct streams. Your favorites and subscriptions remain in the full interface. This update also fixes playback after backgrounding, rapid pause and resume commands, and unwanted stream changes after pressing Play again.

## Playback recheck in six countries

**We confirmed playback for 28 more channels.** Twenty-seven channels that originally had one stream received a working backup. RTHK TV 31 in Hong Kong, China played again on its existing streams.

- We followed up on 539 unresolved channels from the [previous review](docs/verification-0.8.8.md) in China (including Hong Kong, Macao and Taiwan), the UK, the US, Australia, Canada and New Zealand. Of these, 484 originally had just one stream.
- We verified 24 US community channels plus Tonghua News in mainland China, Sooriyan TV in Canada and Channel 200 in New Zealand. Each new stream was tested separately on Windows. Existing streams were retained. Within the selected countries, 511 channels remain unconfirmed, including 457 from the single-stream group.
- Across all rounds, 174 of the original 992 channels have played at least once. Playback remains unconfirmed for 818. Location, network and broadcast hours affect availability.
- These streams are included in the Android and Windows 0.8.9 source and the Android TV 0.3.11 release. See the download table for published builds.

[Playback evidence and sources](docs/verification-0.8.9.md) · [539-channel CSV](docs/recheck-0.8.9.csv) · [Bundled channel counts](docs/coverage.md) · [Earlier 992-channel CSV](docs/recheck-0.8.8.csv)

![Android TV home and channel list](docs/tv-home.png)

<table>
  <tr>
    <td width="27%"><img src="docs/android-tools-07.png" alt="Mobile playback menu"></td>
    <td><img src="docs/windows-tools-07.png" alt="Windows channel and picture controls"></td>
  </tr>
</table>

## Download and controls

| Platform | Published version | Controls |
| --- | --- | --- |
| Android 8.0+ phone or tablet | 0.8.7 | Tap to play. Swipe up or down in full screen to change channels. Lock the screen to prevent accidental taps. |
| Windows 10 / 11 x64 | 0.8.7 | ↑ ↓ change channel, ← → adjust volume, R switches streams, L returns to the previous channel, Ctrl + F searches. |
| Android TV 8.0+ | [0.3.11](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases/tag/tv-v0.3.11) | Use the D-pad to browse. Press OK for full screen, hold OK to favorite. Press Right while connecting to switch streams or during playback to open the menu. |

Open **Assets** in [GitHub Releases](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/releases). Choose the file ending in `-Android.apk` for phones and tablets, the APK starting with `WanderScreen-TV-` for TV, or `-Windows-x64.zip` for Windows. Extract the entire ZIP before launching `此时天涯-webTV.exe`. APKs use a preview certificate. The Windows portable build is unsigned.

The mobile app and full TV interface use the system WebView. TV compatibility mode plays bundled direct streams without WebView. The TV app needs a compatible Android TV launcher. You can install both Android apps on one device. Each keeps its own data. The interface and linked guides are primarily in Chinese.

## Browse and play

- **Lite mode** is on by default. It displays and refreshes channels from China (including Hong Kong, Macao and Taiwan), the US, the UK, Japan, South Korea, France, Germany, Canada, Australia, Singapore, Ireland, Austria, North Korea, New Zealand and Italy, plus channels with no country label. Turn it off in Settings to restore the full catalog. Hidden subscriptions, favorites and history are retained. Both modes filter channels tagged as religious.
- **Filters and search** work together. Select a country, region and category. Under China, choose Mainland China, Hong Kong (China), Macao (China) or Taiwan (China). Mainland groups include national, provincial satellite and local channels. Search by name or use an exact number such as `#004`.
- **Playback** remembers each channel’s last successful stream and tries alternatives if it fails. A recently failed stream moves down the list for 10 minutes during the current session. You can still retry it manually. Open Playback settings → Stream details on mobile or Windows. On TV, press Right and choose a stream to see its source and update method.
- **Embedded players** open broadcaster pages inside the app for some channels, including CCTV. Android allows first-party cookies for the broadcaster session and blocks third-party cookies. Login, broadcast hours and geographic restrictions can affect playback. US ABC News Live and Australian ABC News have separate entries.
- **Playlists and guides** support M3U, M3U8, TXT and XMLTV. Try the [sample playlist](docs/example.m3u) with test videos. [Version 0.8.7](docs/verification-0.8.7.md) added 128 streams to 113 other channels outside this audit.

## Updates and checks

The app checks remote playlists every six hours by default. If it was closed, it catches up when reopened. Failed updates preserve the last usable data. Where direct GitHub access is unavailable, choose **不直连 GitHub** and then **全部更新**. The mirror handles supported public lists. Your subscriptions, guides and playback URLs are kept out of mirror requests.

All 27 new backup streams support playlist updates. Tonghua News uses IPTV-org. The project maintains the other 26 in separate regional lists. The app checks the title, channel identifier and host before accepting a replacement. The bundled Lite catalog contains 3,777 channels and 5,587 streams or embedded pages. A catalog entry alone does not establish that a channel will play.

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
| Windows portable | `npm.cmd run windows` | `release/WanderScreen-WebTV-0.8.9-Windows-x64.zip` |
| Android debug | `npm.cmd run android` | `android/app/build/outputs/apk/debug/app-debug.apk` |
| Android TV debug | `npm.cmd run android:tv` | `android/tv/build/outputs/apk/debug/tv-debug.apk` |

Android builds use JDK 17, Android SDK Platform 35 and Build Tools 34.0.0 and 35.0.0. Set `JAVA_HOME` and `ANDROID_HOME`. The Gradle Wrapper is included. Updating an installed APK requires a matching signing certificate. Keep release keys private.

## Development

`src/` contains React components and shared channel logic. Windows uses Electron and hls.js in `desktop/`. Android uses Java and Media3 in `android/app/`. The TV interface and native remote controls live in `tv/` and `android/tv/`.

Run `npm.cmd run test:player` and `npm.cmd run test:tv` with Edge or Chrome. Set `TV_CHROME` to override the browser path. Other checks include `test:sync`, `test:health`, `test:weekly` and `test:delivery`. When [reporting an issue](https://github.com/TheHandsomeCatWantsACuteFish/WanderScreen-WebTV/issues), include your platform, version, reproduction steps and symptoms. Remove subscription URLs, tokens, device identifiers and personal information first.

[Research](docs/research.md) · [Branding](branding/README.md) · [Artwork](docs/art.md)

## License and content

The project's original code uses the [MIT License](LICENSE). Commercial use, modification and closed-source redistribution are permitted with the copyright and license notice included in copies or substantial portions of the software.

Dependencies, lists, channel logos and programs belong to their respective owners. Sources include [IPTV-org](https://github.com/iptv-org/iptv), [Free-TV](https://github.com/Free-TV/IPTV), [WebViewTV](https://github.com/qq994865664/WebViewTV), [WildContagion](https://github.com/WildContagion/TV), [onairtv](https://github.com/gcardinale/onairtv-playlist), [MarqueraPrime](https://github.com/MarqueraPrime/iptv-org) and [iptvjs](https://github.com/iptvjs/m3u). This follow-up also uses public streams from [Cablecast community stations](https://github.com/trms/cablecast-public-site), [Sooriyan TV](https://www.sooriyantv.ca/) and [Channel 200](https://ch200.co.nz/watch-live/). See [third-party notices](public/NOTICE.txt).

WanderScreen does not host or rebroadcast TV signals. Use only sources you are authorized to access and respect providers' regional and usage restrictions. Report broken links or removal requests via Issues with the channel name and public source.
