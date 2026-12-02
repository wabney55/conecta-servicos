@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "MODE=local"
if /I "%~1"=="cloud" set "MODE=cloud"
if /I "%~1"=="parar" goto stop_services
if not "%~1"=="" if /I not "%~1"=="cloud" (
  echo Uso: iniciar.bat [cloud^|parar]
  echo Sem argumento, inicia somente neste computador.
  pause
  exit /b 2
)

if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" set "PATH=%ProgramFiles%\Docker\Docker\resources\bin;%PATH%"
where docker >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop nao foi encontrado. Instale e abra o Docker Desktop antes de iniciar.
  pause
  exit /b 1
)

if not exist .env (
  copy .env.example .env >nul
  if errorlevel 1 (
    echo Nao foi possivel criar o arquivo local .env.
    pause
    exit /b 1
  )
)

call :prepare_local_settings
if errorlevel 1 exit /b 1

docker info >nul 2>&1
if errorlevel 1 (
  if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
    echo Iniciando o Docker Desktop...
    start "" /min "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
  ) else (
    echo Abra o Docker Desktop e aguarde o mecanismo ficar pronto.
  )
)

set /a WAIT_SECONDS=0
:wait_for_docker
docker info >nul 2>&1
if not errorlevel 1 goto docker_ready
if %WAIT_SECONDS% GEQ 180 goto docker_timeout
timeout /t 3 /nobreak >nul
set /a WAIT_SECONDS+=3
goto wait_for_docker

:docker_timeout
echo O Docker nao iniciou. A tela anterior indicava que o WSL precisa de atualizacao.
echo Abra o PowerShell como administrador e execute: wsl --update
echo Se o comando mostrar apenas a ajuda, use: wsl --install --no-distribution
echo Depois reinicie o Windows e abra este arquivo novamente.
pause
exit /b 1

:docker_ready
set "COMPOSE_FILES=-f docker-compose.yml"
if /I "%MODE%"=="cloud" set "COMPOSE_FILES=-f docker-compose.yml -f docker-compose.quick-tunnel.yml"
if /I "%MODE%"=="local" docker compose -f docker-compose.yml -f docker-compose.quick-tunnel.yml stop cloudflared >nul 2>&1

echo Preparando o aplicativo e o banco de dados. Na primeira vez, o Docker baixa e compila os componentes.
docker compose %COMPOSE_FILES% build app
if errorlevel 1 goto compose_error
docker compose %COMPOSE_FILES% up -d db app
if errorlevel 1 goto compose_error

echo Aguardando o aplicativo concluir a preparacao do banco...
call :wait_for_app
if errorlevel 1 goto app_timeout

echo Preparando a conta de administrador...
docker compose %COMPOSE_FILES% exec -T app node scripts/bootstrap-superadmin.mjs
if errorlevel 1 (
  echo Nao foi possivel preparar a conta. Confira a senha inicial no arquivo .env e veja os logs do aplicativo.
  pause
  exit /b 1
)

set "OPEN_URL=http://localhost:3000"
if /I "%MODE%"=="cloud" (
  echo Criando endereco temporario publico do Cloudflare. Ele muda quando o tunel e reiniciado.
  docker compose %COMPOSE_FILES% up -d cloudflared
  if errorlevel 1 goto compose_error
  call :find_quick_tunnel
  if errorlevel 1 goto tunnel_error
  call :save_public_url
  if errorlevel 1 goto compose_error
  docker compose %COMPOSE_FILES% up -d app
  if errorlevel 1 goto compose_error
  call :wait_for_app
  if errorlevel 1 goto app_timeout
  set "OPEN_URL=%PUBLIC_URL%"
  echo Endereco externo temporario: %PUBLIC_URL%
  echo Qualquer pessoa com esse endereco podera abrir o marketplace; o painel exige login.
  echo Para parar o aplicativo e o tunel, execute: iniciar.bat parar
)

start "" "%OPEN_URL%"
echo Sistema iniciado. Entre com o usuario administrador wabney_santos e troque a senha inicial no primeiro acesso.
pause
exit /b 0

:stop_services
if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" set "PATH=%ProgramFiles%\Docker\Docker\resources\bin;%PATH%"
docker compose -f docker-compose.yml -f docker-compose.quick-tunnel.yml down
if errorlevel 1 (
  echo Nao foi possivel parar os servicos. Confira se o Docker Desktop esta aberto.
  pause
  exit /b 1
)
echo Aplicativo e tunel parados. Os dados do banco e dos documentos foram preservados.
pause
exit /b 0

:wait_for_app
powershell -NoProfile -Command "$deadline=(Get-Date).AddMinutes(10); do { try { $r=Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 4; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { exit 0 } } catch {}; Start-Sleep -Seconds 4 } while ((Get-Date) -lt $deadline); exit 1"
exit /b %errorlevel%

