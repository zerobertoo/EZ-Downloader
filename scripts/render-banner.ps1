# Renderiza scripts/brand/banner.html em site/social.png (1280x640) com o Edge em modo headless.
# Se o Edge não estiver no caminho padrão, defina EDGE_PATH com o executável (ou o Chrome).
$repoRoot = Split-Path -Parent $PSScriptRoot
$bannerHtml = Join-Path $repoRoot "scripts/brand/banner.html"
$outputPng = Join-Path $repoRoot "site/social.png"

$candidates = @(
    $env:EDGE_PATH,
    (Get-Command msedge -ErrorAction SilentlyContinue).Source,
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe"
)
$edge = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $edge) {
    throw "Edge não encontrado. Defina EDGE_PATH com o caminho do msedge.exe (ou do Chrome)."
}

# apaga a imagem antiga: sem isso, uma falha do Edge passaria despercebida
Remove-Item $outputPng -ErrorAction SilentlyContinue

$bannerUrl = ([System.Uri]$bannerHtml).AbsoluteUri
& $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
    --window-size=1280,640 --virtual-time-budget=3000 "--screenshot=$outputPng" $bannerUrl | Out-Null

if (-not (Test-Path $outputPng)) {
    throw "O Edge não gerou $outputPng"
}
Write-Output "Gerado: $outputPng"
