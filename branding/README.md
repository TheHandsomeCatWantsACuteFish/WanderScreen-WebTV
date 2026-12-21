# 此时天涯-webTV · WanderScreen-WebTV

应用内始终使用「此时天涯」。中文系统名称为「此时天涯-webTV」，其他语言使用「WanderScreen-WebTV」。

[B 版月白](WanderScreen-WebTV.png)用于启动页、应用内、安卓桌面和 Windows 32 像素及以上图标。[C 版](WanderScreen-Micro.png)用于 Windows 的 16、20、24 像素图标。圆月中的留白构成播放键，靛蓝夜空和青色的浪花围住月光。图形不含文字。[原稿、两版对照和生成提示词](preview/README.md)

从项目根目录执行 `npm.cmd run icons` 可以导出 [应用内图标](../public/logo.png)、[Windows 多尺寸图标](../desktop/icon.ico)、[安卓自适应图标素材](../android/app/src/main/res/drawable-nodpi/moon_sea.png)和[安卓兼容图标](../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png)。

## 原始 A 版生成提示词

```text
Use case: logo-brand
Asset type: square full-bleed master artwork for an Android and Windows live television app icon. One finished icon, straight on, filling the entire square canvas.
Design a striking original minimalist emblem for a poetic Chinese concept: across the sea, a single bright moon rises at the same moment for people far apart. A large perfect warm ivory moon with a subtle golden apricot base rises from two graceful, bold, curling waves of jade turquoise and peacock blue. The moon contains a very clear large right-pointing triangular PLAY cutout in deep midnight ink blue with slightly softened points, optically centered within the moon. Its broad, simple silhouette is legible at 24px. The waves sweep in asymmetric tapered ribbons around the lower edge of the moon like expressive strokes in Chinese woodblock prints. A small sliver of golden reflection directly beneath the moon. Deep rich midnight indigo sky with extremely subtle blue gradient. Graphic, luminous, calm, cinematic. Flat, expertly crafted vector-like logo, sharp clean geometry, exceptionally simple, memorable and iconic. The central symbol is generous, the moon's diameter is about 60 percent of the entire square width. Keep the main motif inside the central safe area. Waves can extend all the way to the edges. The sky and sea must fill all four edges and all four corners for a phone launcher to crop. Absolutely no border, no rounded corners, no padding, no white margins, no mockup, no text, no lettering, no characters, no watermark. No scenery details, no stars, no birds, no clouds, no mountains, no outlines, no lens flare, no 3D, no glossy button, no thin clutter. Square 1:1.
```
