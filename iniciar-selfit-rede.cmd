@echo off
setlocal EnableDelayedExpansion

cd /d "%~dp0"
title Selfit Assistent - Servidor em Rede Local

echo ============================================
echo  Selfit Assistent - Inicializacao em Rede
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
  echo [1/6] Instalando dependencias...
  call npm install
  if errorlevel 1 goto :fail
) else (
  echo [1/6] Dependencias ja instaladas.
)

echo [2/6] Gerando Prisma Client...
call npm run prisma:generate
if errorlevel 1 goto :fail

echo [3/6] Preparando banco local...
call npm run db:bootstrap
if errorlevel 1 goto :fail

echo [4/6] Aplicando seed (usuarios iniciais)...
call npm run prisma:seed
if errorlevel 1 goto :fail

echo [5/6] Gerando build de producao...
call npm run build
if errorlevel 1 goto :fail

echo.
echo Tentando liberar a porta 3000 no firewall...
net session >nul 2>&1
if errorlevel 1 (
  echo Aviso: execute este arquivo como Administrador para liberar firewall automaticamente.
  echo Se a conexao falhar no outro PC, crie regra de entrada TCP na porta 3000.
) else (
  netsh advfirewall firewall add rule name="Selfit Assistent 3000" dir=in action=allow protocol=TCP localport=3000 >nul 2>&1
  if errorlevel 1 (
    echo Aviso: nao foi possivel criar a regra de firewall automaticamente.
  ) else (
    echo Regra de firewall aplicada para porta 3000.
  )
)

set "SELFIT_IP="
set "SELFIT_HOTSPOT_IP="
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /R /C:"IPv4"') do (
  set "SELFIT_CANDIDATE=%%i"
  set "SELFIT_CANDIDATE=!SELFIT_CANDIDATE: =!"

  if /I "!SELFIT_CANDIDATE:~0,12!"=="192.168.137." (
    if not defined SELFIT_HOTSPOT_IP set "SELFIT_HOTSPOT_IP=!SELFIT_CANDIDATE!"
  )

  if not "!SELFIT_CANDIDATE!"=="127.0.0.1" if /I not "!SELFIT_CANDIDATE:~0,8!"=="169.254." (
    if /I not "!SELFIT_CANDIDATE!"=="192.168.137.1" (
      if not defined SELFIT_IP set "SELFIT_IP=!SELFIT_CANDIDATE!"
    )
  )
)

if not defined SELFIT_IP if defined SELFIT_HOTSPOT_IP set "SELFIT_IP=!SELFIT_HOTSPOT_IP!"

echo.
echo [6/6] Iniciando sistema em modo rede...
echo URL local: http://localhost:3000/login
if defined SELFIT_IP (
  echo URL para outros PCs: http://!SELFIT_IP!:3000/login
) else (
  echo URL para outros PCs: use o IP deste computador + :3000
  echo Dica: abra um Prompt e rode ^`ipconfig^` para ver o IPv4 ativo.
)
if defined SELFIT_HOTSPOT_IP (
  echo URL se estiverem no Hotspot deste PC: http://!SELFIT_HOTSPOT_IP!:3000/login
)
echo.

start "" http://localhost:3000/login
call npm run start -- --hostname 0.0.0.0 --port 3000
goto :eof

:fail
echo.
echo Falha ao iniciar o sistema em rede.
echo Verifique o erro acima e tente novamente.
pause
exit /b 1
