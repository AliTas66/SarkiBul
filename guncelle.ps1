# ŞarkıBul güncelleyici: GitHub'daki sürüm yeniyse dosyaları indirir.
# Eklenti diskteki değişikliği görünce kendini yeniden yükler.
$ErrorActionPreference = "Stop"
$Repo = "AliTas66/SarkiBul"
$Dir = $PSScriptRoot
$Log = Join-Path $Dir "guncelle.log"

function Get-Zip($target) {
    if ($env:SARKIBUL_TEST_ZIP) { Copy-Item $env:SARKIBUL_TEST_ZIP $target; return }
    Invoke-WebRequest "https://github.com/$Repo/archive/refs/heads/main.zip" -OutFile $target -UseBasicParsing
}

try {
    $local = [version](Get-Content (Join-Path $Dir "manifest.json") -Raw -Encoding UTF8 | ConvertFrom-Json).version
    $zip = Join-Path $env:TEMP "sarkibul-$PID.zip"
    $tmp = Join-Path $env:TEMP "sarkibul-$PID"
    Get-Zip $zip
    Expand-Archive $zip $tmp -Force
    $src = (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName
    $remote = [version](Get-Content (Join-Path $src "manifest.json") -Raw -Encoding UTF8 | ConvertFrom-Json).version
    if ($remote -gt $local) {
        # Önce eklenti dosyaları, manifest en son: yarım kalan kopya eklentiyi bozmasın
        Get-ChildItem $src -File | Where-Object { $_.Name -ne "manifest.json" } | Copy-Item -Destination $Dir -Force
        Copy-Item (Join-Path $src "manifest.json") $Dir -Force
        Add-Content $Log "$(Get-Date -Format s) $local -> $remote"
    }
} catch {
    Add-Content $Log "$(Get-Date -Format s) HATA: $($_.Exception.Message)"
} finally {
    Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
