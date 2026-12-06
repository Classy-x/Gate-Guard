$serverProcess = Start-Process -FilePath "node" -ArgumentList "dist/server.js" -WorkingDirectory $PSScriptRoot -PassThru -NoNewWindow
Start-Sleep -Seconds 2

try {
    Write-Host "`n=== 1. Health Probe Test ==="
    $health = curl.exe -s http://localhost:4000/health
    Write-Host $health

    Write-Host "`n=== 2. Check Services API ==="
    $services = curl.exe -s http://localhost:4000/api/services
    Write-Host $services

    Write-Host "`n=== 3. Test Valid Proxy Request (Expect 200 OK) ==="
    $validRes = curl.exe -s -i -H "x-api-key: gg_live_demo_test_key_123456" http://localhost:4000/proxy/jsonplaceholder/posts/1
    $validRes | Select-Object -First 10 | ForEach-Object { Write-Host $_ }

    Write-Host "`n=== 4. Test Unauthenticated Request (Expect 401) ==="
    $unauthRes = curl.exe -s -i http://localhost:4000/proxy/jsonplaceholder/posts/1
    $unauthRes | Select-Object -First 6 | ForEach-Object { Write-Host $_ }

    Write-Host "`n=== 5. Rapid Fire 12 Requests to Trigger Sliding Window Rate Limit (Limit: 10/min) ==="
    for ($i = 1; $i -le 12; $i++) {
        $status = curl.exe -s -o /dev/null -w "%{http_code}" -H "x-api-key: gg_live_demo_test_key_123456" http://localhost:4000/proxy/jsonplaceholder/posts/1
        Write-Host "Request $i HTTP Status: $status"
    }

    Write-Host "`n=== 6. Waiting 3s for Batch Logger to Flush to PostgreSQL... ==="
    Start-Sleep -Seconds 3

    Write-Host "`n=== 7. Verify Analytics Overview ==="
    $analytics = curl.exe -s http://localhost:4000/api/analytics/overview
    Write-Host $analytics
}
finally {
    Stop-Process -Id $serverProcess.Id -Force
    Write-Host "`n🛑 Server stopped successfully."
}
