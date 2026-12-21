# 此时天涯 · 图标微调

制作方式为内置 image_gen 图像编辑。0.4.0 采用月白稿为主图标，小尺寸稿用于 Windows 的 16、20、24 像素图标。

[交互对照](compare.html) · [静态预览](compare.png) · [0.3.0 原图](WanderScreen-Original.png) · [月白稿](WanderScreen-Moonlight.png) · [小尺寸稿](WanderScreen-Micro.png)

[Windows 试用图标](WanderScreen-preview.ico)包含 10 种尺寸。16、20、24 像素使用小尺寸稿，32 至 256 像素使用月白稿。可在 Windows 的快捷方式属性里预览，无需替换应用。

## 月白稿

使用0.3.0 原图作为编辑参考。完整提示词如下。

```text
Use case: precise-object-edit / logo-brand. Refine the supplied square application icon in a very subtle way. Think of this as the final 5 percent optical polish of a beloved identity, not a redesign. Deliver one single square icon, edge to edge at full resolution.
Lock the composition, scale, curves, luminous contrast and strong silhouettes of the source. Exactly the same midnight indigo sky, generous round moon in the same location, softly rounded large deep navy right-pointing play cutout in the center of that moon, asymmetric pair of curving wave crests left and right and one long jade sweep across the base. Keep the existing strong recognizable identity and the icon legible when small.
Please make ONLY these fine adjustments:
1. Moonlight: keep a warm ivory moon, make the top closer to creamy moon white and keep a gentler pale champagne honey gold glow near the bottom, more nocturnal and less orange than the original but keep enough rich golden warmth. The entire disk is perfectly circular and smooth.
2. Simplify the current zigzag gold reflection directly below the moon into TWO clean separate thin but substantial golden brush-like tapered horizontal glints, upper longer and lower shorter, gently offset and subtly curved, floating on the deep blue with visible negative space between them and the moon. No connected zigzag. They should still read clearly when reduced to icon size.
3. Keep both original wave silhouettes and their positions. Ease just a little of the bright green saturation of the left wave toward a luminous jade-teal, keeping the right wave peacock blue. Keep the sweeping broad lower ribbon, smooth and fluid.
No extra details of any kind. No stars, no moon texture, no extra lines, no birds, no texture, no glows outside the moon, no sky elements, no new imagery, no border, no rounded corners, no mockups, no grid, no lettering, no text. Clean flat vector-like graphic with subtle smooth gradients, square full-bleed canvas with all corners filled, same as source.
```

## 小尺寸稿

使用月白稿作为编辑参考。完整提示词如下。

```text
Use case: precise-object-edit / logo-brand. Create a MICRO-SIZE optical variant for the same application icon as in the single reference image. It must be instantly recognizable as this very same icon. Intended use is at only 16–24 pixels, but deliver smooth full-resolution square original art, no pixelation. Keep the midnight navy background, warm ivory-to-champagne rising moon, deep midnight right-facing triangular cutout, and the two turquoise rolling waves with one long lower sweep. Respect the reference's visual identity and palette. Make a deliberate set of small-size optical corrections:
1. Enlarge the central moon by about 6 percent from its current size and lift its center a little to 44 percent of canvas height. Keep it a precise circle. Increase the rounded right-pointing PLAY triangle's size by 18 percent relative to the original. It should now occupy about half the diameter of the moon. Keep its corners softly rounded and its optical center in the moon, great contrast at favicon size.
2. Remove the TWO gold lines under the moon. Replace with just ONE short thick gold lozenge-shaped horizontal dash of moonlight, a single solid golden brush mark with gently tapered ends, centered under the moon, about 28 percent of the image width and 4 percent of the image height, with a clear deep blue gap above and below it.
3. Keep the jade and blue waves curling in from the left and right, keeping the left slightly taller. Make the curls and long sweep at the bottom clean, broad and chunky with open rounded inner bends. Simplify away wispy tips and any thin lines so the shapes do not fill in when tiny. Stay very close to the existing design.
One single icon, square full-bleed art. No margin, no border, no rounded canvas corners, no visible pixel grid, no text, no lettering, no mockup or presentation sheet, no additional scenery, no stars or extra details.
```
