@echo off
echo ============================================
echo   InvoiceCash AI - Invoice-to-Cash Platform
echo ============================================
echo.

echo [1/2] Starting Flask Backend (port 5000)...
start "Flask Backend" /B python backend\app.py

echo Waiting for backend to initialize...
timeout /t 5 /nobreak >nul

echo [2/2] Starting React Frontend (port 3000)...
start "React Frontend" /B cmd /c "cd frontend && npx react-scripts start"

echo.
echo ============================================
echo   Backend:  http://localhost:5000
echo   Frontend: http://localhost:3000
echo ============================================
echo.
echo Default login: demo@invoicecash.com / demo123
echo.
pause
