# 🗄️ Archive System Setup Script
# Run this script to setup the archive database

Write-Host "🗄️  Archive System Setup" -ForegroundColor Cyan
Write-Host "========================" -ForegroundColor Cyan
Write-Host ""

# Check if .env file exists
if (-Not (Test-Path ".env")) {
    Write-Host "❌ Error: .env file not found!" -ForegroundColor Red
    Write-Host "Please create .env file first." -ForegroundColor Yellow
    exit 1
}

# Check if ARCHIVE_DATABASE_URL is set
$envContent = Get-Content ".env" -Raw
if ($envContent -notmatch "ARCHIVE_DATABASE_URL") {
    Write-Host "⚠️  ARCHIVE_DATABASE_URL not found in .env" -ForegroundColor Yellow
    Write-Host "Adding ARCHIVE_DATABASE_URL to .env..." -ForegroundColor Yellow
    
    $archiveUrl = "ARCHIVE_DATABASE_URL=`"postgresql://postgres:PostgreSQL123@localhost:5432/smart_school_system_archive?schema=public`""
    Add-Content -Path ".env" -Value "`n# 🗄️ Archive Database"
    Add-Content -Path ".env" -Value $archiveUrl
    
    Write-Host "✅ Added ARCHIVE_DATABASE_URL to .env" -ForegroundColor Green
} else {
    Write-Host "✅ ARCHIVE_DATABASE_URL found in .env" -ForegroundColor Green
}

Write-Host ""
Write-Host "📋 Next Steps:" -ForegroundColor Cyan
Write-Host "1. Create the archive database in PostgreSQL:" -ForegroundColor White
Write-Host "   CREATE DATABASE smart_school_system_archive;" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Generate Prisma client for archive:" -ForegroundColor White
Write-Host "   npx prisma generate --schema=prisma/archive.schema.prisma" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Run migrations:" -ForegroundColor White
Write-Host "   npx prisma migrate dev --schema=prisma/archive.schema.prisma --name init_archive" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Start your application:" -ForegroundColor White
Write-Host "   npm run start:dev" -ForegroundColor Gray
Write-Host ""
Write-Host "📖 For complete documentation, see:" -ForegroundColor Cyan
Write-Host "   docs/12-ARCHIVE_SYSTEM_GUIDE.md" -ForegroundColor White
Write-Host ""

# Offer to run commands automatically
$response = Read-Host "Do you want to run these commands now? (y/n)"
if ($response -eq "y" -or $response -eq "Y") {
    Write-Host ""
    Write-Host "⚠️  Please create the database manually first!" -ForegroundColor Yellow
    Write-Host "Run this in PostgreSQL:" -ForegroundColor Yellow
    Write-Host "CREATE DATABASE smart_school_system_archive;" -ForegroundColor Cyan
    Write-Host ""
    
    $dbCreated = Read-Host "Have you created the database? (y/n)"
    if ($dbCreated -eq "y" -or $dbCreated -eq "Y") {
        Write-Host ""
        Write-Host "🔄 Generating Prisma client..." -ForegroundColor Cyan
        npx prisma generate --schema=prisma/archive.schema.prisma
        
        Write-Host ""
        Write-Host "🔄 Running migrations..." -ForegroundColor Cyan
        npx prisma migrate dev --schema=prisma/archive.schema.prisma --name init_archive
        
        Write-Host ""
        Write-Host "✅ Setup complete!" -ForegroundColor Green
        Write-Host "You can now start your application with: npm run start:dev" -ForegroundColor White
    } else {
        Write-Host ""
        Write-Host "Please create the database first, then run this script again." -ForegroundColor Yellow
    }
} else {
    Write-Host ""
    Write-Host "Setup instructions displayed above. Run commands when ready." -ForegroundColor White
}

Write-Host ""
Write-Host "Done! 🎉" -ForegroundColor Green
