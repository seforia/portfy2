@echo off
chcp 65001 > nul
echo ===================================
echo BISTMind AI - Tüm Sunucular Başlatılıyor
echo ===================================
echo.
echo Backend sunucusu yeni pencerede açılıyor...
start START-BACKEND.bat
timeout /t 3 /nobreak
echo.
echo Frontend sunucusu yeni pencerede açılıyor...
start START-FRONTEND.bat
timeout /t 3 /nobreak
echo.
echo ===================================
echo Başlangıç Tamamlandı!
echo ===================================
echo Backend:  http://localhost:8000
echo Frontend: http://localhost:5173
echo.
pause
