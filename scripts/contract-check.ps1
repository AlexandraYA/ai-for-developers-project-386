$ErrorActionPreference = 'Stop'
$generated = 'contract/tsp-output', 'backend/api', 'frontend/src/api'

function Read-Generated {
    $files = @{}
    foreach ($file in Get-ChildItem -Path $generated -Recurse -File) {
        $files[$file.FullName] = [Convert]::ToBase64String([IO.File]::ReadAllBytes($file.FullName))
    }
    $files
}

function Restore-Generated($files) {
    foreach ($path in $files.Keys) {
        [IO.File]::WriteAllBytes($path, [Convert]::FromBase64String($files[$path]))
    }
}

$before = Read-Generated
mise run contract:generate
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$after = Read-Generated

$drifted = $before.Count -ne $after.Count -or @($after.Keys | Where-Object { $before[$_] -ne $after[$_] }).Count -gt 0
if ($drifted) {
    Restore-Generated $before
    Write-Error 'Сгенерированный код расходится с контрактом. Запустите mise run contract:generate и закоммитьте результат.'
    exit 1
}
