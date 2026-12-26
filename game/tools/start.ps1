# 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
# 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
# 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
# Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
# 게임을 연다: 이 컴퓨터 안에서만 보이는 작은 서버(server.cs)를 켜고 Edge 창을 하나 띄운다. 창을 닫으면 서버도 곧 꺼진다. 윈도우에 들어 있는 기능만 쓰므로 따로 설치할 것이 없다
# 시험할 때는 환경 변수로 자리를 옮긴다: SAMGUKJI_PORT(포트), SAMGUKJI_WINDOW(창 폴더), SAMGUKJI_SAVES(저장 폴더), SAMGUKJI_WAIT(창이 닫힌 뒤 기다리는 초), SAMGUKJI_ARGS(창에 더할 Edge의 옵션)
# -ServerOnly: 창을 띄우지 않고 주소만 알려 준다. 다른 브라우저로 열 때 쓴다
param([switch]$ServerOnly)
# 회사나 학교처럼 스크립트를 막아 둔 컴퓨터에서는 서버를 켤 수 없으므로 웹에 올린 게임을 연다
$web = 'https://cnoru.github.io/three-kingdoms-yeoljin/'
if ($ExecutionContext.SessionState.LanguageMode -ne 'FullLanguage') { Start-Process $web; exit 1 }
$ErrorActionPreference = 'Stop'
$game = Split-Path $PSScriptRoot
function Pick($value, $other) { if ($value) { $value } else { $other } }
# 이 창은 작업 표시줄에 작게 숨어 있으므로, 게임을 열지 못하면 눈에 보이는 창으로 알린다
function Stop-Game($text) { Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show($text, '삼국열진'); exit 1 }

try {
  $Host.UI.RawUI.WindowTitle = '삼국열진 (게임하는 동안 닫지 마세요)'
  $first = [int](Pick $env:SAMGUKJI_PORT 5210); $wait = [int](Pick $env:SAMGUKJI_WAIT 30); $saves = Pick $env:SAMGUKJI_SAVES "$game\saves"; $window = Pick $env:SAMGUKJI_WINDOW "$game\.window"
  Add-Type -TypeDefinition ([IO.File]::ReadAllText("$PSScriptRoot\server.cs"))

  # 늘 쓰던 자리를 다른 프로그램이나 윈도우가 차지하고 있으면 다음 자리로 간다. 이 폴더의 게임이 이미 켜져 있으면 창만 하나 더 연다
  $server = $null; $url = ''
  foreach ($port in $first, ($first + 1), ($first + 2), ($first + 1000), ($first + 20000), 0) {
    $server = [YeoljinServer]::Open($game, $saves, $port)
    if ($server) { $url = "http://localhost:$($server.Port)/"; break }
    if ([YeoljinServer]::Mine($game, $port)) { $url = "http://localhost:$port/"; [YeoljinServer]::Hold($port); break }
  }
  if (-not $url) { Stop-Game '게임을 열 자리를 찾지 못함. 컴퓨터를 다시 켠 뒤 한 번 더 시도할 것.' }
  if ($ServerOnly) { Write-Output $url; while ($true) { Start-Sleep 1 } }

  $exe = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe" | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $exe) { Stop-Game 'Edge나 Chrome을 찾지 못해서 게임을 열 수 없음.' }
  [void][IO.Directory]::CreateDirectory($window)   # 게임 전용 창의 크기와 위치를 기억하는 곳
  # 그래픽카드용 셰이더를 넉넉히 남겨 두게 한다(gpu-...-cache-size). 그러지 않으면 게임을 켤 때마다 다시 만드느라 첫 전투가 네 배쯤 늦게 열린다
  $options = "--app=$url", "--user-data-dir=`"$window`"", '--start-maximized', '--no-first-run', '--no-default-browser-check', '--hide-crash-restore-bubble', '--disable-extensions', '--disable-sync', '--gpu-program-cache-size-kb=524288', '--gpu-disk-cache-size-kb=1048576', '--autoplay-policy=no-user-gesture-required', '--disable-features=Translate,msEdgeMouseGestureSupported,msEdgeMouseGestureDefaultEnabled,msEdgeSuperDragDropSupported', $env:SAMGUKJI_ARGS
  # UseShellExecute를 끄면 Edge가 서버의 자리(포트)까지 물려받아서, 서버가 꺼진 뒤에도 그 자리가 비지 않는다
  $info = New-Object Diagnostics.ProcessStartInfo $exe, ($options -join ' '); $info.UseShellExecute = $true; $info.WindowStyle = 'Maximized'; $info.WorkingDirectory = $window; $edge = [Diagnostics.Process]::Start($info)

  # 게임 창이 모두 닫히고 30초가 지나면 스스로 꺼진다(새로고침이나 절전 뒤에는 다시 이어진다). 창이 한 번도 이어지지 않았으면 Edge가 끝나고 20초 뒤에 꺼진다
  $gone = 0
  while ($true) {
    Start-Sleep -Milliseconds 500
    if ($server -and $server.Seen) { if ($server.Live -eq 0 -and $server.Quiet -ge $wait) { break } }
    elseif (-not $edge -or $edge.HasExited) { $gone += .5; if ($gone -ge 20) { break } }
  }
} catch { Stop-Game "게임을 열지 못함. 컴퓨터를 다시 켠 뒤 한 번 더 시도할 것.`n계속 안 되면 웹에서 하기: $web`n`n$($_.Exception.Message)" }
