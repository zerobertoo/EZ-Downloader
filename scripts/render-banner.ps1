# Renderiza scripts/brand/banner.html em site/social.png (1280x640) com o Edge em modo headless.
$repoRoot = Split-Path -Parent $PSScriptRoot
$bannerHtml = Join-Path $repoRoot "scripts/brand/banner.html"
$outputPng = Join-Path $repoRoot "site/social.png"

$edge = (Get-Command msedge -ErrorAction SilentlyContinue).Source
if (-not $edge) {
    $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
}
if (-not (Test-Path $edge)) {
    throw "Edge não encontrado. Instale o Microsoft Edge ou ajuste o caminho em render-banner.ps1."
}

$bannerUrl = ([System.Uri]$bannerHtml).AbsoluteUri
& $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
    --window-size=1280,640 --virtual-time-budget=3000 "--screenshot=$outputPng" $bannerUrl | Out-Null

if (-not (Test-Path $outputPng)) {
    throw "O Edge não gerou $outputPng"
}
Write-Output "Gerado: $outputPng"
