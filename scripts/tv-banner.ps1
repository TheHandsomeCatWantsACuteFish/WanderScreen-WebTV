# Compose the Android TV launcher resources with the approved app mark.
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$icon = [Drawing.Image]::FromFile("$root/public/logo.png")
foreach ($lang in @('zh', 'en')) {
    $dir = if ($lang -eq 'zh') { 'drawable-zh-xhdpi' } else { 'drawable-xhdpi' }
    $name = if ($lang -eq 'zh') { '此时天涯' } else { 'WanderScreen' }
    $size = if ($lang -eq 'zh') { 31 } else { 25 }
    $outDir = Join-Path $root "android/tv/src/main/res/$dir"
    New-Item -Force -ItemType Directory -Path $outDir | Out-Null
    $image = [Drawing.Bitmap]::new(320,180)
    $canvas = [Drawing.Graphics]::FromImage($image)
    $canvas.InterpolationMode = 'HighQualityBicubic'
    $canvas.TextRenderingHint = 'AntiAliasGridFit'
    $rect = [Drawing.Rectangle]::new(0,0,320,180)
    $bg = [Drawing.Drawing2D.LinearGradientBrush]::new($rect, [Drawing.Color]::FromArgb(23,60,78), [Drawing.Color]::FromArgb(7,19,37), 70.0)
    $canvas.FillRectangle($bg, $rect)
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $path.AddArc(114,18,36,36,180,90)
    $path.AddArc(170,18,36,36,270,90)
    $path.AddArc(170,74,36,36,0,90)
    $path.AddArc(114,74,36,36,90,90)
    $path.CloseFigure()
    $canvas.SetClip($path)
    $canvas.DrawImage($icon, 114,18,92,92)
    $canvas.ResetClip()
    $path.Dispose()
    $font = [Drawing.Font]::new('Microsoft YaHei UI',$size,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
    $format = [Drawing.StringFormat]::new()
    $format.Alignment = 'Center'
    $format.LineAlignment = 'Center'
    $canvas.DrawString($name,$font,[Drawing.Brushes]::OldLace,[Drawing.RectangleF]::new(0,109,320,52),$format)
    $image.Save("$outDir/tv_banner.png",[Drawing.Imaging.ImageFormat]::Png)
    foreach ($obj in @($canvas,$font,$format,$bg,$image)) { $obj.Dispose() }
}
$icon.Dispose()
