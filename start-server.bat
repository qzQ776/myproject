@echo off
title 校园书享 - 本地服务器
echo.
echo ========================================
echo   校园书享 - 启动本地服务器
echo ========================================
echo.
echo 正在启动本地服务器...
echo.
echo 服务器地址: http://localhost:8000
echo.
echo 启动后请在浏览器中打开上述地址
echo 按 Ctrl+C 停止服务器
echo.
echo ========================================
echo.

REM 尝试使用Python启动HTTP服务器
python -m http.server 8000

REM 如果Python不可用，尝试使用Node.js的http-server
if errorlevel 1 (
    echo Python启动失败，尝试使用Node.js...
    npx http-server -p 8000
)

REM 如果Node.js也不可用，尝试使用PHP内置服务器
if errorlevel 1 (
    echo Node.js启动失败，尝试使用PHP...
    php -S localhost:8000
)

REM 如果都不可用，显示错误信息
if errorlevel 1 (
    echo.
    echo 错误：无法启动服务器！
    echo 请确保已安装以下工具之一：
    echo   - Python 3.x
    echo   - Node.js
    echo   - PHP
    echo.
    echo 或者直接在浏览器中打开index.html文件
    pause
)