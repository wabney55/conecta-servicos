@echo off
setlocal EnableExtensions
cd /d "%~dp0"

if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" set "PATH=%ProgramFiles%\Docker\Docker\resources\bin;%PATH%"
where docker >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop nao foi encontrado. Abra o Docker Desktop e tente novamente.
  pause
  exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
  echo O mecanismo do Docker ainda nao esta pronto. Aguarde o Docker Desktop iniciar e tente novamente.
  pause
  exit /b 1
)

if not exist .env (
  echo Arquivo .env nao encontrado. Execute primeiro 1_INICIAR_LOCAL.bat.
  pause
  exit /b 1
)

powershell -NoProfile -Command "try { $r=Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 4; if ($r.StatusCode -lt 500) { exit 0 } } catch {}; exit 1"
if errorlevel 1 (
  echo O aplicativo local nao esta rodando.
  echo Execute primeiro 1_INICIAR_LOCAL.bat e aguarde a preparacao terminar.
  pause
  exit /b 1
)

set "COMPOSE_FILES=-f docker-compose.yml -f docker-compose.quick-tunnel.yml"
echo Criando o endereco temporario do Cloudflare...
docker compose %COMPOSE_FILES% up -d cloudflared
if errorlevel 1 goto tunnel_error

set "TUNNEL_URL_FILE=%TEMP%\conecta-cloud-url-%RANDOM%.txt"
powershell -NoProfile -Command "$deadline=(Get-Date).AddMinutes(3); do { $logs=docker compose %COMPOSE_FILES% logs --no-color --tail=100 cloudflared 2>$null; $urls=[regex]::Matches(($logs -join [Environment]::NewLine),'https://[a-z0-9-]+\.trycloudflare\.com'); if($urls.Count -gt 0){$urls[$urls.Count-1].Value; exit 0}; Start-Sleep -Seconds 3 } while ((Get-Date) -lt $deadline); exit 1" > "%TUNNEL_URL_FILE%"
if errorlevel 1 goto tunnel_error

set /p PUBLIC_URL=<"%TUNNEL_URL_FILE%"
del /q "%TUNNEL_URL_FILE%" >nul 2>&1
if not defined PUBLIC_URL goto tunnel_error

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $url='%PUBLIC_URL%'; if($url -notmatch '^https://[a-z0-9-]+\.trycloudflare\.com$'){throw 'O Cloudflare nao retornou um endereco temporario valido.'}; $path=Join-Path (Get-Location) '.env'; $content=Get-Content -LiteralPath $path -Raw; if([regex]::IsMatch($content,'(?m)^APP_BASE_URL=.*$')){$content=[regex]::Replace($content,'(?m)^APP_BASE_URL=.*$','APP_BASE_URL='+$url)}else{$content=$content.TrimEnd()+[Environment]::NewLine+'APP_BASE_URL='+$url+[Environment]::NewLine}; [IO.File]::WriteAllText($path,$content,[Text.UTF8Encoding]::new($false))"
if errorlevel 1 goto tunnel_error

docker compose %COMPOSE_FILES% up -d app
if errorlevel 1 goto tunnel_error

powershell -NoProfile -Command "$deadline=(Get-Date).AddMinutes(3); do { try { $r=Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 4; if ($r.StatusCode -lt 500) { exit 0 } } catch {}; Start-Sleep -Seconds 3 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
  echo O aplicativo nao voltou a ficar pronto depois de atualizar o endereco publico.
  docker compose %COMPOSE_FILES% logs --tail=50 app
  pause
  exit /b 1
)

echo.
echo Link temporario externo: %PUBLIC_URL%
echo O link muda quando o tunel e reiniciado. Qualquer pessoa com o link pode abrir o marketplace; o painel exige login.
echo Mantenha o computador, o Docker Desktop e a internet ligados.
start "" "%PUBLIC_URL%"
pause
exit /b 0

:tunnel_error
if defined TUNNEL_URL_FILE if exist "%TUNNEL_URL_FILE%" del /q "%TUNNEL_URL_FILE%" >nul 2>&1
echo Nao foi possivel abrir o tunel temporario. Logs do Cloudflare:
docker compose -f docker-compose.yml -f docker-compose.quick-tunnel.yml logs --tail=50 cloudflared
pause
exit /b 1

