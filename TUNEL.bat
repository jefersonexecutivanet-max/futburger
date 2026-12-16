@echo off
chcp 65001 >nul
title FUT BURGER - Link externo temporario
cd /d "%~dp0"

echo.
echo  ============================================================
echo   FUT BURGER - LINK EXTERNO TEMPORARIO
echo  ============================================================
echo.

if not exist "%~dp0cloudflared.exe" (
  echo   cloudflared.exe nao encontrado nesta pasta.
  echo.
  echo   1) Baixe o arquivo oficial do Cloudflare:
  echo      https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
  echo.
  echo   2) Salve como cloudflared.exe dentro desta pasta:
  echo      %~dp0
  echo.
  echo   3) Rode este arquivo novamente.
  echo.
  pause
  exit /b
)

echo   O servidor precisa estar rodando em outra janela (INICIAR.bat).
echo   Esta janela vai mostrar um link https://...trycloudflare.com
echo   Envie esse link ao cliente. Ele funciona enquanto esta janela
echo   estiver aberta e o computador ficar ligado.
echo.
echo  ============================================================
echo.

"%~dp0cloudflared.exe" tunnel --url http://localhost:3001

echo.
echo Tunel encerrado.
pause
