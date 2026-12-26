[CmdletBinding()]
param(
    [string]$NodeVersion = '22.24.0',
    [string]$NodeSha256 = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content -Raw -LiteralPath (Join-Path $projectRoot 'plugins\codex-dashboard\.codex-plugin\plugin.json') |
    ConvertFrom-Json
$version = "$($manifest.version)"
$runtimeRoot = Join-Path $projectRoot 'runtime'
$nodeRoot = Join-Path $runtimeRoot 'node'
$nodeExe = Join-Path $nodeRoot 'node.exe'
$nodeLicense = Join-Path $nodeRoot 'LICENSE'
$runtimeVersion = if (Test-Path -LiteralPath $nodeExe -PathType Leaf) {
    ((& $nodeExe -p 'process.versions.node') | Select-Object -First 1)
} else { '' }

if ($runtimeVersion -ne $NodeVersion -or -not (Test-Path -LiteralPath $nodeLicense -PathType Leaf)) {
    $archiveName = "node-v$NodeVersion-win-x64.zip"
    $archiveUrl = "https://nodejs.org/dist/v$NodeVersion/$archiveName"
    $cacheRoot = Join-Path $runtimeRoot 'cache'
    $archivePath = Join-Path $cacheRoot $archiveName
    [void][IO.Directory]::CreateDirectory($cacheRoot)
    if (-not (Test-Path -LiteralPath $archivePath -PathType Leaf) -or
        (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $NodeSha256) {
        Write-Host "Downloading Node.js $NodeVersion..."
        Invoke-WebRequest -UseBasicParsing -Uri $archiveUrl -OutFile $archivePath
    }
    $actualHash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $NodeSha256) {
        throw "Node.js archive SHA-256 mismatch: expected $NodeSha256, got $actualHash"
    }
    $extractRoot = Join-Path $cacheRoot 'extract'
    if (Test-Path -LiteralPath $extractRoot) {
        $resolvedExtract = (Resolve-Path -LiteralPath $extractRoot).Path
        $resolvedRuntime = (Resolve-Path -LiteralPath $runtimeRoot).Path.TrimEnd('\') + '\'
        if (-not $resolvedExtract.StartsWith($resolvedRuntime, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Refusing to clean cache outside runtime directory.'
        }
        Remove-Item -LiteralPath $resolvedExtract -Recurse -Force
    }
    Expand-Archive -LiteralPath $archivePath -DestinationPath $extractRoot -Force
    $extractedNodeRoot = Join-Path $extractRoot "node-v$NodeVersion-win-x64"
    $downloadedNode = Join-Path $extractedNodeRoot 'node.exe'
    $downloadedLicense = Join-Path $extractedNodeRoot 'LICENSE'
    if (-not (Test-Path -LiteralPath $downloadedNode -PathType Leaf) -or
        -not (Test-Path -LiteralPath $downloadedLicense -PathType Leaf)) {
        throw 'Downloaded Node.js archive did not contain node.exe and LICENSE.'
    }
    [void][IO.Directory]::CreateDirectory($nodeRoot)
    Copy-Item -LiteralPath $downloadedNode -Destination $nodeExe -Force
    Copy-Item -LiteralPath $downloadedLicense -Destination $nodeLicense -Force
}

if (((& $nodeExe -p 'process.versions.node') | Select-Object -First 1) -ne $NodeVersion) {
    throw 'Bundled Node.js runtime version verification failed.'
}

$distRoot = Join-Path $projectRoot 'dist'
$packageName = "Codex-Dashboard-Studio-$version-win-x64"
$stagingRoot = Join-Path $distRoot $packageName
$archivePath = Join-Path $distRoot "$packageName.zip"
$sumsPath = Join-Path $distRoot 'SHA256SUMS.txt'
[void][IO.Directory]::CreateDirectory($distRoot)
if (Test-Path -LiteralPath $stagingRoot) {
    $resolvedStaging = (Resolve-Path -LiteralPath $stagingRoot).Path
    $resolvedDist = (Resolve-Path -LiteralPath $distRoot).Path.TrimEnd('\') + '\'
    if (-not $resolvedStaging.StartsWith($resolvedDist, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Refusing to clean staging directory outside dist.'
    }
    Remove-Item -LiteralPath $resolvedStaging -Recurse -Force
}
if (Test-Path -LiteralPath $archivePath) { Remove-Item -LiteralPath $archivePath -Force }

[void][IO.Directory]::CreateDirectory($stagingRoot)
$files = @(
    '.gitignore',
    'README.md',
    'README.en.md',
    'install.cmd',
    'install.ps1',
    'manage.ps1',
    'CodexDashboardLauncher.exe'
)
foreach ($file in $files) {
    Copy-Item -LiteralPath (Join-Path $projectRoot $file) -Destination (Join-Path $stagingRoot $file) -Force
}
$directories = @('.agents', 'docs', 'launcher', 'plugins', 'scripts')
foreach ($directory in $directories) {
    Copy-Item -LiteralPath (Join-Path $projectRoot $directory) `
        -Destination (Join-Path $stagingRoot $directory) -Recurse -Force
}
$stagedNode = Join-Path $stagingRoot 'runtime\node'
[void][IO.Directory]::CreateDirectory($stagedNode)
Copy-Item -LiteralPath $nodeExe -Destination (Join-Path $stagedNode 'node.exe') -Force
Copy-Item -LiteralPath $nodeLicense -Destination (Join-Path $stagedNode 'LICENSE') -Force

Compress-Archive -LiteralPath $stagingRoot -DestinationPath $archivePath -CompressionLevel Optimal
$hash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $(Split-Path -Leaf $archivePath)" |
    Set-Content -LiteralPath $sumsPath -Encoding Ascii

[pscustomobject]@{
    Version = $version
    NodeVersion = $NodeVersion
    Package = $archivePath
    Bytes = (Get-Item -LiteralPath $archivePath).Length
    Sha256 = $hash
    Checksums = $sumsPath
    Staging = $stagingRoot
} | Format-List
