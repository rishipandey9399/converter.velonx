param(
  [string]$ExePath = (Join-Path (Split-Path -Parent $PSScriptRoot) "Converter.exe")
)

if (-not (Test-Path -LiteralPath $ExePath)) {
  Write-Error "Converter executable not found at: $ExePath. Pass -ExePath <path-to-Converter.exe>"
  exit 1
}

$Resolved = (Resolve-Path -LiteralPath $ExePath).Path
$Key = "HKCU:\Software\Classes\*\shell\ConverterDonut"
$CmdKey = Join-Path $Key "command"

New-Item -Path $Key -Force | Out-Null
Set-ItemProperty -Path $Key -Name "(Default)" -Value "Convert with Converter"
Set-ItemProperty -Path $Key -Name "Icon" -Value $Resolved

New-Item -Path $CmdKey -Force | Out-Null
Set-ItemProperty -Path $CmdKey -Name "(Default)" -Value "`"$Resolved`" --donut `"%1`""

Write-Host "Registered Windows Explorer context menu -> $Resolved" -ForegroundColor Green
