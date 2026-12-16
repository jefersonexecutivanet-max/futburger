@echo off
chcp 65001 >nul
title FUT BURGER - Servidor de Delivery
cd /d "%~dp0server"

set "IP="
for /f "usebackq tokens=*" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 ^| Where-Object {$_.IPAddress -ne '127.0.0.1' -and $_.PrefixOrigin -ne 'WellKnown'} ^| Select-Object -First 1 -ExpandProperty IPAddress)"`) do set "IP=%%i"

echo.
echo  ============================================================
echo   FUT BURGER - SISTEMA DE DELIVERY
echo  ============================================================
echo.
echo   No seu computador:  http://localhost:3001
if defined IP echo   Na mesma rede:     http://%IP%:3001
echo.
echo   Para compartilhar na mesma Wi-Fi, use o link da rede acima.
echo   Deixe esta janela aberta. Pressione Ctrl+C para encerrar.
echo.
echo  ============================================================
echo.

node src/index.js

echo.
echo Servidor encerrado.
pause
