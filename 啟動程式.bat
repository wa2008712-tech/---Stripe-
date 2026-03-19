@echo off
chcp 65001 > nul
title 台股權證量化篩選系統

echo ============================================
echo   台股權證量化篩選系統
echo ============================================
echo.

:: 確認 Node.js 是否安裝
where node > nul 2>&1
if errorlevel 1 (
    echo [錯誤] 找不到 Node.js，請先安裝 Node.js：
    echo   https://nodejs.org/
    pause
    exit /b 1
)

:: 首次執行自動安裝套件
if not exist node_modules (
    echo [初始化] 首次執行，正在安裝套件（約需 1-3 分鐘）...
    npm install
    if errorlevel 1 (
        echo [錯誤] 套件安裝失敗，請確認網路連線後重試。
        pause
        exit /b 1
    )
    echo.
)

echo [啟動] 正在開啟台股權證量化篩選系統...
npm run electron:dev
