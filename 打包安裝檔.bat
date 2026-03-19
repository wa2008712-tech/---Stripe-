@echo off
chcp 65001 > nul
title 台股權證量化篩選系統 - 建立安裝程式

echo ============================================
echo   建立 Windows 安裝程式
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

:: 安裝套件
if not exist node_modules (
    echo [初始化] 正在安裝套件...
    npm install
    if errorlevel 1 (
        echo [錯誤] 套件安裝失敗。
        pause
        exit /b 1
    )
    echo.
)

echo [建置] 正在編譯前端程式...
echo [建置] 正在打包成 Windows 安裝程式...
npm run electron:build

if errorlevel 1 (
    echo.
    echo [錯誤] 打包失敗，請查看上方錯誤訊息。
    pause
    exit /b 1
)

echo.
echo ============================================
echo   完成！
echo   安裝程式位於 dist-electron 資料夾中。
echo ============================================
echo.
explorer dist-electron
pause
