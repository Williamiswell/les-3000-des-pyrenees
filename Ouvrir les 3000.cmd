@echo off
chcp 65001 >nul
title Les 3000 des Pyrenees
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js est introuvable. Installe-le depuis https://nodejs.org puis recommence. & pause & exit /b 1)
if not exist node_modules (echo Premiere ouverture : installation... & call npm ci || (pause & exit /b 1))
node outil\serveur.mjs
if errorlevel 1 pause
