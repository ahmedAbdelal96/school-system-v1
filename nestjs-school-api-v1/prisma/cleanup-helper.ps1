# =====================================================
# Data Cleanup Helper Script
# =====================================================
# This script helps you clean up NULL values before migration
# Run this from: nestjs-school-api-v1 folder

Write-Host "╔══════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║   Schema Improvements - Data Cleanup Tool       ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Load environment variables from .env
if (Test-Path ".env") {
    Get-Content ".env" | ForEach-Object {
        if ($_ -match '^([^#][^=]+)=(.*)$') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim()
            [Environment]::SetEnvironmentVariable($name, $value, "Process")
        }
    }
    Write-Host "✓ Environment variables loaded from .env" -ForegroundColor Green
} else {
    Write-Host "⚠ Warning: .env file not found" -ForegroundColor Yellow
}

# Get database connection info
$dbUrl = $env:DATABASE_URL
if (-not $dbUrl) {
    Write-Host "✗ DATABASE_URL not found in .env" -ForegroundColor Red
    exit 1
}

# Parse DATABASE_URL (format: postgresql://user:password@host:port/database)
if ($dbUrl -match 'postgresql://([^:]+):([^@]+)@([^:]+):(\d+)/([^?]+)') {
    $dbUser = $matches[1]
    $dbPassword = $matches[2]
    $dbHost = $matches[3]
    $dbPort = $matches[4]
    $dbName = $matches[5]
} else {
    Write-Host "✗ Could not parse DATABASE_URL" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Database Configuration:" -ForegroundColor Cyan
Write-Host "  Host: $dbHost" -ForegroundColor Gray
Write-Host "  Port: $dbPort" -ForegroundColor Gray
Write-Host "  Database: $dbName" -ForegroundColor Gray
Write-Host "  User: $dbUser" -ForegroundColor Gray
Write-Host ""

# Step 1: Check current issues
Write-Host "Step 1: Checking for data issues..." -ForegroundColor Yellow
Write-Host "═══════════════════════════════════════════════════" -ForegroundColor Gray

$checkQuery = @"
SELECT 
    (SELECT COUNT(*) FROM "gradeLevels" WHERE code IS NULL) as null_codes,
    (SELECT COUNT(*) FROM students WHERE "gradeLevelId" IS NULL) as null_grade_levels,
    (SELECT COUNT(*) FROM students WHERE "schoolId" IS NULL) as null_student_schools,
    (SELECT COUNT(*) FROM students WHERE "userId" IS NULL) as null_student_users,
    (SELECT COUNT(*) FROM schools WHERE type IS NULL) as null_school_types;
"@

$env:PGPASSWORD = $dbPassword
$result = & psql -h $dbHost -p $dbPort -U $dbUser -d $dbName -t -A -F"," -c $checkQuery 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Host "✗ Failed to connect to database" -ForegroundColor Red
    Write-Host "Error: $result" -ForegroundColor Red
    Write-Host ""
    Write-Host "Make sure:" -ForegroundColor Yellow
    Write-Host "  1. PostgreSQL is running" -ForegroundColor Gray
    Write-Host "  2. Database credentials are correct in .env" -ForegroundColor Gray
    Write-Host "  3. psql is installed and in PATH" -ForegroundColor Gray
    exit 1
}

$counts = $result -split ','
$nullCodes = [int]$counts[0]
$nullGradeLevels = [int]$counts[1]
$nullSchools = [int]$counts[2]
$nullUsers = [int]$counts[3]
$nullTypes = [int]$counts[4]

