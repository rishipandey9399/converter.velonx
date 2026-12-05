$Key = "HKCU:\Software\Classes\*\shell\ConverterDonut"
if (Test-Path $Key) {
  Remove-Item -Path $Key -Recurse -Force
  Write-Host "Removed Converter from Windows Explorer context menu." -ForegroundColor Yellow
} else {
  Write-Host "Converter Explorer menu entry was not present."
}
