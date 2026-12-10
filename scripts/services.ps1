<#
  Local services without Docker (CLAUDE.md "Local environment", plan/09).
    pwsh scripts/services.ps1 start | stop | status      (or: pnpm services:start / :stop / :status)

  MySQL      XAMPP MariaDB 10.4 (E:\xampp)               :3306   started separately (mysql_start.bat)
  Redis      redis-windows 8.x (winget)                  :6379
  Mailpit    mailpit (winget)                            :1025 SMTP, http://localhost:8025 UI
  S3         SeaweedFS weed.exe (.tools/, R2 stand-in)   :8333   (MinIO stopped publishing binaries)

  Data lives in .data/ (gitignored). Ports avoid XAMPP's 8080/9000. Other apps' ports are left alone.
#>
param([ValidateSet('start', 'stop', 'status')][string]$Action = 'status')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$data = Join-Path $root '.data'
$winget = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet'

function Find-Exe($name, $fallback) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $hit = Get-ChildItem -Path "$winget\Links", "$winget\Packages" -Recurse -Filter "$name.exe" -ErrorAction SilentlyContinue |
    Select-Object -First 1
  if ($hit) { return $hit.FullName }
  return $fallback
}

$services = @(
  @{ Name = 'redis'; Port = 6379; Exe = (Find-Exe 'redis-server' $null)
     Args = { @('--port', '6379', '--dir', (Join-Path $data 'redis'), '--appendonly', 'yes', '--save', '""') } },
  @{ Name = 'mailpit'; Port = 1025; Exe = (Find-Exe 'mailpit' $null)
     Args = { @('--smtp', '127.0.0.1:1025', '--listen', '127.0.0.1:8025', '--database', (Join-Path $data 'mailpit\mailpit.db')) } },
  @{ Name = 's3'; Port = 8333; Exe = (Join-Path $root '.tools\weed.exe')
     Args = { @('server', "-dir=$(Join-Path $data 'seaweed')", '-ip=127.0.0.1',
               '-master.port=9334', '-volume.port=8381', '-filer', '-filer.port=8889',
               '-s3', '-s3.port=8333', "-s3.config=$(Join-Path $data 's3.json')") } }
)

function Test-Port($port) {
  [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

function Write-S3Config {
  # Credentials must match R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in .env.local.
  $envFile = Join-Path $root '.env.local'
  $vals = @{}
  if (Test-Path $envFile) {
    Get-Content $envFile | Where-Object { $_ -match '^(R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY)=(.*)$' } |
      ForEach-Object { $vals[$Matches[1]] = $Matches[2].Trim('"') }
  }
  $ak = if ($vals.R2_ACCESS_KEY_ID) { $vals.R2_ACCESS_KEY_ID } else { 'devaccesskey' }
  $sk = if ($vals.R2_SECRET_ACCESS_KEY) { $vals.R2_SECRET_ACCESS_KEY } else { 'devsecretkey' }
  $cfg = @{ identities = @(@{ name = 'dev'
        credentials = @(@{ accessKey = $ak; secretKey = $sk })
        actions = @('Admin', 'Read', 'Write', 'List', 'Tagging') }) }
  # UTF-8 without BOM: Windows PowerShell's -Encoding utf8 adds one, which SeaweedFS rejects.
  [IO.File]::WriteAllText((Join-Path $data 's3.json'), ($cfg | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding $false))
}

switch ($Action) {
  'start' {
    foreach ($d in 'redis', 'mailpit', 'seaweed') { New-Item -ItemType Directory -Force (Join-Path $data $d) | Out-Null }
    Write-S3Config
    foreach ($s in $services) {
      if (Test-Port $s.Port) { Write-Host "  $($s.Name): already listening on :$($s.Port)"; continue }
      if (-not $s.Exe -or -not (Test-Path $s.Exe)) { Write-Warning "$($s.Name): executable not found"; continue }
      $log = Join-Path $data "$($s.Name).log"
      Start-Process -FilePath $s.Exe -ArgumentList (& $s.Args) -WindowStyle Hidden `
        -RedirectStandardOutput $log -RedirectStandardError "$log.err" | Out-Null
      Write-Host "  $($s.Name): starting on :$($s.Port) (log: .data\$($s.Name).log)"
    }
  }
  'stop' {
    foreach ($s in $services) {
      $conn = Get-NetTCPConnection -LocalPort $s.Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
      if (-not $conn) { Write-Host "  $($s.Name): not running"; continue }
      $proc = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
      # Only stop our own binaries, never another app that happens to use the port.
      if ($proc -and $s.Exe -and $proc.Path -eq $s.Exe) { Stop-Process -Id $proc.Id; Write-Host "  $($s.Name): stopped" }
      else { Write-Host "  $($s.Name): :$($s.Port) is held by $($proc.ProcessName); left alone" }
    }
  }
  'status' {
    foreach ($s in $services + @(@{ Name = 'mysql'; Port = 3306 })) {
      Write-Host ("  {0,-8} :{1,-5} {2}" -f $s.Name, $s.Port, $(if (Test-Port $s.Port) { 'up' } else { 'down' }))
    }
  }
}
