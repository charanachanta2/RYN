@echo off
echo === LocalGPT IDE : building Windows installer ===
call npm install
if errorlevel 1 goto fail
call npm run dist
if errorlevel 1 goto fail
echo.
echo Done. Your .exe files are in the "release" folder.
start "" release
goto end
:fail
echo Build failed - see the messages above.
pause
:end
