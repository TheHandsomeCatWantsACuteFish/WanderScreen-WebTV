# Produces a non-debuggable local preview. Keep this test key off distribution media.
param([switch] $TV)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!$env:JAVA_HOME -or !$env:ANDROID_HOME) { throw 'Set JAVA_HOME and ANDROID_HOME first' }
$tools = Join-Path $env:ANDROID_HOME 'build-tools/35.0.0'
$private = Join-Path (Get-Location) '.signing'
$store = Join-Path $private 'preview.p12'
$secret = Join-Path $private 'preview.dpapi'
New-Item -ItemType Directory -Force -Path $private,'release' | Out-Null
$module=if($TV){'tv'}else{'app'}
if($TV){
  $version=(Get-Content -Raw android/tv/version.txt).Trim()
  $target=Join-Path (Get-Location) "release/WanderScreen-TV-$version.apk"
  npm.cmd run build:tv
} else {
  $version = (Get-Content -Raw package.json | ConvertFrom-Json).version
  $target = Join-Path (Get-Location) "release/WanderScreen-WebTV-$version-Android.apk"
  npm.cmd run build
}
if ($LASTEXITCODE) {throw 'UI build failed'}
Push-Location android
try {
  if (Get-Command gradle.bat -ErrorAction SilentlyContinue) { gradle.bat ":${module}:assembleRelease" }
  else { .\gradlew.bat ":${module}:assembleRelease" }
  if ($LASTEXITCODE) {throw 'Android build failed'}
} finally { Pop-Location }
try {
  if (!(Test-Path $store)) {
    $bytes = New-Object byte[] 36
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $env:XIAOJU_KEY_PASSWORD = [Convert]::ToBase64String($bytes)
    ConvertTo-SecureString $env:XIAOJU_KEY_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $secret
    & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -noprompt -dname 'CN=Xiaoju Local Preview' -alias preview -storetype PKCS12 -keyalg RSA -keysize 3072 -validity 7300 -keystore $store -storepass:env XIAOJU_KEY_PASSWORD
    if ($LASTEXITCODE) {throw 'Key generation failed'}
  } else {
    $pw = Get-Content $secret | ConvertTo-SecureString
    $env:XIAOJU_KEY_PASSWORD = [System.Net.NetworkCredential]::new('preview',$pw).Password
  }
  & "$tools\apksigner.bat" sign --ks $store --ks-pass env:XIAOJU_KEY_PASSWORD --out $target "android/$module/build/outputs/apk/release/$module-release-unsigned.apk"
  if ($LASTEXITCODE) {throw 'APK signing failed'}
  & "$tools\apksigner.bat" verify --verbose $target
  if ($LASTEXITCODE) {throw 'APK verification failed'}
} finally { Remove-Item Env:XIAOJU_KEY_PASSWORD -ErrorAction SilentlyContinue }
Write-Output $target
