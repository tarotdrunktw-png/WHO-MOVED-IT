param([string]$BlenderExe = "")
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
if (!$BlenderExe) {
    $Cmd = Get-Command blender -ErrorAction SilentlyContinue
    if ($Cmd) { $BlenderExe = $Cmd.Source }
    else {
        $Candidates = Get-ChildItem "$env:ProgramFiles\Blender Foundation" -Filter blender.exe -Recurse -ErrorAction SilentlyContinue | Sort-Object FullName -Descending
        if ($Candidates) { $BlenderExe = @($Candidates)[0].FullName }
    }
}
if (!$BlenderExe -or !(Test-Path -LiteralPath $BlenderExe)) { throw "Blender not found. Supply -BlenderExe with the full path to blender.exe." }
& $BlenderExe --background --factory-startup --python-exit-code 1 --python (Join-Path $Root 'assets\blender\render_phase20.py')
if ($LASTEXITCODE -ne 0) { throw "Blender rendering failed" }
Write-Host "Blender art generated. Re-run local tests and build before deployment." -ForegroundColor Green
