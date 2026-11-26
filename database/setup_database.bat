@echo off
echo Setting up MediBranch Database...
echo.

echo Step 1: Creating user...
sqlplus system/manager@localhost:1521/xe @01_create_user.sql
if %errorlevel% neq 0 (
    echo Error creating user
    pause
    exit /b 1
)

echo.
echo Step 2: Creating tables...
sqlplus medibranch/Medibranch@123@localhost:1521/xe @02_create_tables.sql
if %errorlevel% neq 0 (
    echo Error creating tables
    pause
    exit /b 1
)

echo.
echo Step 3: Creating constraints...
sqlplus medibranch/Medibranch@123@localhost:1521/xe @03_create_constraints.sql
if %errorlevel% neq 0 (
    echo Error creating constraints
    pause
    exit /b 1
)

echo.
echo Step 4: Creating indexes...
sqlplus medibranch/Medibranch@123@localhost:1521/xe @04_create_indexes.sql
if %errorlevel% neq 0 (
    echo Error creating indexes
    pause
    exit /b 1
)

echo.
echo Step 5: Creating sequences...
sqlplus medibranch/Medibranch@123@localhost:1521/xe @05_create_sequences.sql
if %errorlevel% neq 0 (
    echo Error creating sequences
    pause
    exit /b 1
)

echo.
echo Step 6: Creating triggers...
sqlplus medibranch/Medibranch@123@localhost:1521/xe @06_create_triggers.sql
if %errorlevel% neq 0 (
    echo Error creating triggers
    pause
    exit /b 1
)

echo.
echo Step 7: Seeding data...
sqlplus medibranch/Medibranch@123@localhost:1521/xe @07_seed_data.sql
if %errorlevel% neq 0 (
    echo Error seeding data
    pause
    exit /b 1
)

echo.
echo Database setup completed successfully!
pause