:find_quick_tunnel
set "TUNNEL_URL_FILE=%TEMP%\conecta-servicos-tunnel-%RANDOM%.txt"
powershell -NoProfile -Command "$deadline=(Get-Date).AddMinutes(3); do { $logs=docker compose %COMPOSE_FILES% logs --no-color --tail=100 cloudflared 2>$null; $urls=[regex]::Matches(($logs -join [Environment]::NewLine),'https://[a-z0-9-]+\.trycloudflare\.com'); if($urls.Count -gt 0){$urls[$urls.Count-1].Value; exit 0}; Start-Sleep -Seconds 3 } while ((Get-Date) -lt $deadline); exit 1" > "%TUNNEL_URL_FILE%"
if errorlevel 1 (
  del /q "%TUNNEL_URL_FILE%" >nul 2>&1
  exit /b 1
)
set /p PUBLIC_URL=<"%TUNNEL_URL_FILE%"
del /q "%TUNNEL_URL_FILE%" >nul 2>&1
if not defined PUBLIC_URL exit /b 1
exit /b 0

:save_public_url
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $url='%PUBLIC_URL%'; if($url -notmatch '^https://[a-z0-9-]+\.trycloudflare\.com$'){throw 'O Cloudflare nao retornou um endereco temporario valido.'}; $path=Join-Path (Get-Location) '.env'; $content=Get-Content -LiteralPath $path -Raw; if([regex]::IsMatch($content,'(?m)^APP_BASE_URL=.*$')){$content=[regex]::Replace($content,'(?m)^APP_BASE_URL=.*$','APP_BASE_URL='+$url)}else{$content=$content.TrimEnd()+[Environment]::NewLine+'APP_BASE_URL='+$url+[Environment]::NewLine}; [IO.File]::WriteAllText($path,$content,[Text.UTF8Encoding]::new($false))"
exit /b %errorlevel%

:app_timeout
echo O aplicativo nao ficou pronto. Veja o motivo com: docker compose %COMPOSE_FILES% logs app
pause
exit /b 1

:tunnel_error
echo O endereco temporario do Cloudflare nao apareceu. Confira os logs abaixo e tente iniciar o modo cloud novamente.
docker compose %COMPOSE_FILES% logs --tail=50 cloudflared
pause
exit /b 1

:compose_error
echo Nao foi possivel iniciar os servicos. Confira o Docker Desktop e as configuracoes do arquivo .env.
pause
exit /b 1

:prepare_local_settings
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $path=Join-Path (Get-Location) '.env'; $content=Get-Content -LiteralPath $path -Raw; $dbMatch=[regex]::Match($content,'(?m)^POSTGRES_PASSWORD=(.*)$'); if(!$dbMatch.Success -or !$dbMatch.Groups[1].Value){ $db=[guid]::NewGuid().ToString('N'); if($dbMatch.Success){$content=[regex]::Replace($content,'(?m)^POSTGRES_PASSWORD=.*$','POSTGRES_PASSWORD='+$db)}else{$content=$content.TrimEnd()+[Environment]::NewLine+'POSTGRES_PASSWORD='+$db+[Environment]::NewLine}; $content=[regex]::Replace($content,'(?m)^DATABASE_URL=postgresql://conecta:[^@\r\n]+@localhost:5432/conecta\?schema=public$','DATABASE_URL=postgresql://conecta:'+$db+'@localhost:5432/conecta?schema=public') }; $adminMatch=[regex]::Match($content,'(?m)^INITIAL_ADMIN_PASSWORD=(.*)$'); if(!$adminMatch.Success -or !$adminMatch.Groups[1].Value){ $secure=Read-Host 'Crie a senha inicial do administrador (8 a 72 caracteres)' -AsSecureString; $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure); try{$admin=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}; if($admin.Length -lt 8 -or [Text.Encoding]::UTF8.GetByteCount($admin) -gt 72){throw 'A senha precisa ter entre 8 e 72 bytes.'}; $safeAdmin=$admin.Replace('$','$$'); if($adminMatch.Success){$content=[regex]::Replace($content,'(?m)^INITIAL_ADMIN_PASSWORD=.*$','INITIAL_ADMIN_PASSWORD='+$safeAdmin)}else{$content=$content.TrimEnd()+[Environment]::NewLine+'INITIAL_ADMIN_PASSWORD='+$safeAdmin+[Environment]::NewLine} }; if([regex]::IsMatch($content,'(?m)^APP_BASE_URL=.*$')){$content=[regex]::Replace($content,'(?m)^APP_BASE_URL=.*$','APP_BASE_URL=http://localhost:3000')}else{$content=$content.TrimEnd()+[Environment]::NewLine+'APP_BASE_URL=http://localhost:3000'+[Environment]::NewLine}; [IO.File]::WriteAllText($path,$content,[Text.UTF8Encoding]::new($false))"
if errorlevel 1 (
  echo Nao foi possivel configurar as senhas locais. Execute o instalador novamente e informe uma senha valida.
  pause
  exit /b 1
)
exit /b 0
