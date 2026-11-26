@echo off
echo Starting MediBranch Frontend...
echo.

cd frontend

echo Installing dependencies (if needed)...
call npm install

echo Starting frontend dev server...
call npm run dev

pause
