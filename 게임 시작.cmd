@echo off
cd /d "%~dp0game"
where node >nul 2>nul
if errorlevel 1 (
  powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show([regex]::Unescape('Node.js\uac00 \uc5c6\uc5b4\uc11c \uac8c\uc784\uc744 \uc5f4 \uc218 \uc5c6\uc5b4\uc694.\nNode.js\ub97c \uc124\uce58\ud55c \ub4a4\uc5d0 \ub2e4\uc2dc \ub20c\ub7ec \uc8fc\uc138\uc694.'), [regex]::Unescape('\uc0bc\uad6d\uc5f4\uc9c4'))"
  exit /b 1
)
start "yeoljin" /min node tools\launch.mjs
