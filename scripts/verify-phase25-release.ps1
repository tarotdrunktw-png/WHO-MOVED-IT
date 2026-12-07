$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    function Invoke-Checked([string]$Exe, [string[]]$Arguments) {
        & $Exe @Arguments
        if ($LASTEXITCODE -ne 0) { throw "$Exe $Arguments failed ($LASTEXITCODE)" }
    }
    Invoke-Checked 'node' @('scripts/verify-phase18.mjs')
    foreach ($task in @('typecheck','test:recovery','test:archive','test:performance','test:qa','test:beta','test:signaling')) {
        Invoke-Checked 'npm.cmd' @('run',$task)
    }
    Invoke-Checked 'node' @('--test','cloudflare/test.mjs')
    Invoke-Checked 'node' @('scripts/test-phase18-ui.mjs')
    Invoke-Checked 'node' @('scripts/test-phase19-ui.mjs')
    Invoke-Checked 'npm.cmd' @('test')
    Invoke-Checked 'npm.cmd' @('run','build')
    Write-Host 'PHASE 25 AUTOMATED GATE PASS (manual acceptance remains pending)' -ForegroundColor Green
} finally { Pop-Location }
