$ErrorActionPreference = 'Stop'

$source = Join-Path $PSScriptRoot 'CodexDashboardLauncher.cs'
$output = Join-Path (Split-Path -Parent $PSScriptRoot) 'CodexDashboardLauncher.exe'
$csc = @(
    (Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'),
    (Join-Path $env:SystemRoot 'Microsoft.NET\Framework\v4.0.30319\csc.exe')
) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1

if (-not $csc) { throw '.NET Framework C# compiler was not found.' }

& $csc /nologo /target:winexe /optimize+ /reference:System.Windows.Forms.dll /reference:System.Management.dll `
    "/out:$output" $source
if ($LASTEXITCODE -ne 0) { throw 'Codex Dashboard launcher compilation failed.' }
Get-Item -LiteralPath $output | Select-Object FullName, Length, LastWriteTime
