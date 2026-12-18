@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo   INWESTORPRO - PUSH NA GITHUB
echo ========================================
echo.

echo Krok 1: Zmiana adresu repozytorium na Twoje konto...
git remote set-url origin https://github.com/drinkbarkrajewski-creator/investor-pro-tracker.git

echo.
echo Krok 2: Sprawdzenie adresu...
git remote -v

echo.
set /p USERNAME="Podaj nazwe uzytkownika GitHub [drinkbarkrajewski-creator]: "
if "%USERNAME%"=="" set "USERNAME=drinkbarkrajewski-creator"

echo.
echo UWAGA: Podczas wpisywania tokena znaki NIE beda widoczne (normalne).
set /p TOKEN="Podaj token PAT GitHub (zaczyna sie od github_pat_): "

echo.
echo Krok 3: Wypychanie kodu na GitHub... (moze chwila potrwac)
git -c credential.helper= -c http.extraheader="AUTHORIZATION: basic %USERNAME%:%TOKEN%" push -u origin main

if %ERRORLEVEL%==0 (
    echo.
    echo ========================================
    echo   SUKCES! Kod jest na GitHubie.
    echo ========================================
    echo Sprawdź: https://github.com/drinkbarkrajewski-creator/investor-pro-tracker
) else (
    echo.
    echo ========================================
    echo   BŁĄD! Push nie powiodł się.
    echo ========================================
    echo Sprawdź czy token jest właściwy i ma uprawnienia do zapisu (repo).
)

echo.
pause
