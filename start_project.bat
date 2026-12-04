@echo off
title NutriMedAI Launcher
echo ========================================================
echo               Launching NutriMedAI
echo ========================================================
echo.

cd /d "%~dp0"
if not exist "backend" if exist "%~dp0NutriMediAI-main\backend" cd /d "%~dp0NutriMediAI-main"

echo [1/2] Starting FastAPI Backend on port 8001...
start "NutriMedAI Backend (Port 8001)" cmd /k "cd backend && python -m uvicorn main:app --reload --port 8001"

echo [2/2] Starting React Vite Frontend on port 5173...
start "NutriMedAI Frontend (Port 5173)" cmd /k "cd frontend && npm run dev"

echo.
echo Waiting for servers to initialize...
timeout /t 3 /nobreak >nul

echo Opening application in default browser...
start http://localhost:5173

echo.
echo NutriMedAI is running!
echo - Frontend: http://localhost:5173
echo - Backend API: http://127.0.0.1:8001
echo - API Documentation: http://127.0.0.1:8001/docs
echo ========================================================
