@echo off
echo Starting MediBranch Full-Stack Application...
echo.
echo This will start both Backend and Frontend servers.
echo.

echo =====================================================
echo Step 1: Starting Backend Server (Port 3000)
echo =====================================================
start "MediBranch Backend" cmd /k "cd backend && npm run dev"

timeout /t 5 /nobreak >nul

echo =====================================================
echo Step 2: Starting Frontend Server (Port 5174)
echo =====================================================
start "MediBranch Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo =====================================================
echo Servers Started!
echo =====================================================
echo Backend: http://localhost:3000
echo Frontend: http://localhost:5174
echo.
echo Press any key to close this window (servers will continue running)...
pause
