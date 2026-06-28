@echo off
rem ============================================================
rem  dict-starlink-reservation — launch both dev servers
rem  User UI   → http://localhost:3000  (window 1)
rem  Admin UI  → http://localhost:3001  (window 2)
rem
rem  Uses node_modules\.bin\next.cmd directly so it is NOT
rem  blocked by PowerShell's execution policy.
rem ============================================================

set "ROOT=C:\Users\luthe\.gemini\antigravity-ide\scratch\dict-starlink-reservation"
set "NEXT=%ROOT%\node_modules\.bin\next.cmd"

echo Starting User UI on http://localhost:3000 ...
start "User UI (3000)" cmd /k "cd /d %ROOT% && "%NEXT%" dev -p 3000"

echo Starting Admin UI on http://localhost:3001 ...
start "Admin UI (3001)" cmd /k "cd /d %ROOT% && "%NEXT%" dev -p 3001"

echo.
echo Both servers are starting — give them ~10 seconds to compile.
echo    User  Portal: http://localhost:3000
echo    Admin Portal: http://localhost:3001
