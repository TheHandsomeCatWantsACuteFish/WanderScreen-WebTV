# Run after the three local preview builds. Do not sign or modify the packages.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$release = Join-Path $root 'release'
$pkg = Get-Content -LiteralPath "$root/package.json" -Raw -Encoding utf8 | ConvertFrom-Json
$version = $pkg.version
$tv = (Get-Content -LiteralPath "$root/android/tv/version.txt" -Raw).Trim()
$sdk = Join-Path $env:ANDROID_HOME 'build-tools/35.0.0'
$packages = @(
    @{name="WanderScreen-TV-$tv.apk"; module='tv'; version=$tv; dist='dist-tv'; prefix='assets/'}
    @{name="WanderScreen-WebTV-$version-Android.apk"; module='app'; version=$version; dist='dist'; prefix='assets/'}
    @{name="WanderScreen-WebTV-$version-Windows-x64.zip"; dist='dist'; prefix='WanderScreen-WebTV/resources/app/dist/'}
)
$checksums = foreach ($build in $packages) {
    $path = Join-Path $release $build.name
    if ($build.module) {
        $gradle = Get-Content -LiteralPath "$root/android/$($build.module)/build.gradle" -Raw
        $code = [regex]::Match($gradle,'versionCode\s+(\d+)').Groups[1].Value
        $id = [regex]::Match($gradle,"applicationId\s+'([^']+)'").Groups[1].Value
        $metadata = & "$sdk/aapt.exe" dump badging $path
        $expected = "package: name='$id' versionCode='$code' versionName='$($build.version)'"
        if ($LASTEXITCODE -or !$metadata[0].StartsWith($expected)) { throw "Version mismatch in $path" }
        $signature = & "$sdk/apksigner.bat" verify --verbose $path
        if ($LASTEXITCODE -or !($signature -match 'using v2 scheme .*true') -or !($signature -match 'using v3 scheme .*true')) {
            throw "APK signature check failed for $path"
        }
    }
    $zip = [System.IO.Compression.ZipFile]::OpenRead($path)
    try {
        # Android's resource packer produces case-sensitive names. Windows
        # extraction must also reject two entries differing only by case.
        $comparer = if ($build.module) { [System.StringComparer]::Ordinal } else { [System.StringComparer]::OrdinalIgnoreCase }
        $names = [System.Collections.Generic.HashSet[string]]::new($comparer)
        foreach ($entry in $zip.Entries) {
            if (!$names.Add($entry.FullName) -or $entry.FullName -match '\.(dpapi|p12|jks|keystore|pem)$') {
                throw "Unexpected package entry $($entry.FullName)"
            }
        }
        if (!$build.module) {
            $reader = [System.IO.StreamReader]::new($zip.GetEntry('WanderScreen-WebTV/resources/app/package.json').Open())
            try { $manifest = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
            if ($manifest.version -ne $version -or !$zip.GetEntry("WanderScreen-WebTV/$($pkg.productName).exe")) {
                throw "Windows manifest or executable mismatch in $path"
            }
        }
        $folder = Join-Path $root $build.dist
        $files = Get-ChildItem -LiteralPath $folder -Recurse -File
        if (!$files -or !(Test-Path -LiteralPath "$folder/index.html")) { throw "Missing build in $folder" }
        foreach ($file in $files) {
            $key = $build.prefix + [System.IO.Path]::GetRelativePath($folder,$file.FullName).Replace('\','/')
            $entry = $zip.GetEntry($key)
            if (!$entry) { throw "Missing $key in $path" }
            $stream = $entry.Open()
            try { $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash } finally { $stream.Dispose() }
            if ($actual -ne (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash) { throw "Stale $key in $path" }
            [void]$names.Remove($key)
        }
        foreach ($name in $names) {
            if ($name.StartsWith($build.prefix+'assets/') -and !$name.EndsWith('/')) { throw "Unexpected asset $name" }
        }
    } finally { $zip.Dispose() }
    Write-Host "Verified $($build.name) and $($files.Count) frontend files"
    (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() + '  ' + $build.name
}
$output = Join-Path $release "WanderScreen-$version-TV-$tv-SHA256.txt"
Set-Content -LiteralPath $output -Value $checksums -Encoding ascii
Write-Output $output
