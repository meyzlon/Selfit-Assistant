@echo off
setlocal

echo Encerrando processos na porta 3000...

for /f "tokens=5" %%p in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do (
  taskkill /PID %%p /F >nul 2>&1
)

echo Sistema encerrado (porta 3000 liberada).
pause
