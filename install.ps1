$ErrorActionPreference = 'Stop'

try {
    Write-Host 'Codex Dashboard Studio setup'
    Write-Host 'Keep this folder in a permanent location before installing.'
    Write-Host ''

    $manager = Join-Path $PSScriptRoot 'manage.ps1'
    $manifest = Join-Path $PSScriptRoot 'plugins\codex-dashboard\.codex-plugin\plugin.json'
    if (-not (Test-Path -LiteralPath $manager -PathType Leaf) -or
        -not (Test-Path -LiteralPath $manifest -PathType Leaf)) {
        throw 'Extract the complete repository or ZIP, then run install.cmd from its root folder.'
    }

    $codex = Get-Command codex.exe -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty Source
    if (-not $codex) {
        $package = Get-AppxPackage -Name OpenAI.Codex -ErrorAction SilentlyContinue |
            Sort-Object { [version]$_.Version } -Descending |
            Select-Object -First 1
        if ($package.InstallLocation) {
            $candidate = Join-Path $package.InstallLocation 'app\resources\codex.exe'
            if (Test-Path -LiteralPath $candidate -PathType Leaf) {
                $codex = $candidate
            }
        }
    }
    if (-not $codex) {
        throw 'Install OpenAI Codex Desktop from the Microsoft Store and open it once, then run setup again.'
    }

    $bundledNode = Join-Path $PSScriptRoot 'runtime\node\node.exe'
    $node = $null
    if (Test-Path -LiteralPath $bundledNode -PathType Leaf) {
        $node = $bundledNode
    } else {
        $node = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue |
            Select-Object -First 1 -ExpandProperty Source
    }
    if (-not $node -or ([version](& $node -p 'process.versions.node')).Major -lt 22) {
        throw 'Use the one-click Release package or install Node.js 22 or newer from https://nodejs.org/ and reopen this setup window.'
    }

    $answer = [string](Read-Host 'Enable automatic startup at Windows sign-in? [Y/N, default N]')
    $autoStart = $answer.Trim() -match '^(?i:y|yes)$'

    & $manager Install
    if ($autoStart) {
        try {
            & $manager EnableAutoStart
        } catch {
            Write-Warning ('Automatic startup could not be enabled. ' + $_.Exception.Message)
            Write-Host 'Retry with: powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 EnableAutoStart'
        }
    }

    & $manager Launch
    & $manager Open
    Write-Host ''
    Write-Host 'Setup complete. Codex Dashboard Studio is running.'
    Write-Host 'Click the desktop or Start Menu "Codex" shortcut to launch or foreground the integrated Codex window.'
    Write-Host 'See README.md and docs\ for commands, usage, updates, troubleshooting and uninstall instructions.'
} catch {
    Write-Host ''
    Write-Host ('Setup failed: ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
