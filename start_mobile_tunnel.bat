@echo off
title NutriMed - Mobile Tunnel (any Wi-Fi)
cd /d "%~dp0"

echo ========================================================
echo   NutriMed mobile share (works on any Wi-Fi / phone)
echo ========================================================
echo.
echo This is the web-app equivalent of Expo Go tunnel.
echo Keep this window open while others use the app.
echo.

echo [1/3] Backend on port 8000...
start "NutriMed Backend" cmd /k "cd /d "%~dp0backend" && python -m uvicorn main:app --reload --port 8000"

timeout /t 2 /nobreak >nul

echo [2/3] Frontend on port 5173...
start "NutriMed Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

timeout /t 4 /nobreak >nul

echo [3/3] Public tunnel Cloudflare (no IP password)...
echo.
echo When the https://....trycloudflare.com URL appears, open it in Chrome/Safari.
echo Do NOT use Expo Go. Do NOT use localtunnel IP password pages.
echo.
cd /d "%~dp0frontend"
npx --yes cloudflared tunnel --url http://127.0.0.1:5173
