@echo off
chcp 65001 > nul
title BISTMind Backend - Uvicorn Server
echo ===================================
echo Backend Sunucusu Başlatılıyor...
echo ===================================
cd /d c:\Users\Emre\borsaArena\backend
c:\Users\Emre\borsaArena\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
pause
