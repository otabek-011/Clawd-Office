@echo off
setlocal
title Clawd Office - o'rnatish
if not exist "%~dp0clawd-office-2.0.0.vsix" (
  echo clawd-office-2.0.0.vsix bu papkada topilmadi.
  echo Clawd-Office-2.0.0.zip ni shu yerdan yuklab oling, papkaga oching va qayta urining:
  echo https://github.com/otabek-011/Clawd-Office/releases/latest
  goto end
)
set "CODE="
if exist "%LOCALAPPDATA%\Programs\Microsoft VS Code\bin\code.cmd" set "CODE=%LOCALAPPDATA%\Programs\Microsoft VS Code\bin\code.cmd"
if not defined CODE if exist "%ProgramFiles%\Microsoft VS Code\bin\code.cmd" set "CODE=%ProgramFiles%\Microsoft VS Code\bin\code.cmd"
if not defined CODE (
  echo VS Code topilmadi. Avval uni o'rnating: https://code.visualstudio.com
  goto end
)
where claude >nul 2>nul || if not exist "%USERPROFILE%\.local\bin\claude.exe" echo DIQQAT: Claude Code topilmadi. Clawd'lar ishlashi uchun u ham kerak: https://claude.com/claude-code
call "%CODE%" --list-extensions %* 2>nul | findstr /i /c:"pablodelucca.pixel-agents" >nul
if errorlevel 1 goto install
echo.
echo Pixel Agents (yoki Clawd Office'ning eski nusxasi) o'rnatilgan. Ikkalasi birga ishlamaydi.
choice /c HY /m "Eskisini o'chirib, Clawd Office o'rnatilsinmi? H = ha, Y = yo'q"
if errorlevel 2 goto end
call "%CODE%" --uninstall-extension pablodelucca.pixel-agents %*
:install
echo Clawd Office o'rnatilmoqda...
call "%CODE%" --install-extension "%~dp0clawd-office-2.0.0.vsix" --force %*
if errorlevel 1 (
  echo O'rnatib bo'lmadi. Yuqoridagi xabarni o'qing.
  goto end
)
echo.
echo TAYYOR. VS Code ochiq bo'lsa, hamma oynasini yopib qayta oching.
echo Keyin: Ctrl+Shift+P, Pixel Agents: Show Panel
:end
echo.
if not defined CLAWD_TEST pause
