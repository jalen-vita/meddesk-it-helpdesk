<#
.SYNOPSIS
    Provision a least-privilege clinic domain user for a healthcare help desk lab.

.DESCRIPTION
    Creates (or dry-runs) an Active Directory user from a role template:
    Nursing Staff, Clinic Admin, Radiology Tech, or IT Support.

    The script:
      * Builds a SAM account name from first initial + last name
      * Places the user in the role OU
      * Adds only the groups required for that job
      * Forces a password change at next logon
      * Writes a CSV audit row for every attempt

    When the ActiveDirectory module is not available, the script stays in
    simulation mode so it can be reviewed on a lab workstation.

.PARAMETER FirstName
    Given name.

.PARAMETER LastName
    Surname.

.PARAMETER Role
    Role template that controls OU and group membership.

.PARAMETER Department
    Clinic or department name stored on the account description.

.PARAMETER AuditLogPath
    CSV file that receives an append-only audit row.

.EXAMPLE
    .\New-ClinicalDomainUser.ps1 -FirstName Taylor -LastName Brooks -Role 'Nursing Staff' -Department 'Clinic 4' -WhatIf

.EXAMPLE
    .\New-ClinicalDomainUser.ps1 -FirstName Taylor -LastName Brooks -Role 'Nursing Staff' -Department 'Clinic 4'
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$FirstName,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$LastName,

    [Parameter(Mandatory = $true)]
    [ValidateSet('Nursing Staff', 'Clinic Admin', 'Radiology Tech', 'IT Support')]
    [string]$Role,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Department,

    [string]$AuditLogPath = $(Join-Path -Path $PSScriptRoot -ChildPath 'audit-domain-users.csv'),

    [string]$DomainDnsName = 'med.local'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$RoleTemplates = @{
    'Nursing Staff' = @{
        Ou     = 'OU=Nursing,OU=Clinical,DC=med,DC=local'
        Groups = @('GG-EHR-Nursing', 'GG-Clinic-Print', 'GG-VPN-Clinical', 'GG-MFA-Required')
    }
    'Clinic Admin'  = @{
        Ou     = 'OU=Admin,OU=Clinical,DC=med,DC=local'
        Groups = @('GG-EHR-FrontDesk', 'GG-Clinic-Print', 'GG-Scheduling', 'GG-MFA-Required')
    }
    'Radiology Tech' = @{
        Ou     = 'OU=Radiology,OU=Clinical,DC=med,DC=local'
        Groups = @('GG-PACS-Tech', 'GG-EHR-Read', 'GG-Clinic-Print', 'GG-MFA-Required')
    }
    'IT Support'    = @{
        Ou     = 'OU=HelpDesk,OU=IT,DC=med,DC=local'
        Groups = @('GG-HelpDesk-Tier1', 'GG-EUD-Remote', 'GG-VPN-IT', 'GG-MFA-Required')
    }
}

function Get-SamAccountName {
    param([string]$GivenName, [string]$Surname)
    $cleanLast = ($Surname.ToLowerInvariant() -replace '[^a-z]', '')
    $sam = ($GivenName.Substring(0, 1).ToLowerInvariant() + $cleanLast)
    if ($sam.Length -gt 20) { $sam = $sam.Substring(0, 20) }
    return $sam
}

function Write-AuditRow {
    param(
        [string]$Action,
        [string]$Target,
        [string]$Result,
        [string]$Detail
    )

    $row = [pscustomobject]@{
        Timestamp = (Get-Date).ToString('o')
        Actor     = $env:USERNAME
        Action    = $Action
        Target    = $Target
        Role      = $Role
        Result    = $Result
        Detail    = $Detail
        WhatIf    = [bool]$WhatIfPreference
    }

    $directory = Split-Path -Parent $AuditLogPath
    if ($directory -and -not (Test-Path -LiteralPath $directory)) {
        New-Item -ItemType Directory -Path $directory | Out-Null
    }

    if (-not (Test-Path -LiteralPath $AuditLogPath)) {
        $row | Export-Csv -LiteralPath $AuditLogPath -NoTypeInformation
    }
    else {
        $row | Export-Csv -LiteralPath $AuditLogPath -NoTypeInformation -Append
    }
}

$template = $RoleTemplates[$Role]
$sam = Get-SamAccountName -GivenName $FirstName -Surname $LastName
$upn = '{0}@{1}' -f $sam, $DomainDnsName
$displayName = '{0}, {1}' -f $LastName.Trim(), $FirstName.Trim()
$adAvailable = [bool](Get-Module -ListAvailable -Name ActiveDirectory)

Write-Host "MedDesk IT domain onboarding"
Write-Host ("User     : {0} ({1})" -f $displayName, $sam)
Write-Host ("UPN      : {0}" -f $upn)
Write-Host ("Role     : {0}" -f $Role)
Write-Host ("OU       : {0}" -f $template.Ou)
Write-Host ("Groups   : {0}" -f ($template.Groups -join ', '))
Write-Host ("AD module: {0}" -f ($(if ($adAvailable) { 'available' } else { 'not found — simulation mode' })))

if (-not $adAvailable) {
    Write-Warning 'ActiveDirectory module not found. No directory changes will be made.'
    Write-AuditRow -Action 'PROVISION' -Target $sam -Result 'SIMULATED' -Detail 'ActiveDirectory module missing; dry documentation only.'
    return
}

Import-Module ActiveDirectory

if (Get-ADUser -Filter "SamAccountName -eq '$sam'" -ErrorAction SilentlyContinue) {
    Write-AuditRow -Action 'PROVISION' -Target $sam -Result 'FAILED' -Detail 'SAM account name already exists.'
    throw "SAM account name '$sam' already exists. Choose a unique name before retrying."
}

$tempPassword = Read-Host -Prompt 'Temporary password' -AsSecureString

if ($PSCmdlet.ShouldProcess($sam, "Create AD user in $($template.Ou)")) {
    New-ADUser `
        -Name $displayName `
        -GivenName $FirstName `
        -Surname $LastName `
        -SamAccountName $sam `
        -UserPrincipalName $upn `
        -DisplayName $displayName `
        -Path $template.Ou `
        -Department $Department `
        -Enabled $true `
        -ChangePasswordAtLogon $true `
        -AccountPassword $tempPassword

    foreach ($group in $template.Groups) {
        Add-ADGroupMember -Identity $group -Members $sam
    }

    Write-AuditRow -Action 'PROVISION' -Target $sam -Result 'SUCCESS' -Detail ("Created in {0}; groups: {1}" -f $template.Ou, ($template.Groups -join ';'))
    Write-Host "Provisioned $sam. Deliver the temporary password in person. Do not write it in a ticket."
}
else {
    Write-AuditRow -Action 'PROVISION' -Target $sam -Result 'WHATIF' -Detail 'Dry run only. No directory changes made.'
}
