@echo off
title KitFlow
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js nao encontrado. Instale o Node 22+ e tente de novo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo npm nao encontrado. Reinstale o Node.js com npm.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Instalando dependencias pela primeira vez...
  call npm install
  if errorlevel 1 (
    echo Falha no npm install.
    pause
    exit /b 1
  )
)

echo.
echo  KitFlow iniciando...
echo  UI:  http://localhost:5173
echo  API: http://localhost:8787
echo  Feche esta janela para encerrar o sistema.
echo.

start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:5173/"

call npm run dev
echo.
echo KitFlow encerrado.
pause
