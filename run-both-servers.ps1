#======================================================================
# Run two independent Next.js dev servers for the dict-starlink-reservation project.
#  - User UI (port 3000)  → npm run dev:user
#  - Admin UI (port 3001) → npm run dev:admin
# Each server logs its stderr to its own file:
#   launch-log-user.txt
#   launch-log-admin.txt
#======================================================================

$projectRoot = 'C:\Users\luthe\.gemini\antigravity-ide\scratch\dict-starlink-reservation'

function Start-NextDevServer {
    param(
        [int]$Port,
        [string]$Title,
        [string]$Script,   # npm script name (dev:user or dev:admin)
        [string]$LogFile   # where to redirect stderr
    )

    # Build a command that runs npm via cmd.exe – bypasses PowerShell execution policy
    $innerCmd = @"
cmd /c \"npm run $Script\" 2>> `"$LogFile`"
"@

    # Wrapper that sets PORT, changes to project dir, then runs the cmd line
    $wrapper = @"
`$env:PORT = $Port
Set-Location -Path '$projectRoot'
$innerCmd
"@

    Start-Process -FilePath 'powershell' -ArgumentList @('-NoExit','-Command',$wrapper) -WindowStyle Normal -WorkingDirectory $projectRoot | Out-Null
    Write-Host "✅ Launched $Title on http://localhost:$Port (logs → $LogFile)"
}

# -------------------------------------------------
# Start both servers
# -------------------------------------------------
Start-NextDevServer -Port 3000 -Title 'User UI'  -Script 'dev:user' -LogFile "$projectRoot\launch-log-user.txt"
Start-NextDevServer -Port 3001 -Title 'Admin UI' -Script 'dev:admin' -LogFile "$projectRoot\launch-log-admin.txt"

Write-Host "\nBoth servers are starting. Open the URLs:"
Write-Host "   • http://localhost:3000"
Write-Host "   • http://localhost:3001"
