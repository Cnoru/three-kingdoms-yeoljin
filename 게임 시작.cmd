@echo off
set "ps=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
cd /d "%~dp0game" 2>nul
if not exist tools\start.ps1 (
  "%ps%" -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show([regex]::Unescape('\uc555\ucd95\uc744 \uba3c\uc800 \ud480\uc5b4\uc57c \ud568.\n\ub0b4\ub824\ubc1b\uc740 \ud30c\uc77c\uc744 \uc624\ub978\ucabd \ud074\ub9ad\ud574\uc11c \uc555\ucd95\uc744 \ud47c \ub4a4, \ud480\ub9b0 \ud3f4\ub354\uc5d0\uc11c \ub2e4\uc2dc \uc2e4\ud589\ud560 \uac83.'), [regex]::Unescape('\uc0bc\uad6d\uc5f4\uc9c4'))"
  exit /b 1
)
start "yeoljin" /min "%ps%" -NoProfile -ExecutionPolicy Bypass -File tools\start.ps1
