@echo off
setlocal

cd /d "%~dp0"
title Selfit Assistent - Servidor Local

echo ============================================
echo  Selfit Assistent - Inicializacao Local
echo ============================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js nao encontrado.
  echo Instale o Node.js 20+ e tente novamente.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo npm nao encontrado.
  echo Reinstale o Node.js e tente novamente.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/5] Instalando dependencias...
  call npm install
  if errorlevel 1 goto :fail
) else (
  echo [1/5] Dependencias ja instaladas.
)

echo [2/5] Gerando Prisma Client...
call npm run prisma:generate
if errorlevel 1 goto :fail

echo [3/5] Preparando banco local...
call npm run db:bootstrap
if errorlevel 1 goto :fail

echo [4/5] Gerando build de producao...
call npm run build
if errorlevel 1 goto :fail

echo [5/5] Iniciando sistema...
start "" http://localhost:3000/login
call npm run start:prod
goto :eof

:fail
echo.
echo Falha ao iniciar o sistema.
echo Verifique o erro acima e tente novamente.
pause
exit /b 1
