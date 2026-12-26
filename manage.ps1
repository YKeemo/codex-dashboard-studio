param(
    [ValidateSet('Open', 'Start', 'Launch', 'Status', 'Stop', 'Install', 'Uninstall', 'EnableAutoStart', 'DisableAutoStart')]
    [string]$Action = 'Open',
    [switch]$PanelOnly
)

$ErrorActionPreference = 'Stop'
$runtime = Join-Path $PSScriptRoot 'plugins\codex-dashboard\manage.ps1'
$launcherExe = Join-Path $PSScriptRoot 'CodexDashboardLauncher.exe'
$launcherSource = Join-Path $PSScriptRoot 'launcher\CodexDashboardLauncher.cs'
$launcherBuilder = Join-Path $PSScriptRoot 'launcher\build-launcher.ps1'
$taskName = 'Codex Dashboard - ' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value

function Resolve-CodexCli {
    $command = Get-Command codex.exe -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty Source
    if ($command) { return $command }
    $package = Get-AppxPackage -Name OpenAI.Codex -ErrorAction SilentlyContinue |
        Sort-Object { [version]$_.Version } -Descending |
        Select-Object -First 1
    if ($package.InstallLocation) {
        $candidate = Join-Path $package.InstallLocation 'app\resources\codex.exe'
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    }
    throw 'Install and open Codex Desktop before managing Codex Dashboard Studio.'
}

function Install-StudioLauncher {
    $rebuild = -not (Test-Path -LiteralPath $launcherExe -PathType Leaf)
    if (-not $rebuild -and (Test-Path -LiteralPath $launcherSource -PathType Leaf)) {
        $rebuild = (Get-Item -LiteralPath $launcherSource).LastWriteTimeUtc -gt
            (Get-Item -LiteralPath $launcherExe).LastWriteTimeUtc
    }
    if ($rebuild) {
        if (-not (Test-Path -LiteralPath $launcherBuilder -PathType Leaf)) {
            throw 'CodexDashboardLauncher.exe is missing and launcher\build-launcher.ps1 was not found.'
        }
        & $launcherBuilder | Out-Null
    }
    if (-not (Test-Path -LiteralPath $launcherExe -PathType Leaf)) {
        throw 'Codex Dashboard Studio launcher could not be prepared.'
    }
}

function Install-StudioRuntime {
    $source = Join-Path $PSScriptRoot 'runtime\node'
    $sourceNode = Join-Path $source 'node.exe'
    if (-not (Test-Path -LiteralPath $sourceNode -PathType Leaf)) { return }
    $target = Join-Path $env:LOCALAPPDATA 'CodexUsageDashboard\runtime\node'
    [void][IO.Directory]::CreateDirectory($target)
    foreach ($name in @('node.exe', 'LICENSE')) {
        $sourceFile = Join-Path $source $name
        if (-not (Test-Path -LiteralPath $sourceFile -PathType Leaf)) { continue }
        $targetFile = Join-Path $target $name
        $needsCopy = -not (Test-Path -LiteralPath $targetFile -PathType Leaf)
        if (-not $needsCopy) {
            $needsCopy = (Get-FileHash -LiteralPath $sourceFile -Algorithm SHA256).Hash -ne
                (Get-FileHash -LiteralPath $targetFile -Algorithm SHA256).Hash
        }
        if ($needsCopy) { Copy-Item -LiteralPath $sourceFile -Destination $targetFile -Force }
    }
}

