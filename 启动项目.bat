@echo off
title 校园书享 - 快速启动
echo.
echo ========================================
echo   校园书享 - 闲置书籍共享平台
echo ========================================
echo.
echo 正在打开校园书享平台...
echo.

REM 直接在浏览器中打开index.html
start "" "%~dp0index.html"

echo.
echo 校园书享平台已在浏览器中打开！
echo.
echo 注意：某些浏览器可能会因安全限制而无法正常运行JavaScript。
echo 如果遇到问题，请使用本地服务器运行项目。
echo.
echo ========================================
echo.

pause