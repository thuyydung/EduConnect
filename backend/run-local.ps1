$ErrorActionPreference = 'Stop'

$localProperties = Join-Path $PSScriptRoot 'src/main/resources/application-local.properties'
if (-not (Test-Path -LiteralPath $localProperties)) {
    throw "Missing $localProperties. Copy application-local.properties.example and set the database password first."
}

if ([string]::IsNullOrWhiteSpace($env:JWT_SECRET)) {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $secretBytes = New-Object byte[] 48
    $rng.GetBytes($secretBytes)
    $env:JWT_SECRET = [Convert]::ToBase64String($secretBytes)
    $rng.Dispose()
    Write-Warning 'Created a temporary JWT_SECRET for this run. Set a stable secret in your environment if tokens must survive restarts.'
} elseif ([System.Text.Encoding]::UTF8.GetByteCount($env:JWT_SECRET) -lt 32) {
    throw 'JWT_SECRET must contain at least 32 UTF-8 bytes.'
}

$env:SPRING_PROFILES_ACTIVE = 'local'
if ([string]::IsNullOrWhiteSpace($env:SPRING_JPA_HIBERNATE_DDL_AUTO)) {
    $env:SPRING_JPA_HIBERNATE_DDL_AUTO = 'none'
}

Push-Location $PSScriptRoot
try {
    & mvn spring-boot:run
    $exitCode = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $exitCode
