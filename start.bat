@echo off
echo Starting TaskMaster...
start "TaskMaster Server" cmd /k "cd server && node index.js"
timeout /t 1 /nobreak >nul
start "TaskMaster Client" cmd /k "cd client && npm run dev"
timeout /t 2 /nobreak >nul
start "" "http://localhost:5173"
echo.
echo TaskMaster is running!
echo   Server: http://localhost:3001
echo   App:    http://localhost:5173
