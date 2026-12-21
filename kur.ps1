# ŞarkıBul kurulumu (arkadaşlar için). PowerShell'de çalıştır:
#   irm https://raw.githubusercontent.com/AliTas66/SarkiBul/main/kur.ps1 | iex
$ErrorActionPreference = "Stop"
$Repo = "AliTas66/SarkiBul"
$Dir = Join-Path $env:USERPROFILE "SarkiBul"

New-Item -ItemType Directory -Force $Dir | Out-Null
$zip = Join-Path $env:TEMP "sarkibul-kur.zip"
$tmp = Join-Path $env:TEMP "sarkibul-kur"
Invoke-WebRequest "https://github.com/$Repo/archive/refs/heads/main.zip" -OutFile $zip -UseBasicParsing
Expand-Archive $zip $tmp -Force
$src = (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName
Copy-Item "$src\*" $Dir -Recurse -Force
Remove-Item $zip, $tmp -Recurse -Force

# Her girişte ve 2 saatte bir sessizce güncelle
$action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Dir\guncelle.ps1`""
$trigger = New-ScheduledTaskTrigger -AtLogOn
$trigger.Repetition = (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 2)).Repetition
Register-ScheduledTask -TaskName "SarkiBul Guncelle" -Action $action -Trigger $trigger -Force `
    -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries) | Out-Null

Set-Clipboard -Value $Dir
Write-Host "`nDosyalar hazir: $Dir (yolu panoya kopyaladim)" -ForegroundColor Green
Write-Host "Simdi Brave'de brave://extensions sayfasini ac, Gelistirici modunu ac,"
Write-Host "'Load unpacked' ile bu klasoru sec. Bundan sonra guncellemeler kendiliginden gelir."
