@echo off
rem Double-click to build PoE Filter Manager's exe from the code. See scripts\build-exe.ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-exe.ps1" %*
echo.
pause
