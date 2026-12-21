param([string] $Name)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
if ($Name -notmatch '^WanderScreen-WebTV-[0-9.]+-Windows-x64\.zip$') { throw "Unexpected archive name" }
$source = (Resolve-Path -LiteralPath "$PSScriptRoot\..\release\WanderScreen-WebTV").Path
$destination = Join-Path (Split-Path -Parent $source) $Name
$stream = [System.IO.File]::Create($destination)
$zip = [System.IO.Compression.ZipArchive]::new($stream,[System.IO.Compression.ZipArchiveMode]::Create,$false,[System.Text.Encoding]::UTF8)
try {
  foreach($entry in (Get-ChildItem -LiteralPath $source -File -Recurse)){
    $relative = 'WanderScreen-WebTV/' + $entry.FullName.Substring($source.Length + 1).Replace('\','/')
    # Only include hashed assets from this build in the archive, even after several in-place updates.
    if ($relative.StartsWith('WanderScreen-WebTV/resources/app/dist/assets/') -and
        !(Test-Path -LiteralPath (Join-Path "$PSScriptRoot/../dist/assets" $entry.Name))) { continue }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $entry.FullName, $relative,
      [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
} finally { $zip.Dispose(); $stream.Dispose() }
$verify = [System.IO.Compression.ZipFile]::OpenRead($destination)
try {
  if(!($verify.Entries | Where-Object { $_.Name -like '*.exe' -and (Test-Path -LiteralPath (Join-Path $source $_.Name)) })) {throw 'Archived application filename verification failed'}
} finally { $verify.Dispose() }
