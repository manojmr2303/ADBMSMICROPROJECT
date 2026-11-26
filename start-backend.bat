@echo off
echo Starting MediBranch Backend Server...
echo.

cd backend

if not exist .env (
    echo Creating .env file from .env.example...
    copy .env.example .env
)

echo Installing dependencies (if needed)...
call npm install

echo Starting backend server...
call npm run dev

pause
