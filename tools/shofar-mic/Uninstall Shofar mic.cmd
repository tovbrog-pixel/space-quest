@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0ShofarMic.ps1" restore
reg delete "HKCU\Software\Classes\shofar-mic" /f >nul
echo Shofar mic helper removed.
pause
