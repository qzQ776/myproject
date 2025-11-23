@echo off
echo 正在打开Supabase设置页面...
echo.
echo 1. 创建存储桶页面
start "" "%~dp0supabase-create-buckets.html"
echo.
echo 2. 数据库设置页面
start "" "%~dp0supabase-database-setup.html"
echo.
echo 两个页面已在默认浏览器中打开
echo.
echo 使用说明:
echo 1. 首先在数据库设置页面中创建所有表
echo 2. 然后在创建存储桶页面中创建存储桶
echo.
pause