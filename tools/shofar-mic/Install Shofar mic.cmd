@echo off
rem Registers the shofar-mic: link for this Windows user only (no admin needed), so the game's start-screen light can run ShofarMic.ps1.
rem Run once. To remove: run "Uninstall Shofar mic.cmd".
set "PS1=%~dp0ShofarMic.ps1"
reg add "HKCU\Software\Classes\shofar-mic" /ve /d "URL:Shofar mic helper" /f >nul
reg add "HKCU\Software\Classes\shofar-mic" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\shofar-mic\shell\open\command" /ve /d "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"%PS1%\" \"%%1\"" /f >nul
echo Shofar mic helper installed. Current microphones:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PS1%" list
pause
