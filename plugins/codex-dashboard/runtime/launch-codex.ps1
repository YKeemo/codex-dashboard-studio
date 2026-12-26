[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateRange(1024, 65535)]
    [int]$Port,

    [Parameter(Mandatory = $true)]
    [string]$ProfilePath
)

$ErrorActionPreference = 'Stop'

if (-not [IO.Path]::IsPathRooted($ProfilePath) -or $ProfilePath.Contains('"')) {
    throw 'Dashboard Codex profile path must be an absolute path without quotes.'
}
$profile = [IO.Path]::GetFullPath($ProfilePath)
[void][IO.Directory]::CreateDirectory($profile)

$package = Get-AppxPackage -Name OpenAI.Codex -ErrorAction Stop |
    Sort-Object { [version]$_.Version } -Descending |
    Select-Object -First 1
if (-not $package -or "$($package.SignatureKind)" -ine 'Store' -or [bool]$package.IsDevelopmentMode) {
    throw 'The official Microsoft Store OpenAI.Codex package is required.'
}

$installRoot = [IO.Path]::GetFullPath("$($package.InstallLocation)").TrimEnd('\') + '\'
$executable = [IO.Path]::GetFullPath((Join-Path $package.InstallLocation 'app\ChatGPT.exe'))
if (-not $executable.StartsWith($installRoot, [StringComparison]::OrdinalIgnoreCase) -or
    -not (Test-Path -LiteralPath $executable -PathType Leaf)) {
    throw 'The official Codex executable could not be validated.'
}

$manifest = Get-AppxPackageManifest -Package $package -ErrorAction Stop
$application = @($manifest.Package.Applications.Application | Where-Object {
    "$($_.Id)" -ceq 'App' -and "$($_.Executable)".Replace('/', '\') -ieq 'app\ChatGPT.exe'
})
if ($application.Count -ne 1 -or "$($application[0].EntryPoint)" -ine 'Windows.FullTrustApplication') {
    throw 'The registered Codex application entry could not be validated.'
}

$arguments = '--remote-debugging-address=127.0.0.1 --remote-debugging-port=' + $Port +
    ' --user-data-dir="' + $profile + '"'
$process = Start-Process -FilePath $executable -ArgumentList $arguments -PassThru

[ordered]@{
    pid = $process.Id
    port = $Port
    version = "$($package.Version)"
} | ConvertTo-Json -Compress