Write-Host ""
Write-Host "Issues Found:" -ForegroundColor Yellow
Write-Host "  • NULL gradeLevels.code: $nullCodes" -ForegroundColor $(if($nullCodes -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL students.gradeLevelId: $nullGradeLevels" -ForegroundColor $(if($nullGradeLevels -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL students.schoolId: $nullSchools" -ForegroundColor $(if($nullSchools -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL students.userId: $nullUsers" -ForegroundColor $(if($nullUsers -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL schools.type: $nullTypes" -ForegroundColor $(if($nullTypes -gt 0){"Red"}else{"Green"})
Write-Host ""

$totalIssues = $nullCodes + $nullGradeLevels + $nullSchools + $nullUsers + $nullTypes

if ($totalIssues -eq 0) {
    Write-Host "✓ No data issues found! You can proceed with migration." -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Cyan
    Write-Host "  npx prisma migrate dev --name schema-improvements-v1" -ForegroundColor Gray
    exit 0
}

# Step 2: Offer to fix
Write-Host "═══════════════════════════════════════════════════" -ForegroundColor Gray
Write-Host ""
$response = Read-Host "Do you want to run the cleanup script? (y/n)"

if ($response -ne 'y') {
    Write-Host ""
    Write-Host "Cleanup cancelled. To fix manually:" -ForegroundColor Yellow
    Write-Host "  1. Review: prisma\data-cleanup.sql" -ForegroundColor Gray
    Write-Host "  2. Connect: psql -h $dbHost -p $dbPort -U $dbUser -d $dbName" -ForegroundColor Gray
    Write-Host "  3. Run the SQL commands manually" -ForegroundColor Gray
    exit 0
}

# Step 3: Backup database
Write-Host ""
Write-Host "Step 2: Creating database backup..." -ForegroundColor Yellow
Write-Host "═══════════════════════════════════════════════════" -ForegroundColor Gray

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupFile = "backup-before-cleanup-$timestamp.sql"

Write-Host "Backing up to: $backupFile" -ForegroundColor Gray
& pg_dump -h $dbHost -p $dbPort -U $dbUser -d $dbName -f $backupFile 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Database backup created successfully" -ForegroundColor Green
    Write-Host "  Location: $backupFile" -ForegroundColor Gray
} else {
    Write-Host "⚠ Warning: Could not create backup (pg_dump not found or failed)" -ForegroundColor Yellow
    $continue = Read-Host "Continue without backup? (y/n)"
    if ($continue -ne 'y') {
        exit 1
    }
}

# Step 4: Run cleanup script
Write-Host ""
Write-Host "Step 3: Running cleanup script..." -ForegroundColor Yellow
Write-Host "═══════════════════════════════════════════════════" -ForegroundColor Gray

$cleanupResult = & psql -h $dbHost -p $dbPort -U $dbUser -d $dbName -f "prisma\data-cleanup.sql" 2>&1

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Cleanup script executed successfully" -ForegroundColor Green
} else {
    Write-Host "✗ Cleanup script failed" -ForegroundColor Red
    Write-Host "Error: $cleanupResult" -ForegroundColor Red
    Write-Host ""
    Write-Host "To rollback:" -ForegroundColor Yellow
    Write-Host "  psql -h $dbHost -p $dbPort -U $dbUser -d $dbName < $backupFile" -ForegroundColor Gray
    exit 1
}

# Step 5: Verify cleanup
Write-Host ""
Write-Host "Step 4: Verifying cleanup..." -ForegroundColor Yellow
Write-Host "═══════════════════════════════════════════════════" -ForegroundColor Gray

$verifyResult = & psql -h $dbHost -p $dbPort -U $dbUser -d $dbName -t -A -F"," -c $checkQuery

$counts = $verifyResult -split ','
$nullCodes = [int]$counts[0]
$nullGradeLevels = [int]$counts[1]
$nullSchools = [int]$counts[2]
$nullUsers = [int]$counts[3]
$nullTypes = [int]$counts[4]

Write-Host ""
Write-Host "After Cleanup:" -ForegroundColor Yellow
Write-Host "  • NULL gradeLevels.code: $nullCodes" -ForegroundColor $(if($nullCodes -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL students.gradeLevelId: $nullGradeLevels" -ForegroundColor $(if($nullGradeLevels -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL students.schoolId: $nullSchools" -ForegroundColor $(if($nullSchools -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL students.userId: $nullUsers" -ForegroundColor $(if($nullUsers -gt 0){"Red"}else{"Green"})
Write-Host "  • NULL schools.type: $nullTypes" -ForegroundColor $(if($nullTypes -gt 0){"Red"}else{"Green"})
Write-Host ""

$totalIssues = $nullCodes + $nullGradeLevels + $nullSchools + $nullUsers + $nullTypes

if ($totalIssues -eq 0) {
    Write-Host "╔══════════════════════════════════════════════════╗" -ForegroundColor Green
    Write-Host "║   ✓ All data issues fixed successfully!         ║" -ForegroundColor Green
    Write-Host "╚══════════════════════════════════════════════════╝" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Cyan
    Write-Host "  1. Run migration:" -ForegroundColor Gray
    Write-Host "     npx prisma migrate dev --name schema-improvements-v1" -ForegroundColor White
    Write-Host ""
    Write-Host "  2. Generate Prisma Client:" -ForegroundColor Gray
    Write-Host "     npx prisma generate" -ForegroundColor White
    Write-Host ""
    Write-Host "  3. Test your application:" -ForegroundColor Gray
    Write-Host "     npm run test" -ForegroundColor White
    Write-Host ""
} else {
    Write-Host "⚠ Some issues remain. Please check manually." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Review the data-cleanup.sql file for manual fixes." -ForegroundColor Gray
}

# Cleanup
$env:PGPASSWORD = $null
