# Optional per-shell environment for a workspace-local SDK. System configuration is untouched.
$toolRoot = Join-Path (Split-Path -Parent $PSScriptRoot) '.tools'
$jdk = Join-Path $toolRoot 'jdk-17.0.21.1+2'
if (Test-Path -LiteralPath $jdk) { $env:JAVA_HOME = $jdk }
if (Test-Path -LiteralPath "$toolRoot\sdk") { $env:ANDROID_HOME = "$toolRoot\sdk" }
$env:GRADLE_USER_HOME = "$toolRoot\gradle-cache"
$env:ANDROID_USER_HOME = "$toolRoot\android-user"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$toolRoot\gradle-8.9\bin;$env:Path"
