<#
.SYNOPSIS
    Collect endpoint health and network connectivity evidence from a Windows EUD.

.DESCRIPTION
    Gathers OS, disk, and memory facts, NIC addressing, gateway and DNS tests,
    and recent System/Security errors. Writes a JSON report and a Markdown
    summary a technician can attach to a ticket.

    Safe to run as a standard help-desk user for most checks. Event log queries
    may need elevation on locked-down clinic images.

.PARAMETER ComputerName
    Local or remote computer. Defaults to the current machine.

.PARAMETER OutputDirectory
    Folder for the JSON and Markdown reports.

.EXAMPLE
    .\Invoke-EudDiagnostics.ps1

.EXAMPLE
    .\Invoke-EudDiagnostics.ps1 -ComputerName EACH-RAD-WS14 -OutputDirectory .\reports
#>
[CmdletBinding()]
param(
    [string]$ComputerName = $env:COMPUTERNAME,
    [string]$OutputDirectory = $(Join-Path -Path $PSScriptRoot -ChildPath 'reports')
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'

function Test-IsWindowsHost {
    return [System.Runtime.InteropServices.RuntimeInformation]::IsOSPlatform(
        [System.Runtime.InteropServices.OSPlatform]::Windows
    )
}

if (-not (Test-Path -LiteralPath $OutputDirectory)) {
    New-Item -ItemType Directory -Path $OutputDirectory | Out-Null
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$jsonPath = Join-Path $OutputDirectory ("eud-diag-{0}-{1}.json" -f $ComputerName, $stamp)
$mdPath = Join-Path $OutputDirectory ("eud-diag-{0}-{1}.md" -f $ComputerName, $stamp)

$report = [ordered]@{
    generatedAt  = (Get-Date).ToString('o')
    computerName = $ComputerName
    collector    = $env:USERNAME
    os           = $null
    hardware     = $null
    adapters     = @()
    connectivity = [ordered]@{}
    events       = @()
    findings     = @()
}

if (-not (Test-IsWindowsHost)) {
    $report.findings += 'This script is written for Windows EUDs. Use scripts/net_diag.sh on Linux or macOS.'
    $report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $jsonPath -Encoding UTF8
    Write-Warning $report.findings[0]
    Write-Host "Wrote $jsonPath"
    return
}

try {
    $os = Get-CimInstance -ClassName Win32_OperatingSystem -ComputerName $ComputerName
    $cs = Get-CimInstance -ClassName Win32_ComputerSystem -ComputerName $ComputerName
    $disk = Get-CimInstance -ClassName Win32_LogicalDisk -ComputerName $ComputerName -Filter "DeviceID='C:'"

    $freePct = if ($disk.Size) { [math]::Round(($disk.FreeSpace / $disk.Size) * 100, 1) } else { $null }
    $report.os = [ordered]@{
        caption     = $os.Caption
        version     = $os.Version
        lastBoot    = $os.LastBootUpTime
        freeMemoryMB = [math]::Round($os.FreePhysicalMemory / 1024, 0)
        totalMemoryGB = [math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
    }
    $report.hardware = [ordered]@{
        manufacturer = $cs.Manufacturer
        model        = $cs.Model
        cDriveFreePct = $freePct
    }

    if ($freePct -ne $null -and $freePct -lt 10) {
        $report.findings += "C: has only $freePct% free space. Low disk space commonly freezes clinic apps."
    }
}
catch {
    $report.findings += "Hardware inventory failed: $($_.Exception.Message)"
}

try {
    $adapters = Get-NetIPConfiguration -ComputerName $ComputerName -ErrorAction Stop
    foreach ($adapter in $adapters) {
        $ipv4 = @($adapter.IPv4Address | ForEach-Object { $_.IPAddress })
        $report.adapters += [ordered]@{
            name    = $adapter.InterfaceAlias
            ipv4    = $ipv4
            gateway = @($adapter.IPv4DefaultGateway | ForEach-Object { $_.NextHop })
            dns     = @($adapter.DNSServer.ServerAddresses)
        }
        if ($ipv4 | Where-Object { $_ -like '169.254.*' }) {
            $report.findings += "Adapter $($adapter.InterfaceAlias) has an APIPA address. DHCP did not answer."
        }
    }
}
catch {
    $ipconfig = ipconfig /all | Out-String
    $report.adapters += [ordered]@{ name = 'ipconfig-fallback'; raw = $ipconfig }
}

$gateway = $null
foreach ($adapter in $report.adapters) {
    if ($adapter.gateway -and $adapter.gateway.Count -gt 0) {
        $gateway = $adapter.gateway[0]
        break
    }
}

if ($gateway) {
    $gwPing = Test-Connection -ComputerName $gateway -Count 2 -Quiet
    $report.connectivity.gateway = $gateway
    $report.connectivity.gatewayReachable = $gwPing
    if (-not $gwPing) {
        $report.findings += "Default gateway $gateway did not answer ping."
    }
}
else {
    $report.findings += 'No default gateway found.'
}

try {
    $dns = Resolve-DnsName -Name 'localhost' -ErrorAction Stop
    $report.connectivity.dnsLookup = [bool]$dns
}
catch {
    $report.connectivity.dnsLookup = $false
    $report.findings += 'Local DNS resolution test failed.'
}

try {
    $events = Get-WinEvent -ComputerName $ComputerName -FilterHashtable @{
        LogName   = 'System'
        Level     = 2
        StartTime = (Get-Date).AddHours(-24)
    } -MaxEvents 15 -ErrorAction Stop
    $report.events = @(
        $events | ForEach-Object {
            [ordered]@{
                time    = $_.TimeCreated.ToString('o')
                id      = $_.Id
                provider = $_.ProviderName
                message = ($_.Message -split "`n")[0]
            }
        }
    )
}
catch {
    $report.findings += "Could not read System errors: $($_.Exception.Message)"
}

$report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

$md = @()
$md += "# EUD diagnostic report — $ComputerName"
$md += ""
$md += "- Collected: $($report.generatedAt)"
$md += "- Technician: $($report.collector)"
$md += "- OS: $($report.os.caption) $($report.os.version)"
$md += "- RAM: $($report.os.totalMemoryGB) GB total, $($report.os.freeMemoryMB) MB free"
$md += "- C: free: $($report.hardware.cDriveFreePct)%"
$md += ""
$md += "## Findings"
if ($report.findings.Count -eq 0) {
    $md += "- No automatic findings. Continue with the user symptom."
}
else {
    foreach ($finding in $report.findings) { $md += "- $finding" }
}
$md += ""
$md += "## Adapters"
foreach ($adapter in $report.adapters) {
    $md += ("- {0}: {1} gw {2}" -f $adapter.name, ($adapter.ipv4 -join ', '), ($adapter.gateway -join ', '))
}
$md += ""
$md += "Do not paste patient identifiers into this report."
$md -join [Environment]::NewLine | Set-Content -LiteralPath $mdPath -Encoding UTF8

Write-Host "Wrote $jsonPath"
Write-Host "Wrote $mdPath"
if ($report.findings.Count -gt 0) {
    Write-Host "Findings:"
    $report.findings | ForEach-Object { Write-Host " - $_" }
}