function Remove-StudioRuntime {
    $dataDir = Join-Path $env:LOCALAPPDATA 'CodexUsageDashboard'
    $target = [IO.Path]::GetFullPath((Join-Path $dataDir 'runtime\node'))
    $root = [IO.Path]::GetFullPath($dataDir).TrimEnd('\') + '\'
    if ((Test-Path -LiteralPath $target -PathType Container) -and
        $target.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $target -Recurse -Force
    }
}

function Get-StudioShortcutIcon {
    $package = Get-AppxPackage -Name OpenAI.Codex -ErrorAction SilentlyContinue |
        Sort-Object { [version]$_.Version } -Descending |
        Select-Object -First 1
    if ($package.InstallLocation) {
        $codexExe = Join-Path $package.InstallLocation 'app\ChatGPT.exe'
        if (Test-Path -LiteralPath $codexExe -PathType Leaf) {
            try {
                $dataDir = Join-Path $env:LOCALAPPDATA 'CodexUsageDashboard'
                [void][IO.Directory]::CreateDirectory($dataDir)
                $iconPath = Join-Path $dataDir 'codex-shortcut.ico'
                Add-Type -AssemblyName System.Drawing
                $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($codexExe)
                if ($icon) {
                    $stream = [IO.File]::Create($iconPath)
                    try { $icon.Save($stream) } finally { $stream.Dispose(); $icon.Dispose() }
                    return "$iconPath,0"
                }
            } catch {}
        }
    }
    return "$launcherExe,0"
}

function Install-StudioShortcuts {
    Install-StudioLauncher
    $shell = New-Object -ComObject WScript.Shell
    $desktop = [Environment]::GetFolderPath('Desktop')
    $programs = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
    $iconLocation = Get-StudioShortcutIcon
    foreach ($folder in @($desktop, $programs)) {
        if (-not (Test-Path -LiteralPath $folder -PathType Container)) { continue }
        $shortcut = $shell.CreateShortcut((Join-Path $folder 'Codex.lnk'))
        $shortcut.TargetPath = $launcherExe
        $shortcut.Arguments = ''
        $shortcut.WorkingDirectory = $PSScriptRoot
        $shortcut.Description = 'Start Codex with Codex Dashboard Studio'
        $shortcut.IconLocation = $iconLocation
        $shortcut.WindowStyle = 1
        $shortcut.Save()
    }
}

function Remove-StudioShortcuts {
    $shell = New-Object -ComObject WScript.Shell
    $desktop = [Environment]::GetFolderPath('Desktop')
    $programs = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
    foreach ($folder in @($desktop, $programs)) {
        $path = Join-Path $folder 'Codex.lnk'
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { continue }
        try {
            $shortcut = $shell.CreateShortcut($path)
            if ([IO.Path]::GetFullPath($shortcut.TargetPath) -ieq [IO.Path]::GetFullPath($launcherExe)) {
                Remove-Item -LiteralPath $path -Force
            }
        } catch {}
    }
}

function Remove-DashboardStartupTask {
    $task = Get-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction SilentlyContinue
    if (-not $task) { return }
    Disable-ScheduledTask -TaskName $taskName -TaskPath '\' | Out-Null
    if ($task.State -eq 'Running') { & $runtime Stop -ForRestart }
    Unregister-ScheduledTask -TaskName $taskName -TaskPath '\' -Confirm:$false
}

$codexCli = $null
if ($Action -in @('Install', 'Uninstall')) {
    $codexCli = Resolve-CodexCli
}

if ($Action -eq 'Install') {
    Install-StudioLauncher
    Install-StudioRuntime
    & $codexCli plugin marketplace remove 'local-codex-dashboard' 2>$null | Out-Null
    & $codexCli plugin marketplace add $PSScriptRoot
    if ($LASTEXITCODE -ne 0) { throw 'Could not register the local marketplace.' }
    & $codexCli plugin add 'codex-dashboard@local-codex-dashboard'
    if ($LASTEXITCODE -ne 0) { throw 'Could not install the Codex plugin.' }
    Install-StudioShortcuts
} elseif ($Action -eq 'Uninstall') {
    Remove-DashboardStartupTask
    & $runtime Stop
    & $codexCli plugin remove 'codex-dashboard@local-codex-dashboard'
    if ($LASTEXITCODE -ne 0) { throw 'Could not remove the Codex plugin.' }
    & $codexCli plugin marketplace remove 'local-codex-dashboard'
    if ($LASTEXITCODE -ne 0) { throw 'Could not remove the local marketplace.' }
    Remove-StudioShortcuts
    Remove-StudioRuntime
} elseif ($Action -eq 'EnableAutoStart') {
    $scriptHost = Join-Path $env:SystemRoot 'System32\wscript.exe'
    $hiddenLauncher = Join-Path (Split-Path -Parent $runtime) 'launch-hidden.vbs'
    $taskArguments = '//B //Nologo "{0}"' -f $hiddenLauncher
    $existing = Get-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction SilentlyContinue
    $recovery = $existing.Triggers | Where-Object {
        $_.Enabled -and $_.Repetition.Interval -eq 'PT1M' -and -not $_.Repetition.Duration
    }
    $hiddenAction = $existing.Actions | Where-Object {
        $_.Execute -eq $scriptHost -and $_.Arguments -eq $taskArguments
    }
    if ($existing.State -eq 'Running' -and $recovery -and $hiddenAction) {
        'Codex Dashboard Studio automatic startup is enabled.'
        return
    }
    $user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $taskAction = New-ScheduledTaskAction -Execute $scriptHost -Argument $taskArguments
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
    $recoveryTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
    $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
    & $runtime Stop -ForRestart
    if ($existing.State -eq 'Running') {
        for ($i = 0; $i -lt 20; $i++) {
            if ((Get-ScheduledTask -TaskName $taskName -TaskPath '\').State -ne 'Running') { break }
            Start-Sleep -Milliseconds 250
        }
        if ((Get-ScheduledTask -TaskName $taskName -TaskPath '\').State -eq 'Running') {
            throw 'Previous Dashboard Studio task is still exiting.'
        }
    }
    $null = Register-ScheduledTask -TaskName $taskName -TaskPath '\' -Action $taskAction -Trigger @($trigger, $recoveryTrigger) -Principal $principal -Settings $settings -Description 'Starts Codex Dashboard Studio at logon and recovers it after unexpected exits.' -Force
    Start-ScheduledTask -TaskName $taskName -TaskPath '\'
    'Codex Dashboard Studio automatic startup is enabled.'
} elseif ($Action -eq 'DisableAutoStart') {
    Remove-DashboardStartupTask
    'Codex Dashboard Studio automatic startup is disabled.'
} else {
    & $runtime $Action -PanelOnly:$PanelOnly
}
