# Get-AuthenticodeSignature returns UnknownError for signed MSI files.
# signtool verify is the check that matches what users and Windows trust.
$ErrorActionPreference = "Stop"

$signTool = Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\bin"
$signTool = Get-ChildItem $signTool -Filter signtool.exe -Recurse |
  Sort-Object FullName -Descending |
  Select-Object -First 1 -ExpandProperty FullName
if (-not $signTool) { throw "signtool.exe was not found" }

$files = Get-ChildItem "src-tauri\target\release\bundle\msi","src-tauri\target\release\bundle\nsis" -File -ErrorAction SilentlyContinue
if ($files.Count -eq 0) { throw "No Windows installer files found" }

foreach ($file in $files) {
  & $signTool verify /pa /v $file.FullName
  if ($LASTEXITCODE -ne 0) {
    throw "Authenticode verification failed for $($file.Name)"
  }
}
