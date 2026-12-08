# SmartHelmet 실시간 회로 연결 진단기 (미연결 · 오결선 자동 탐지)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

# Colors & Fonts
$cBg       = [System.Drawing.Color]::FromArgb(15, 23, 42)    # #0F172A
$cCard     = [System.Drawing.Color]::FromArgb(30, 41, 59)    # #1E293B
$cInner    = [System.Drawing.Color]::FromArgb(51, 65, 85)    # #334155
$cText     = [System.Drawing.Color]::FromArgb(248, 250, 252) # #F8FAFC
$cMuted    = [System.Drawing.Color]::FromArgb(148, 163, 184) # #94A3B8
$cGreen    = [System.Drawing.Color]::FromArgb(5, 150, 105)   # #059669
$cGreenHi  = [System.Drawing.Color]::FromArgb(110, 231, 183)
$cRed      = [System.Drawing.Color]::FromArgb(185, 28, 28)   # #B91C1C
$cRedHi    = [System.Drawing.Color]::FromArgb(252, 165, 165)
$cAmber    = [System.Drawing.Color]::FromArgb(180, 83, 9)    # #B45309
$cAmberHi  = [System.Drawing.Color]::FromArgb(253, 224, 71)
$cBlue     = [System.Drawing.Color]::FromArgb(29, 78, 216)   # #1D4ED8
$cBlueHi   = [System.Drawing.Color]::FromArgb(147, 197, 253)

$fHeader = New-Object System.Drawing.Font('Malgun Gothic', 10, [System.Drawing.FontStyle]::Bold)
$fBanner = New-Object System.Drawing.Font('Malgun Gothic', 11.5, [System.Drawing.FontStyle]::Bold)
$fBadge  = New-Object System.Drawing.Font('Malgun Gothic', 9.5, [System.Drawing.FontStyle]::Bold)
$fVal    = New-Object System.Drawing.Font('Malgun Gothic', 11.5, [System.Drawing.FontStyle]::Bold)
$fSmall  = New-Object System.Drawing.Font('Malgun Gothic', 8.8, [System.Drawing.FontStyle]::Regular)
$fBtn    = New-Object System.Drawing.Font('Malgun Gothic', 8.8, [System.Drawing.FontStyle]::Bold)
$fMono   = New-Object System.Drawing.Font('Consolas', 8.8, [System.Drawing.FontStyle]::Regular)
$fChartSm = New-Object System.Drawing.Font('Malgun Gothic', 8.0, [System.Drawing.FontStyle]::Regular)
$fChartBd = New-Object System.Drawing.Font('Malgun Gothic', 8.2, [System.Drawing.FontStyle]::Bold)

# Main Form
$form = New-Object System.Windows.Forms.Form
$form.Text = 'SmartHelmet 실시간 회로 연결 진단기 & 센서 기록 그래프'
$form.ClientSize = New-Object System.Drawing.Size(1024, 796)
$form.MinimumSize = New-Object System.Drawing.Size(1040, 835)
$form.MaximumSize = New-Object System.Drawing.Size(1040, 835)
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$form.BackColor = $cBg
$form.ForeColor = $cText
$form.Font = $fSmall

# =========================================================================
# 1. TOP CONTROL BAR
# =========================================================================
$topBar = New-Object System.Windows.Forms.Panel
$topBar.Location = New-Object System.Drawing.Point(14, 10)
$topBar.Size = New-Object System.Drawing.Size(996, 42)
$topBar.BackColor = $cCard
$form.Controls.Add($topBar)

$lblPort = New-Object System.Windows.Forms.Label
$lblPort.Text = '포트:'
$lblPort.Location = New-Object System.Drawing.Point(8, 12)
$lblPort.Size = New-Object System.Drawing.Size(34, 20)
$lblPort.ForeColor = $cMuted
$topBar.Controls.Add($lblPort)

$cmbPort = New-Object System.Windows.Forms.ComboBox
$cmbPort.Location = New-Object System.Drawing.Point(44, 9)
$cmbPort.Size = New-Object System.Drawing.Size(72, 24)
$cmbPort.DropDownStyle = [System.Windows.Forms.ComboBoxStyle]::DropDownList
$topBar.Controls.Add($cmbPort)

$btnRefresh = New-Object System.Windows.Forms.Button
$btnRefresh.Text = '새로고침'
$btnRefresh.Location = New-Object System.Drawing.Point(120, 8)
$btnRefresh.Size = New-Object System.Drawing.Size(60, 26)
$btnRefresh.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnRefresh.BackColor = $cInner
$btnRefresh.ForeColor = $cText
$btnRefresh.Font = $fBtn
$topBar.Controls.Add($btnRefresh)

$btnConnect = New-Object System.Windows.Forms.Button
$btnConnect.Text = '연결 해제 (업로드)'
$btnConnect.Location = New-Object System.Drawing.Point(184, 8)
$btnConnect.Size = New-Object System.Drawing.Size(126, 26)
$btnConnect.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnConnect.BackColor = $cBlue
$btnConnect.ForeColor = $cText
$btnConnect.Font = $fBtn
$topBar.Controls.Add($btnConnect)

$btnReset = New-Object System.Windows.Forms.Button
$btnReset.Text = '기록 초기화'
$btnReset.Location = New-Object System.Drawing.Point(314, 8)
$btnReset.Size = New-Object System.Drawing.Size(94, 26)
$btnReset.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnReset.BackColor = $cInner
$btnReset.ForeColor = $cText
$btnReset.Font = $fBtn
$topBar.Controls.Add($btnReset)

$btnToggleView = New-Object System.Windows.Forms.Button
$btnToggleView.Text = '📈 그래프·기록 보기'
$btnToggleView.Location = New-Object System.Drawing.Point(412, 8)
$btnToggleView.Size = New-Object System.Drawing.Size(172, 26)
$btnToggleView.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnToggleView.BackColor = [System.Drawing.Color]::FromArgb(14, 116, 144) # #0E7490 Cyan-Teal
$btnToggleView.ForeColor = $cText
$btnToggleView.Font = $fBtn
$topBar.Controls.Add($btnToggleView)

$lblIspBadge = New-Object System.Windows.Forms.Label
$lblIspBadge.Text = 'ISP 케이블 확인 중...'
$lblIspBadge.Location = New-Object System.Drawing.Point(588, 8)
$lblIspBadge.Size = New-Object System.Drawing.Size(206, 26)
$lblIspBadge.BackColor = $cInner
$lblIspBadge.ForeColor = $cText
$lblIspBadge.Font = $fBtn
$lblIspBadge.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$topBar.Controls.Add($lblIspBadge)

$lblRxStatus = New-Object System.Windows.Forms.Label
$lblRxStatus.Text = '연결 대기 중...'
$lblRxStatus.Location = New-Object System.Drawing.Point(798, 11)
$lblRxStatus.Size = New-Object System.Drawing.Size(190, 20)
$lblRxStatus.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblRxStatus.ForeColor = $cMuted
$topBar.Controls.Add($lblRxStatus)

# =========================================================================
# 2. OVERALL DIAGNOSTIC SUMMARY BANNER
# =========================================================================
$bannerPanel = New-Object System.Windows.Forms.Panel
$bannerPanel.Location = New-Object System.Drawing.Point(14, 58)
$bannerPanel.Size = New-Object System.Drawing.Size(996, 44)
$bannerPanel.BackColor = $cAmber
$form.Controls.Add($bannerPanel)

$lblBanner = New-Object System.Windows.Forms.Label
$lblBanner.Text = '아두이노 실시간 진단 데이터 수신 대기 중... (COM4 9600bps)'
$lblBanner.Dock = [System.Windows.Forms.DockStyle]::Fill
$lblBanner.Font = $fBanner
$lblBanner.ForeColor = $cText
$lblBanner.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$bannerPanel.Controls.Add($lblBanner)

# =========================================================================
# VIEW CONTAINERS: DIAGNOSIS VIEW ($viewDiag) & TELEMETRY GRAPH VIEW ($viewGraph)
# =========================================================================
$viewDiag = New-Object System.Windows.Forms.Panel
$viewDiag.Location = New-Object System.Drawing.Point(0, 106)
$viewDiag.Size = New-Object System.Drawing.Size(1024, 690)
$viewDiag.BackColor = $cBg
$form.Controls.Add($viewDiag)

function New-Card([int]$x, [int]$y, [int]$w, [int]$h, [string]$title) {
    $p = New-Object System.Windows.Forms.Panel
    $p.Location = New-Object System.Drawing.Point($x, ($y - 106))
    $p.Size = New-Object System.Drawing.Size($w, $h)
    $p.BackColor = $cCard
    $viewDiag.Controls.Add($p)

    $lbl = New-Object System.Windows.Forms.Label
    $lbl.Text = $title
    $lbl.Location = New-Object System.Drawing.Point(12, 8)
    $lbl.Size = New-Object System.Drawing.Size(($w - 24), 20)
    $lbl.Font = $fHeader
    $lbl.ForeColor = $cBlueHi
    $p.Controls.Add($lbl)
    return $p
}

# =========================================================================
# 3. LEFT COLUMN: ARDUINO UNO SENSOR CARDS (x=14, w=510)
# =========================================================================

# L1: Dual DHT11 Heat Index (Uno Internal A0 + ATmega128 External PF1)
$cardDht = New-Card 14 110 510 86 '① 듀얼 체감온도 (heatIndexTable) — 내부(Uno A0) vs 외부(ATmega PF1)'

$pnlIntDht = New-Object System.Windows.Forms.Panel
$pnlIntDht.Location = New-Object System.Drawing.Point(10, 30)
$pnlIntDht.Size = New-Object System.Drawing.Size(242, 50)
$pnlIntDht.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$cardDht.Controls.Add($pnlIntDht)

$badgeDht = New-Object System.Windows.Forms.Label
$badgeDht.Text = '내부 A0: 대기'
$badgeDht.Location = New-Object System.Drawing.Point(4, 4)
$badgeDht.Size = New-Object System.Drawing.Size(112, 20)
$badgeDht.BackColor = $cInner
$badgeDht.Font = $fSmall
$badgeDht.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$pnlIntDht.Controls.Add($badgeDht)

$btnTestIntHeat = New-Object System.Windows.Forms.Button
$btnTestIntHeat.Text = '내부 트리거(H)'
$btnTestIntHeat.Location = New-Object System.Drawing.Point(120, 3)
$btnTestIntHeat.Size = New-Object System.Drawing.Size(118, 22)
$btnTestIntHeat.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestIntHeat.BackColor = [System.Drawing.Color]::FromArgb(194, 65, 12)
$btnTestIntHeat.ForeColor = $cText
$btnTestIntHeat.Font = $fSmall
$pnlIntDht.Controls.Add($btnTestIntHeat)

$lblDhtVal = New-Object System.Windows.Forms.Label
$lblDhtVal.Text = '내부: --.- °C / --.- %'
$lblDhtVal.Location = New-Object System.Drawing.Point(4, 27)
$lblDhtVal.Size = New-Object System.Drawing.Size(234, 20)
$lblDhtVal.Font = $fBtn
$pnlIntDht.Controls.Add($lblDhtVal)

$pnlExtDht = New-Object System.Windows.Forms.Panel
$pnlExtDht.Location = New-Object System.Drawing.Point(258, 30)
$pnlExtDht.Size = New-Object System.Drawing.Size(242, 50)
$pnlExtDht.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$cardDht.Controls.Add($pnlExtDht)

$badgeExtDht = New-Object System.Windows.Forms.Label
$badgeExtDht.Text = 'PE1→D4 대기'
$badgeExtDht.Location = New-Object System.Drawing.Point(4, 4)
$badgeExtDht.Size = New-Object System.Drawing.Size(112, 20)
$badgeExtDht.BackColor = $cInner
$badgeExtDht.Font = $fSmall
$badgeExtDht.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$pnlExtDht.Controls.Add($badgeExtDht)

$btnTestExtHeat = New-Object System.Windows.Forms.Button
$btnTestExtHeat.Text = '외부 트리거(E)'
$btnTestExtHeat.Location = New-Object System.Drawing.Point(120, 3)
$btnTestExtHeat.Size = New-Object System.Drawing.Size(118, 22)
$btnTestExtHeat.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestExtHeat.BackColor = [System.Drawing.Color]::FromArgb(147, 51, 234)
$btnTestExtHeat.ForeColor = $cText
$btnTestExtHeat.Font = $fSmall
$pnlExtDht.Controls.Add($btnTestExtHeat)

$lblExtDhtVal = New-Object System.Windows.Forms.Label
$lblExtDhtVal.Text = '외부: PE1→D4 연결대기'
$lblExtDhtVal.Location = New-Object System.Drawing.Point(4, 27)
$lblExtDhtVal.Size = New-Object System.Drawing.Size(234, 20)
$lblExtDhtVal.Font = $fBtn
$lblExtDhtVal.ForeColor = $cMuted
$pnlExtDht.Controls.Add($lblExtDhtVal)

# L2: Ultrasonic HC-SR04 #1 (D2/D3)
$cardSonic = New-Card 14 202 510 86 '② 상단 낙하물 초음파 — HC-SR04 #1 (D2 TRIG / D3 ECHO)'
$badgeSonic = New-Object System.Windows.Forms.Label
$badgeSonic.Text = '대기 중'
$badgeSonic.Location = New-Object System.Drawing.Point(348, 8)
$badgeSonic.Size = New-Object System.Drawing.Size(150, 22)
$badgeSonic.BackColor = $cInner
$badgeSonic.Font = $fBadge
$badgeSonic.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$cardSonic.Controls.Add($badgeSonic)

$lblSonicVal = New-Object System.Windows.Forms.Label
$lblSonicVal.Text = '--- cm (에코: 0 μs)'
$lblSonicVal.Location = New-Object System.Drawing.Point(12, 34)
$lblSonicVal.Size = New-Object System.Drawing.Size(320, 24)
$lblSonicVal.Font = $fVal
$cardSonic.Controls.Add($lblSonicVal)

$lblSonicHint = New-Object System.Windows.Forms.Label
$lblSonicHint.Text = '연결: VCC→5V | TRIG→D2 | ECHO→D3 | GND→GND'
$lblSonicHint.Location = New-Object System.Drawing.Point(12, 61)
$lblSonicHint.Size = New-Object System.Drawing.Size(486, 18)
$lblSonicHint.ForeColor = $cMuted
$cardSonic.Controls.Add($lblSonicHint)

# L3: 5-Way Tactile Switches (D6~D10)
$cardTact = New-Card 14 294 510 144 '③ 5방향 충격 택트 스위치 (D6~D10) — 하나씩 눌러보며 정상 확인'
$badgeTact = New-Object System.Windows.Forms.Label
$badgeTact.Text = '0 / 5 확인됨'
$badgeTact.Location = New-Object System.Drawing.Point(392, 8)
$badgeTact.Size = New-Object System.Drawing.Size(106, 22)
$badgeTact.BackColor = $cInner
$badgeTact.Font = $fBadge
$badgeTact.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$cardTact.Controls.Add($badgeTact)

$tactDefs = @(
    @{ Bit = 0; Pin = 'D6'; Name = '북(앞)' },
    @{ Bit = 1; Pin = 'D7'; Name = '남(뒤)' },
    @{ Bit = 2; Pin = 'D8'; Name = '동(우)' },
    @{ Bit = 3; Pin = 'D9'; Name = '서(좌)' },
    @{ Bit = 4; Pin = 'D10'; Name = '위(상)' }
)
$script:tactTiles = @{}
$script:tactState = @{}
foreach ($td in $tactDefs) {
    $b = $td.Bit
    $tile = New-Object System.Windows.Forms.Label
    $tile.Text = "$($td.Pin) $($td.Name)`r`n대기·눌러보기"
    $tile.Location = New-Object System.Drawing.Point((12 + $b * 98), 36)
    $tile.Size = New-Object System.Drawing.Size(92, 66)
    $tile.BackColor = $cInner
    $tile.ForeColor = $cText
    $tile.Font = $fBtn
    $tile.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
    $cardTact.Controls.Add($tile)
    $script:tactTiles[$b] = $tile
    $script:tactState[$b] = @{ LowSince = $null; Verified = $false; WasLow = $false; Stuck = $false }
}

$lblTactHint = New-Object System.Windows.Forms.Label
$lblTactHint.Text = '4핀 스위치는 대각선 2다리 사용! 2.5초 이상 계속 눌려 있으면 빨강(90° 오결선/고착)으로 자동 경고됩니다.'
$lblTactHint.Location = New-Object System.Drawing.Point(12, 110)
$lblTactHint.Size = New-Object System.Drawing.Size(486, 28)
$lblTactHint.ForeColor = $cMuted
$cardTact.Controls.Add($lblTactHint)

# L4: PC Interactive Output Tests (D11 LED & D13 Buzzer)
$cardOut = New-Card 14 444 510 148 '④ 출력 테스트 — 적색 LED(D11) · 부저(D13) PC에서 직접 울리기'

$btnTestLed = New-Object System.Windows.Forms.Button
$btnTestLed.Text = 'LED 1.5초 켜기 (D11)'
$btnTestLed.Location = New-Object System.Drawing.Point(12, 36)
$btnTestLed.Size = New-Object System.Drawing.Size(166, 30)
$btnTestLed.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestLed.BackColor = $cRed
$btnTestLed.ForeColor = $cText
$btnTestLed.Font = $fBtn
$cardOut.Controls.Add($btnTestLed)

$chkLedOk = New-Object System.Windows.Forms.CheckBox
$chkLedOk.Text = '빨간 LED 실제 점등 확인됨 (미점등 시 긴다리(+)/220Ω 확인)'
$chkLedOk.Location = New-Object System.Drawing.Point(186, 40)
$chkLedOk.Size = New-Object System.Drawing.Size(314, 24)
$chkLedOk.ForeColor = $cText
$cardOut.Controls.Add($chkLedOk)

$btnTestBuzDc = New-Object System.Windows.Forms.Button
$btnTestBuzDc.Text = '119 사이렌'
$btnTestBuzDc.Location = New-Object System.Drawing.Point(12, 72)
$btnTestBuzDc.Size = New-Object System.Drawing.Size(116, 30)
$btnTestBuzDc.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestBuzDc.BackColor = $cRed
$btnTestBuzDc.ForeColor = $cText
$btnTestBuzDc.Font = $fBtn
$cardOut.Controls.Add($btnTestBuzDc)

$btnTestBuzTone = New-Object System.Windows.Forms.Button
$btnTestBuzTone.Text = '낙하 경고음'
$btnTestBuzTone.Location = New-Object System.Drawing.Point(134, 72)
$btnTestBuzTone.Size = New-Object System.Drawing.Size(116, 30)
$btnTestBuzTone.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestBuzTone.BackColor = $cAmber
$btnTestBuzTone.ForeColor = $cText
$btnTestBuzTone.Font = $fBtn
$cardOut.Controls.Add($btnTestBuzTone)

$btnTestBuzHeat = New-Object System.Windows.Forms.Button
$btnTestBuzHeat.Text = '열사병 고음'
$btnTestBuzHeat.Location = New-Object System.Drawing.Point(256, 72)
$btnTestBuzHeat.Size = New-Object System.Drawing.Size(124, 30)
$btnTestBuzHeat.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestBuzHeat.BackColor = [System.Drawing.Color]::FromArgb(194, 65, 12)
$btnTestBuzHeat.ForeColor = $cText
$btnTestBuzHeat.Font = $fBtn
$cardOut.Controls.Add($btnTestBuzHeat)

$btnTestStop = New-Object System.Windows.Forms.Button
$btnTestStop.Text = '정지(S)'
$btnTestStop.Location = New-Object System.Drawing.Point(386, 72)
$btnTestStop.Size = New-Object System.Drawing.Size(112, 30)
$btnTestStop.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnTestStop.BackColor = $cInner
$btnTestStop.ForeColor = $cText
$btnTestStop.Font = $fBtn
$cardOut.Controls.Add($btnTestStop)

$chkBuzOk = New-Object System.Windows.Forms.CheckBox
$chkBuzOk.Text = '부저 3종 경보 확인됨'
$chkBuzOk.Location = New-Object System.Drawing.Point(12, 113)
$chkBuzOk.Size = New-Object System.Drawing.Size(156, 22)
$chkBuzOk.ForeColor = $cText
$cardOut.Controls.Add($chkBuzOk)

$lblOutHint = New-Object System.Windows.Forms.Label
$lblOutHint.Text = '사고=119(1950↔1350Hz) · 낙하=2900Hz · 열사병=3650↔4150Hz 고음!'
$lblOutHint.Location = New-Object System.Drawing.Point(170, 114)
$lblOutHint.Size = New-Object System.Drawing.Size(330, 22)
$lblOutHint.ForeColor = $cAmberHi
$cardOut.Controls.Add($lblOutHint)

# L5: Optional Analog Slots (MQ-2 A1 & KY-037 A2)
$cardAnalog = New-Card 14 598 510 82 '⑤ 선택 아날로그 센서 상태 (MQ-2 가스 A1 · KY-037 소음 A2)'
$lblAnalogVal = New-Object System.Windows.Forms.Label
$lblAnalogVal.Text = 'A1(MQ-2): -- (0.00V)    |    A2(KY-037): -- (0.00V)'
$lblAnalogVal.Location = New-Object System.Drawing.Point(12, 34)
$lblAnalogVal.Size = New-Object System.Drawing.Size(486, 22)
$lblAnalogVal.Font = $fVal
$cardAnalog.Controls.Add($lblAnalogVal)

$lblAnalogHint = New-Object System.Windows.Forms.Label
$lblAnalogHint.Text = '센서가 비어 있으면(플로팅) 작은 잡음 숫자가 뜰 수 있으며, 미사용 시 무시하셔도 됩니다.'
$lblAnalogHint.Location = New-Object System.Drawing.Point(12, 58)
$lblAnalogHint.Size = New-Object System.Drawing.Size(486, 18)
$lblAnalogHint.ForeColor = $cMuted
$cardAnalog.Controls.Add($lblAnalogHint)

# =========================================================================
# 4. RIGHT COLUMN: ATMEGA128 LINK + LCD TROUBLESHOOTER + RAW LOG (x=536, w=474)
# =========================================================================

# R1: Uno <-> ATmega128 Extension Link Card + 1-Click UART Demo Test
$cardLink = New-Card 536 110 474 184 '⑥ Arduino Uno ↔ ATmega128 연장선 · 실물 통신 테스트'
$badgeLink = New-Object System.Windows.Forms.Label
$badgeLink.Text = '송신 대기'
$badgeLink.Location = New-Object System.Drawing.Point(322, 8)
$badgeLink.Size = New-Object System.Drawing.Size(140, 22)
$badgeLink.BackColor = $cInner
$badgeLink.Font = $fBadge
$badgeLink.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$cardLink.Controls.Add($badgeLink)

$lblLinkDetail = New-Object System.Windows.Forms.Label
$lblLinkDetail.Text = "1. Uno D1(TX)→J15 PE0 | 2. Uno GND↔J33 GND (+5V끼리 금지) | 3. 통신시 ISP 분리!"
$lblLinkDetail.Location = New-Object System.Drawing.Point(12, 34)
$lblLinkDetail.Size = New-Object System.Drawing.Size(450, 20)
$lblLinkDetail.ForeColor = $cText
$cardLink.Controls.Add($lblLinkDetail)

$lblDemoRow = New-Object System.Windows.Forms.Label
$lblDemoRow.Text = '▶ PC에서 가상 패킷 쏴서 ATmega128 LCD·LED·FND 실물 작동 확인:'
$lblDemoRow.Location = New-Object System.Drawing.Point(12, 58)
$lblDemoRow.Size = New-Object System.Drawing.Size(450, 18)
$lblDemoRow.ForeColor = $cAmberHi
$cardLink.Controls.Add($lblDemoRow)

$demoSpecs = @(
    @{ Cmd = '1'; Text = '북(N)';  X = 12;  W = 53; Bg = $cRed },
    @{ Cmd = '2'; Text = '남(S)';  X = 68;  W = 53; Bg = $cRed },
    @{ Cmd = '3'; Text = '동(E)';  X = 124; W = 53; Bg = $cRed },
    @{ Cmd = '4'; Text = '서(W)';  X = 180; W = 53; Bg = $cRed },
    @{ Cmd = '5'; Text = '위(T)';  X = 236; W = 53; Bg = $cRed },
    @{ Cmd = '6'; Text = '낙하물'; X = 292; W = 55; Bg = $cAmber },
    @{ Cmd = '7'; Text = '정상';   X = 350; W = 50; Bg = $cGreen },
    @{ Cmd = '0'; Text = '실센서'; X = 403; W = 59; Bg = $cBlue }
)
foreach ($ds in $demoSpecs) {
    $db = New-Object System.Windows.Forms.Button
    $db.Text = $ds.Text
    $db.Location = New-Object System.Drawing.Point($ds.X, 80)
    $db.Size = New-Object System.Drawing.Size($ds.W, 28)
    $db.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
    $db.BackColor = $ds.Bg
    $db.ForeColor = $cText
    $db.Font = $fBtn
    $cChar = $ds.Cmd
    $db.Add_Click({ Send-SerialCmd $cChar }.GetNewClosure())
    $cardLink.Controls.Add($db)
}

$chkAtmegaOk = New-Object System.Windows.Forms.CheckBox
$chkAtmegaOk.Text = 'ATmega128 LCD·작업자 LED·7-Seg FND 화면 연동 정상 확인'
$chkAtmegaOk.Location = New-Object System.Drawing.Point(12, 118)
$chkAtmegaOk.Size = New-Object System.Drawing.Size(450, 22)
$chkAtmegaOk.ForeColor = $cGreenHi
$chkAtmegaOk.Font = $fBtn
$cardLink.Controls.Add($chkAtmegaOk)

$chkExtDhtOk = New-Object System.Windows.Forms.CheckBox
$chkExtDhtOk.Text = 'ATmega128 외부 DHT11(J14 PF1 2번째 핀 · VCC · GND) 연결 완료'
$chkExtDhtOk.Location = New-Object System.Drawing.Point(12, 146)
$chkExtDhtOk.Size = New-Object System.Drawing.Size(450, 22)
$chkExtDhtOk.ForeColor = $cBlueHi
$cardLink.Controls.Add($chkExtDhtOk)

# R2: ATmega128 LCD Status 1-Click Troubleshooter
$cardLcd = New-Card 536 300 474 226 '⑦ ATmega128 LCD에 지금 뭐가 뜨나요? (버튼 클릭 → 원인·해결책)'

$lcdHelpText = New-Object System.Windows.Forms.TextBox
$lcdHelpText.Location = New-Object System.Drawing.Point(12, 134)
$lcdHelpText.Size = New-Object System.Drawing.Size(450, 80)
$lcdHelpText.Multiline = $true
$lcdHelpText.ReadOnly = $true
$lcdHelpText.BackColor = [System.Drawing.Color]::FromArgb(2, 6, 23)
$lcdHelpText.ForeColor = $cAmberHi
$lcdHelpText.Font = $fSmall
$lcdHelpText.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$lcdHelpText.Text = "위 버튼 중 지금 ATmega128 LCD 화면에 표시되는 문구를 클릭하면 어느 선이 빠졌는지 바로 알려드립니다."
$cardLcd.Controls.Add($lcdHelpText)

$lcdCases = @(
    @{
        Btn = 'W03:ERR UART LNK'
        X = 12; Y = 36; W = 144
        Msg = "[원인] ATmega128 PE0 핀으로 아두이노 데이터가 안 들어옴!`r`n1) AVRISP mkII ISP 케이블이 보드에 꽂혀 있다면 꼭 뽑으세요 (PE0 공유 충돌).`r`n2) Uno D1(TX) → J21(MAX232)이 아니라 MCU 바로 아래 J15 PE0에 직결!`r`n3) Uno GND ↔ 보드 J33 GND 공통 접지 연결 후 보드 SW11(RESET) 누르기."
    },
    @{
        Btn = 'W03:NO DHT PF1'
        X = 164; Y = 36; W = 152
        Msg = "[원인] ATmega128 외부 DHT11(PF1) 응답 없음!`r`n1) 파란색 DHT11의 DATA 핀이 J14 헤더의 두 번째 핀(PF1)인지 확인하세요.`r`n2) 4핀 단품 센서라면 DATA↔5V 사이에 10kΩ 풀업 저항이 필수입니다.`r`n3) VCC→5V OUT, GND→J33 GND 전원 확인."
    },
    @{
        Btn = 'W03:NO DHT A0'
        X = 324; Y = 36; W = 138
        Msg = "[원인] 헬멧 Uno의 내부 DHT11(A0) 응답 없음!`r`n- 왼쪽 ① 카드가 빨강인지 확인하고, 내부 DHT11 DATA가 D2가 아닌 A0인지 점검하세요."
    },
    @{
        Btn = 'W03:119! DIR:...'
        X = 12; Y = 72; W = 144
        Msg = "[원인] 5방향 충격(또는 D6~D10 스위치 중 하나가 계속 LOW 고착)!`r`n- 왼쪽 ③ 카드에서 빨간색(고착/90° 오결선)으로 뜨는 핀을 확인하고 스위치를 대각선 2다리로 고쳐 꽂으세요."
    },
    @{
        Btn = 'LCD 글자 안 보임'
        X = 164; Y = 72; W = 144
        Msg = "[원인] LCD 대비(Contrast) 또는 헤더 점퍼 미연결!`r`n1) 보드 중앙 파란 사각 가변저항 VR5를 드라이버로 천천히 돌려 글자를 선명하게 맞추세요.`r`n2) J18→J28(PA0~7), J19→J27(PC0~2) 점퍼 확인."
    },
    @{
        Btn = 'W03:SAFE D:...cm'
        X = 316; Y = 72; W = 146
        Msg = "[정상 작동 완료!] 3번 작업자(W03 · Y2/D7) 연결, 초음파 거리, 양쪽 DHT11 및 UART가 모두 정상입니다.`r`n- 상단 초음파에 손을 대거나 택트 스위치를 눌러 W03:FALL! / DIR:N~TOP 연동을 시연해 보세요!"
    }
)

foreach ($lc in $lcdCases) {
    $b = New-Object System.Windows.Forms.Button
    $b.Text = $lc.Btn
    $b.Location = New-Object System.Drawing.Point($lc.X, $lc.Y)
    $b.Size = New-Object System.Drawing.Size($lc.W, 28)
    $b.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
    $b.BackColor = $cInner
    $b.ForeColor = $cText
    $b.Font = $fBtn
    $msgCopy = $lc.Msg
    $b.Add_Click({ $lcdHelpText.Text = $msgCopy }.GetNewClosure())
    $cardLcd.Controls.Add($b)
}

$lblLcdSub = New-Object System.Windows.Forms.Label
$lblLcdSub.Text = '▶ 아래 상자에서 정확한 핀/저항 해결 방법을 바로 확인하세요:'
$lblLcdSub.Location = New-Object System.Drawing.Point(12, 114)
$lblLcdSub.Size = New-Object System.Drawing.Size(450, 20)
$lblLcdSub.ForeColor = $cBlueHi
$cardLcd.Controls.Add($lblLcdSub)

# R3: Bottom Raw Log
$cardLog = New-Card 536 532 474 148 '⑧ 실시간 수신 로그 (@패킷 & #D 핀별 진단)'
$txtLog = New-Object System.Windows.Forms.TextBox
$txtLog.Location = New-Object System.Drawing.Point(12, 34)
$txtLog.Size = New-Object System.Drawing.Size(450, 102)
$txtLog.Multiline = $true
$txtLog.ReadOnly = $true
$txtLog.ScrollBars = [System.Windows.Forms.ScrollBars]::Vertical
$txtLog.BackColor = [System.Drawing.Color]::FromArgb(2, 6, 23)
$txtLog.ForeColor = [System.Drawing.Color]::FromArgb(134, 239, 172)
$txtLog.Font = $fMono
$txtLog.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$cardLog.Controls.Add($txtLog)

# =========================================================================
# 5. BOTTOM STRIP: LIVE ATMEGA128 3-DISPLAY MIRROR (LCD + 8x LED + 4-FND)
# =========================================================================
$cardMirror = New-Object System.Windows.Forms.Panel
$cardMirror.Location = New-Object System.Drawing.Point(14, 580)
$cardMirror.Size = New-Object System.Drawing.Size(996, 102)
$cardMirror.BackColor = [System.Drawing.Color]::FromArgb(15, 59, 120) # #0F3B78 Royal Blue PCB
$viewDiag.Controls.Add($cardMirror)

$script:activeWorker = 3
$script:mirrorLedMode = 'worker' # 'worker' (W3 Y2/D7 single connected) | 'channel' (8-ch)
$script:lastMirrorPacket = $null
$script:mirrorBlinkOn = $true

$lblMirrorHdr = New-Object System.Windows.Forms.Label
$lblMirrorHdr.Text = '⑨ ATmega128 실시간 미러 (기본 W03 · Y2/D7) — LCD(W03+거리/방향) · 초록 LED×8(W3 점등) · 빨간 FND(03.xx/거리/119)'
$lblMirrorHdr.Location = New-Object System.Drawing.Point(12, 6)
$lblMirrorHdr.Size = New-Object System.Drawing.Size(834, 18)
$lblMirrorHdr.Font = $fBtn
$lblMirrorHdr.ForeColor = [System.Drawing.Color]::FromArgb(186, 230, 253)
$cardMirror.Controls.Add($lblMirrorHdr)

$btnMirrorMode = New-Object System.Windows.Forms.Button
$btnMirrorMode.Text = 'LED: W3(작업자)'
$btnMirrorMode.Location = New-Object System.Drawing.Point(852, 4)
$btnMirrorMode.Size = New-Object System.Drawing.Size(132, 22)
$btnMirrorMode.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnMirrorMode.BackColor = $cGreen
$btnMirrorMode.ForeColor = $cText
$btnMirrorMode.Font = $fBtn
$cardMirror.Controls.Add($btnMirrorMode)

# Mirror Left: 16x2 Cobalt Blue LCD
$lcdBox = New-Object System.Windows.Forms.Panel
$lcdBox.Location = New-Object System.Drawing.Point(12, 28)
$lcdBox.Size = New-Object System.Drawing.Size(320, 64)
$lcdBox.BackColor = [System.Drawing.Color]::FromArgb(8, 52, 150)
$cardMirror.Controls.Add($lcdBox)

$fLcdBig = New-Object System.Drawing.Font('Consolas', 13, [System.Drawing.FontStyle]::Bold)
$lblMirrorLcd1 = New-Object System.Windows.Forms.Label
$lblMirrorLcd1.Text = 'W03:SAFE D:300cm'
$lblMirrorLcd1.Location = New-Object System.Drawing.Point(10, 7)
$lblMirrorLcd1.Size = New-Object System.Drawing.Size(300, 24)
$lblMirrorLcd1.Font = $fLcdBig
$lblMirrorLcd1.ForeColor = [System.Drawing.Color]::White
$lcdBox.Controls.Add($lblMirrorLcd1)

$lblMirrorLcd2 = New-Object System.Windows.Forms.Label
$lblMirrorLcd2.Text = 'WAIT @ PACKET...'
$lblMirrorLcd2.Location = New-Object System.Drawing.Point(10, 34)
$lblMirrorLcd2.Size = New-Object System.Drawing.Size(300, 24)
$lblMirrorLcd2.Font = $fLcdBig
$lblMirrorLcd2.ForeColor = [System.Drawing.Color]::White
$lcdBox.Controls.Add($lblMirrorLcd2)

# Mirror Center: 2x4 Physical Green LEDs (Worker W1..W8 default W3, or 8-ch toggle)
$ledBox = New-Object System.Windows.Forms.Panel
$ledBox.Location = New-Object System.Drawing.Point(344, 28)
$ledBox.Size = New-Object System.Drawing.Size(412, 64)
$ledBox.BackColor = [System.Drawing.Color]::FromArgb(10, 37, 79)
$cardMirror.Controls.Add($ledBox)

$mirrorLedDefs = @(
    @{ Id = 4; Row = 0; Col = 0; WorkerTxt = 'W5 (Y4·D8)';  ChTxt = 'Y4 TOP(위)' },
    @{ Id = 5; Row = 0; Col = 1; WorkerTxt = 'W6 (Y5·D12)'; ChTxt = 'Y5 FALL(낙하)' },
    @{ Id = 6; Row = 0; Col = 2; WorkerTxt = 'W7 (Y6·D9)';  ChTxt = 'Y6 HEAT(고온)' },
    @{ Id = 7; Row = 0; Col = 3; WorkerTxt = 'W8 (Y7·D13)'; ChTxt = 'Y7 LINK(통신)' },
    @{ Id = 0; Row = 1; Col = 0; WorkerTxt = 'W1 (Y0·D6)';  ChTxt = 'Y0 N(북/앞)' },
    @{ Id = 1; Row = 1; Col = 1; WorkerTxt = 'W2 (Y1·D10)'; ChTxt = 'Y1 S(남/뒤)' },
    @{ Id = 2; Row = 1; Col = 2; WorkerTxt = 'W3 (Y2·D7)';  ChTxt = 'Y2 E(동/우)' },
    @{ Id = 3; Row = 1; Col = 3; WorkerTxt = 'W4 (Y3·D11)'; ChTxt = 'Y3 W(서/좌)' }
)
$script:mirrorLedCtrls = @{}
$cLedOff   = [System.Drawing.Color]::FromArgb(14, 48, 30)
$cLedOn    = [System.Drawing.Color]::FromArgb(34, 197, 94)
$cLedAlert = [System.Drawing.Color]::FromArgb(250, 204, 21)
foreach ($mld in $mirrorLedDefs) {
    $ml = New-Object System.Windows.Forms.Label
    $ml.Text = $mld.WorkerTxt
    $ml.Location = New-Object System.Drawing.Point((6 + $mld.Col * 101), (6 + $mld.Row * 28))
    $ml.Size = New-Object System.Drawing.Size(96, 24)
    $ml.BackColor = if ($mld.Id -eq ($script:activeWorker - 1)) { $cLedOn } else { $cLedOff }
    $ml.ForeColor = if ($mld.Id -eq ($script:activeWorker - 1)) { [System.Drawing.Color]::FromArgb(2, 6, 23) } else { $cMuted }
    $ml.Font = $fSmall
    $ml.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
    $ledBox.Controls.Add($ml)
    $script:mirrorLedCtrls[$mld.Id] = $ml
}

# Mirror Right: 4-Digit Red 7-Segment FND
$fndBox = New-Object System.Windows.Forms.Panel
$fndBox.Location = New-Object System.Drawing.Point(768, 28)
$fndBox.Size = New-Object System.Drawing.Size(216, 64)
$fndBox.BackColor = [System.Drawing.Color]::FromArgb(24, 6, 6)
$cardMirror.Controls.Add($fndBox)

$fFndBig = New-Object System.Drawing.Font('Consolas', 22, [System.Drawing.FontStyle]::Bold)
$lblMirrorFnd = New-Object System.Windows.Forms.Label
$lblMirrorFnd.Text = '03.00'
$lblMirrorFnd.Location = New-Object System.Drawing.Point(8, 4)
$lblMirrorFnd.Size = New-Object System.Drawing.Size(200, 36)
$lblMirrorFnd.Font = $fFndBig
$lblMirrorFnd.ForeColor = [System.Drawing.Color]::FromArgb(255, 59, 48)
$lblMirrorFnd.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$fndBox.Controls.Add($lblMirrorFnd)

$lblMirrorFndSub = New-Object System.Windows.Forms.Label
$lblMirrorFndSub.Text = 'W03 단독 · 경보 0건'
$lblMirrorFndSub.Location = New-Object System.Drawing.Point(6, 42)
$lblMirrorFndSub.Size = New-Object System.Drawing.Size(204, 18)
$lblMirrorFndSub.ForeColor = $cRedHi
$lblMirrorFndSub.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$fndBox.Controls.Add($lblMirrorFndSub)

# =========================================================================
# 6. SECOND PAGE: TELEMETRY RECORDING GRAPH & TRIGGER HISTORY ($viewGraph)
# =========================================================================
$viewGraph = New-Object System.Windows.Forms.Panel
$viewGraph.Location = New-Object System.Drawing.Point(14, 110)
$viewGraph.Size = New-Object System.Drawing.Size(996, 678)
$viewGraph.BackColor = $cBg
$viewGraph.Visible = $false
$form.Controls.Add($viewGraph)

$graphBar = New-Object System.Windows.Forms.Panel
$graphBar.Location = New-Object System.Drawing.Point(0, 0)
$graphBar.Size = New-Object System.Drawing.Size(996, 44)
$graphBar.BackColor = $cCard
$viewGraph.Controls.Add($graphBar)

$btnRecToggle = New-Object System.Windows.Forms.Button
$btnRecToggle.Text = '● 기록 중'
$btnRecToggle.Location = New-Object System.Drawing.Point(10, 9)
$btnRecToggle.Size = New-Object System.Drawing.Size(98, 26)
$btnRecToggle.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnRecToggle.BackColor = $cRed
$btnRecToggle.ForeColor = $cText
$btnRecToggle.Font = $fBtn
$graphBar.Controls.Add($btnRecToggle)

$lblWin = New-Object System.Windows.Forms.Label
$lblWin.Text = '구간:'
$lblWin.Location = New-Object System.Drawing.Point(114, 13)
$lblWin.Size = New-Object System.Drawing.Size(34, 20)
$lblWin.ForeColor = $cMuted
$graphBar.Controls.Add($lblWin)

$cmbWindow = New-Object System.Windows.Forms.ComboBox
$cmbWindow.Location = New-Object System.Drawing.Point(150, 10)
$cmbWindow.Size = New-Object System.Drawing.Size(92, 24)
$cmbWindow.DropDownStyle = [System.Windows.Forms.ComboBoxStyle]::DropDownList
@('최근 30초', '최근 60초', '최근 3분', '전체 기록') | ForEach-Object { [void]$cmbWindow.Items.Add($_) }
$cmbWindow.SelectedIndex = 1
$graphBar.Controls.Add($cmbWindow)

$btnSaveCsv = New-Object System.Windows.Forms.Button
$btnSaveCsv.Text = 'CSV 저장'
$btnSaveCsv.Location = New-Object System.Drawing.Point(248, 9)
$btnSaveCsv.Size = New-Object System.Drawing.Size(80, 26)
$btnSaveCsv.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnSaveCsv.BackColor = $cGreen
$btnSaveCsv.ForeColor = $cText
$btnSaveCsv.Font = $fBtn
$graphBar.Controls.Add($btnSaveCsv)

$btnLoadCsv = New-Object System.Windows.Forms.Button
$btnLoadCsv.Text = 'CSV 불러오기'
$btnLoadCsv.Location = New-Object System.Drawing.Point(332, 9)
$btnLoadCsv.Size = New-Object System.Drawing.Size(96, 26)
$btnLoadCsv.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnLoadCsv.BackColor = $cBlue
$btnLoadCsv.ForeColor = $cText
$btnLoadCsv.Font = $fBtn
$graphBar.Controls.Add($btnLoadCsv)

$btnOpenLogDir = New-Object System.Windows.Forms.Button
$btnOpenLogDir.Text = '폴더 열기'
$btnOpenLogDir.Location = New-Object System.Drawing.Point(432, 9)
$btnOpenLogDir.Size = New-Object System.Drawing.Size(76, 26)
$btnOpenLogDir.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnOpenLogDir.BackColor = $cInner
$btnOpenLogDir.ForeColor = $cText
$btnOpenLogDir.Font = $fBtn
$graphBar.Controls.Add($btnOpenLogDir)

$btnClearGraph = New-Object System.Windows.Forms.Button
$btnClearGraph.Text = '기록 비우기'
$btnClearGraph.Location = New-Object System.Drawing.Point(512, 9)
$btnClearGraph.Size = New-Object System.Drawing.Size(86, 26)
$btnClearGraph.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnClearGraph.BackColor = $cInner
$btnClearGraph.ForeColor = $cText
$btnClearGraph.Font = $fBtn
$graphBar.Controls.Add($btnClearGraph)

$lblGraphStats = New-Object System.Windows.Forms.Label
$lblGraphStats.Text = '샘플 0 · 낙하트리거 0회 · 택트 0회'
$lblGraphStats.Location = New-Object System.Drawing.Point(604, 12)
$lblGraphStats.Size = New-Object System.Drawing.Size(382, 20)
$lblGraphStats.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblGraphStats.ForeColor = $cGreenHi
$lblGraphStats.Font = $fBtn
$graphBar.Controls.Add($lblGraphStats)

# Graph Card
$cardGraph = New-Object System.Windows.Forms.Panel
$cardGraph.Location = New-Object System.Drawing.Point(0, 50)
$cardGraph.Size = New-Object System.Drawing.Size(996, 438)
$cardGraph.BackColor = $cCard
$viewGraph.Controls.Add($cardGraph)

$lblGraphTitle = New-Object System.Windows.Forms.Label
$lblGraphTitle.Text = '⑩ 초음파 거리(cm) · 체감온도(HI_in/HI_out) · 트리거 타임라인'
$lblGraphTitle.Location = New-Object System.Drawing.Point(12, 8)
$lblGraphTitle.Size = New-Object System.Drawing.Size(446, 20)
$lblGraphTitle.Font = $fHeader
$lblGraphTitle.ForeColor = $cBlueHi
$cardGraph.Controls.Add($lblGraphTitle)

$lblGraphHover = New-Object System.Windows.Forms.Label
$lblGraphHover.Text = '그래프 위에 마우스를 올리면 거리(cm)·체감온도(HI)·트리거 상태를 확인할 수 있습니다.'
$lblGraphHover.Location = New-Object System.Drawing.Point(460, 9)
$lblGraphHover.Size = New-Object System.Drawing.Size(524, 18)
$lblGraphHover.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblGraphHover.ForeColor = $cAmberHi
$cardGraph.Controls.Add($lblGraphHover)

$picGraph = New-Object System.Windows.Forms.PictureBox
$picGraph.Location = New-Object System.Drawing.Point(12, 32)
$picGraph.Size = New-Object System.Drawing.Size(972, 378)
$picGraph.BackColor = [System.Drawing.Color]::FromArgb(2, 6, 23)
$picGraph.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$cardGraph.Controls.Add($picGraph)

$scrollGraph = New-Object System.Windows.Forms.HScrollBar
$scrollGraph.Location = New-Object System.Drawing.Point(12, 414)
$scrollGraph.Size = New-Object System.Drawing.Size(972, 18)
$scrollGraph.Minimum = 0
$scrollGraph.Maximum = 100
$scrollGraph.LargeChange = 10
$scrollGraph.Value = 90
$cardGraph.Controls.Add($scrollGraph)

# Event History Card
$cardEvents = New-Object System.Windows.Forms.Panel
$cardEvents.Location = New-Object System.Drawing.Point(0, 494)
$cardEvents.Size = New-Object System.Drawing.Size(996, 184)
$cardEvents.BackColor = $cCard
$viewGraph.Controls.Add($cardEvents)

$lblEventsTitle = New-Object System.Windows.Forms.Label
$lblEventsTitle.Text = '⑪ 트리거 이력 (낙하·체감온도·택트)'
$lblEventsTitle.Location = New-Object System.Drawing.Point(12, 8)
$lblEventsTitle.Size = New-Object System.Drawing.Size(276, 20)
$lblEventsTitle.Font = $fHeader
$lblEventsTitle.ForeColor = $cBlueHi
$cardEvents.Controls.Add($lblEventsTitle)

$lblDiffThr = New-Object System.Windows.Forms.Label
$lblDiffThr.Text = 'ΔHI≥'
$lblDiffThr.Location = New-Object System.Drawing.Point(292, 9)
$lblDiffThr.Size = New-Object System.Drawing.Size(40, 18)
$lblDiffThr.ForeColor = [System.Drawing.Color]::FromArgb(251, 146, 60)
$lblDiffThr.Font = $fBtn
$cardEvents.Controls.Add($lblDiffThr)

$numDiffThr = New-Object System.Windows.Forms.NumericUpDown
$numDiffThr.Location = New-Object System.Drawing.Point(334, 6)
$numDiffThr.Size = New-Object System.Drawing.Size(50, 22)
$numDiffThr.DecimalPlaces = 1
$numDiffThr.Increment = [decimal]0.5
$numDiffThr.Minimum = [decimal]0.5
$numDiffThr.Maximum = [decimal]10.0
$numDiffThr.Value = [decimal]3.0
$numDiffThr.BackColor = $cInner
$numDiffThr.ForeColor = $cText
$cardEvents.Controls.Add($numDiffThr)

$lblDiffUnit = New-Object System.Windows.Forms.Label
$lblDiffUnit.Text = '°C'
$lblDiffUnit.Location = New-Object System.Drawing.Point(386, 9)
$lblDiffUnit.Size = New-Object System.Drawing.Size(20, 18)
$lblDiffUnit.ForeColor = $cMuted
$cardEvents.Controls.Add($lblDiffUnit)

$lblAbsHiThr = New-Object System.Windows.Forms.Label
$lblAbsHiThr.Text = '절대HI≥'
$lblAbsHiThr.Location = New-Object System.Drawing.Point(412, 9)
$lblAbsHiThr.Size = New-Object System.Drawing.Size(48, 18)
$lblAbsHiThr.ForeColor = [System.Drawing.Color]::FromArgb(244, 63, 94)
$lblAbsHiThr.Font = $fBtn
$cardEvents.Controls.Add($lblAbsHiThr)

$numAbsHiThr = New-Object System.Windows.Forms.NumericUpDown
$numAbsHiThr.Location = New-Object System.Drawing.Point(462, 6)
$numAbsHiThr.Size = New-Object System.Drawing.Size(54, 22)
$numAbsHiThr.DecimalPlaces = 1
$numAbsHiThr.Increment = [decimal]0.5
$numAbsHiThr.Minimum = [decimal]20.0
$numAbsHiThr.Maximum = [decimal]50.0
$numAbsHiThr.Value = [decimal]36.0
$numAbsHiThr.BackColor = $cInner
$numAbsHiThr.ForeColor = $cText
$cardEvents.Controls.Add($numAbsHiThr)

$lblAbsHiUnit = New-Object System.Windows.Forms.Label
$lblAbsHiUnit.Text = '°C'
$lblAbsHiUnit.Location = New-Object System.Drawing.Point(518, 9)
$lblAbsHiUnit.Size = New-Object System.Drawing.Size(20, 18)
$lblAbsHiUnit.ForeColor = $cMuted
$cardEvents.Controls.Add($lblAbsHiUnit)

$lblAutoLogPath = New-Object System.Windows.Forms.Label
$lblAutoLogPath.Text = '자동 저장: logs\SmartHelmet_LiveLog.csv'
$lblAutoLogPath.Location = New-Object System.Drawing.Point(544, 9)
$lblAutoLogPath.Size = New-Object System.Drawing.Size(440, 18)
$lblAutoLogPath.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblAutoLogPath.ForeColor = $cMuted
$cardEvents.Controls.Add($lblAutoLogPath)

$lvEvents = New-Object System.Windows.Forms.ListView
$lvEvents.Location = New-Object System.Drawing.Point(12, 32)
$lvEvents.Size = New-Object System.Drawing.Size(972, 142)
$lvEvents.View = [System.Windows.Forms.View]::Details
$lvEvents.FullRowSelect = $true
$lvEvents.GridLines = $true
$lvEvents.BackColor = [System.Drawing.Color]::FromArgb(2, 6, 23)
$lvEvents.ForeColor = $cText
$lvEvents.Font = $fSmall
[void]$lvEvents.Columns.Add('발동 시각', 88)
[void]$lvEvents.Columns.Add('경과(초)', 68)
[void]$lvEvents.Columns.Add('트리거 종류', 120)
[void]$lvEvents.Columns.Add('세부 방향 / 원인', 180)
[void]$lvEvents.Columns.Add('초음파 거리', 96)
[void]$lvEvents.Columns.Add('에코 펄스', 96)
[void]$lvEvents.Columns.Add('내부 온습도', 110)
[void]$lvEvents.Columns.Add('비고', 190)
$cardEvents.Controls.Add($lvEvents)

# =========================================================================
# SERIAL & DIAGNOSTIC ENGINE
# =========================================================================
$script:sp = $null
$script:rxBuf = ''
$script:pktCount = 0
$script:lastDiagAt = $null
$script:lastDiagState = $null
$script:logQueue = New-Object System.Collections.Generic.Queue[string]

# Telemetry Recording & Graph State
$script:recStart = Get-Date
$script:recSamples = New-Object 'System.Collections.Generic.List[hashtable]'
$script:recEvents = New-Object 'System.Collections.Generic.List[hashtable]'
$script:isRecording = $true
$script:latestEchoUs = 0
$script:latestTactMask = 0
$script:pendingTactBits = 0
$script:latestExtLink = 0
$script:latestExtValid = 0
$script:latestExtTemp10 = 250
$script:latestExtHum10 = 600
$script:latestInHi10 = 250
$script:latestAtmegaReason = 0
$script:prevFallActive = $false
$script:prevHeatActive = $false
$script:prevExtHeatActive = $false
$script:prevTactEff = 0
$script:prevImpDir = 0
$script:fallCount = 0
$script:heatEvtCount = 0
$script:tactEvtCount = 0
$script:followLatest = $true
$script:suppressScroll = $false
$script:viewStartSec = 0.0
$script:viewEndSec = 60.0
$script:hoverX = -1
$script:selectedEventElapsed = -1.0

# Exact 16x16 PROGMEM Heat Index Table from firmware/SmartHelmet_ATmega128/main.c (x10 scale)
$script:heatIndexTable = @(
    @(222,231,240,249,258,267,276,285, 295,304,313,322,331,340,350,359),
    @(228,237,246,255,265,274,283,292, 302,311,320,330,339,348,358,367),
    @(233,242,252,261,270,280,289,299, 308,318,327,337,346,356,365,375),
    @(238,247,257,266,276,285,295,304, 314,324,333,343,353,362,372,382),
    @(242,252,261,271,281,290,300,310, 320,329,339,349,359,369,378,388),
    @(246,256,266,276,286,295,305,315, 325,335,345,354,364,374,384,394),
    @(251,260,270,280,290,300,310,320, 330,340,350,360,370,380,390,400),
    @(255,265,275,284,294,304,314,324, 335,345,355,365,375,385,395,405),
    @(259,269,279,289,299,309,319,329, 339,349,359,369,380,390,400,410),
    @(262,272,282,293,303,313,323,333, 343,354,364,374,384,395,405,415),
    @(266,276,286,297,307,317,327,337, 348,358,368,378,389,399,409,420),
    @(270,280,290,300,311,321,331,341, 352,362,372,383,393,404,414,424),
    @(273,284,294,304,314,325,335,345, 356,366,377,387,397,408,418,429),
    @(277,287,297,308,318,329,339,349, 360,370,381,391,402,412,423,433),
    @(280,291,301,311,322,332,343,353, 364,374,385,395,406,416,427,437),
    @(284,294,305,315,326,336,346,357, 367,378,389,399,410,420,431,441)
)

function Get-HeatIndex10([int]$t10, [int]$h10) {
    if ($t10 -lt 250) {
        return [Math]::Max(0, $t10)
    }
    $r = [int][Math]::Floor(($h10 - 250 + 25) / 50)
    $r = [Math]::Max(0, [Math]::Min(15, $r))
    $c = [int][Math]::Floor(($t10 - 250 + 5) / 10)
    if ($c -gt 15) {
        return ($script:heatIndexTable[$r][15] + ($t10 - 400))
    }
    $c = [Math]::Max(0, $c)
    return $script:heatIndexTable[$r][$c]
}

$script:csvHeader = 'Timestamp,ElapsedSec,DistCm,EchoUs,SonicConnected,FallingTrigger,HeatTrigger,ExtHeatTrigger,ImpactDir,TactMask,TactLabel,TempC,HumPct,InHiC,ExtTempC,ExtHumPct,OutHiC,HeatLimitC,EventNote'

$script:logDir = 'C:\Users\0\.gemini\antigravity\brain\6187522b-c3d9-48bd-850f-ba475567dc00\scratch\logs'
if (-not (Test-Path $script:logDir)) { New-Item -ItemType Directory -Force -Path $script:logDir | Out-Null }
$script:autoCsvPath = Join-Path $script:logDir ("SmartHelmet_LiveLog_{0}.csv" -f (Get-Date -Format 'yyyyMMdd'))
if (Test-Path $script:autoCsvPath) {
    $firstHdr = Get-Content -Path $script:autoCsvPath -TotalCount 1 -ErrorAction SilentlyContinue
    if ($firstHdr -and $firstHdr -notmatch 'InHiC') {
        $script:autoCsvPath = Join-Path $script:logDir ("SmartHelmet_LiveLog_{0}_v4.csv" -f (Get-Date -Format 'yyyyMMdd'))
    }
}
$lblAutoLogPath.Text = "자동 저장: logs\$(Split-Path $script:autoCsvPath -Leaf)"

function Ensure-CsvHeader([string]$path) {
    if (-not (Test-Path $path)) {
        [System.IO.File]::WriteAllText($path, ($script:csvHeader + "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
    }
}

function Get-TactLabel([int]$mask) {
    $names = @('N(D6)', 'S(D7)', 'E(D8)', 'W(D9)', 'TOP(D10)')
    $parts = New-Object System.Collections.Generic.List[string]
    for ($b = 0; $b -lt 5; $b++) {
        if (($mask -band (1 -shl $b)) -ne 0) { [void]$parts.Add($names[$b]) }
    }
    if ($parts.Count -eq 0) { return '-' }
    return ($parts -join '+')
}

function Update-GraphStatsUI {
    $cnt = $script:recSamples.Count
    $lblGraphStats.Text = ("샘플 {0} · 낙하 {1} · 온습도 {2} · 택트 {3}" -f $cnt, $script:fallCount, $script:heatEvtCount, $script:tactEvtCount)
    if ($viewGraph.Visible) {
        $btnToggleView.Text = '🔧 배선 진단 보기'
        $btnToggleView.BackColor = $cBlue
    } else {
        if ($script:fallCount -gt 0 -or $script:heatEvtCount -gt 0 -or $script:tactEvtCount -gt 0) {
            $btnToggleView.Text = ("📈 그래프 (낙{0}/온{1}/택{2})" -f $script:fallCount, $script:heatEvtCount, $script:tactEvtCount)
            $btnToggleView.BackColor = $cAmber
        } else {
            $btnToggleView.Text = '📈 그래프·기록 보기'
            $btnToggleView.BackColor = [System.Drawing.Color]::FromArgb(14, 116, 144)
        }
    }
}

function Get-WindowSec {
    switch ($cmbWindow.SelectedIndex) {
        0 { return 30.0 }
        1 { return 60.0 }
        2 { return 180.0 }
        default { return 0.0 }
    }
}

function Update-GraphScrollbar {
    $winSec = Get-WindowSec
    $maxSec = if ($script:recSamples.Count -gt 0) { $script:recSamples[$script:recSamples.Count - 1].Elapsed } else { 0.0 }
    $script:suppressScroll = $true
    try {
        if ($winSec -le 0 -or $maxSec -le $winSec) {
            $scrollGraph.Enabled = $false
            $scrollGraph.Minimum = 0
            $scrollGraph.Maximum = 10
            $scrollGraph.LargeChange = 10
            $scrollGraph.Value = 0
            $script:followLatest = $true
        } else {
            $scrollGraph.Enabled = $true
            $spanMax = [int][Math]::Ceiling(($maxSec - $winSec) * 10)
            $large = [Math]::Max(1, [int][Math]::Round($winSec * 2))
            $scrollGraph.Minimum = 0
            $scrollGraph.LargeChange = $large
            $scrollGraph.Maximum = $spanMax + $large - 1
            if ($script:followLatest) {
                $scrollGraph.Value = $spanMax
            } else {
                $curVal = [int][Math]::Round($script:viewStartSec * 10)
                $scrollGraph.Value = [Math]::Max(0, [Math]::Min($spanMax, $curVal))
            }
        }
    } finally {
        $script:suppressScroll = $false
    }
}

function Add-EventListViewItem([hashtable]$ev) {
    $it = New-Object System.Windows.Forms.ListViewItem([string]$ev.TimeStr)
    [void]$it.SubItems.Add(("{0:F1}s" -f $ev.Elapsed))
    [void]$it.SubItems.Add([string]$ev.Kind)
    [void]$it.SubItems.Add([string]$ev.Detail)
    [void]$it.SubItems.Add(("{0} cm" -f $ev.Dist))
    [void]$it.SubItems.Add(("{0} μs" -f $ev.EchoUs))
    [void]$it.SubItems.Add($ev.TempHum)
    [void]$it.SubItems.Add([string]$ev.Note)
    $it.Tag = [double]$ev.Elapsed
    if ($ev.Kind -match '낙하') {
        $it.BackColor = [System.Drawing.Color]::FromArgb(69, 26, 3)
        $it.ForeColor = $cAmberHi
    } elseif ($ev.Kind -match '온습') {
        $it.BackColor = [System.Drawing.Color]::FromArgb(69, 10, 26)
        $it.ForeColor = [System.Drawing.Color]::FromArgb(253, 186, 116)
    } else {
        $it.BackColor = [System.Drawing.Color]::FromArgb(12, 45, 72)
        $it.ForeColor = $cBlueHi
    }
    [void]$lvEvents.Items.Insert(0, $it)
    while ($lvEvents.Items.Count -gt 200) {
        $lvEvents.Items.RemoveAt($lvEvents.Items.Count - 1)
    }
}

function Record-TelemetrySample([int]$aT, [int]$aH, [int]$aImp, [int]$aVal, [int]$aFall, [int]$aDist, [int]$aGas) {
    if (-not $script:isRecording) { return }

    $nowDt = Get-Date
    $elapsed = [Math]::Round(($nowDt - $script:recStart).TotalSeconds, 2)
    $tsStr = $nowDt.ToString('HH:mm:ss.f')
    $fullTs = $nowDt.ToString('yyyy-MM-dd HH:mm:ss.fff')

    $effTact = ($script:latestTactMask -bor $script:pendingTactBits)
    $script:pendingTactBits = 0
    $isVirtImp = ($aImp -ge 1 -and $aImp -le 5 -and $effTact -eq 0 -and $script:prevImpDir -ne $aImp)
    if ($isVirtImp) {
        $effTact = $effTact -bor (1 -shl ($aImp - 1))
    }

    $sonicConnected = ($script:latestEchoUs -gt 0) -or ($aFall -ne 0 -and $aDist -lt 300)
    $fallBool = ($aFall -ne 0)
    $dhtOk = ($aVal -eq 1)
    $tempVal = $aT / 10.0
    $humVal = $aH / 10.0
    $inHi10 = Get-HeatIndex10 $aT $aH
    $inHiVal = $inHi10 / 10.0
    $script:latestInHi10 = $inHi10

    $extDhtOk = ($script:latestExtLink -eq 1) -and ($script:latestExtValid -eq 1)
    $extTempVal = $script:latestExtTemp10 / 10.0
    $extHumVal  = $script:latestExtHum10 / 10.0
    $outHi10 = Get-HeatIndex10 $script:latestExtTemp10 $script:latestExtHum10
    $outHiVal = $outHi10 / 10.0

    $diffThr = [double]$numDiffThr.Value
    $absHiThr = [double]$numAbsHiThr.Value
    $heatLimitVal = if ($extDhtOk) { [Math]::Min($absHiThr, $outHiVal + $diffThr) } else { $absHiThr }
    $heatBool = $dhtOk -and (($inHiVal -ge $heatLimitVal))
    $extHeatBool = $extDhtOk -and ($outHiVal -ge $absHiThr)

    $tLabel = Get-TactLabel $effTact
    $tempStr = if ($dhtOk) { "{0:F1}" -f $tempVal } else { "" }
    $humStr  = if ($dhtOk) { "{0:F1}" -f $humVal } else { "" }
    $inHiStr = if ($dhtOk) { "{0:F1}" -f $inHiVal } else { "" }
    $extTempStr = if ($extDhtOk) { "{0:F1}" -f $extTempVal } else { "" }
    $extHumStr  = if ($extDhtOk) { "{0:F1}" -f $extHumVal } else { "" }
    $outHiStr   = if ($extDhtOk) { "{0:F1}" -f $outHiVal } else { "" }
    $limStr     = "{0:F1}" -f $heatLimitVal
    $thDisp  = if ($dhtOk) { "내HI:{0:F1}°C({1:F0}°C)" -f $inHiVal, $tempVal } else { '내부 대기' }
    if ($extDhtOk) { $thDisp = "$thDisp · 외HI:{0:F1}°C" -f $outHiVal }

    $notes = New-Object System.Collections.Generic.List[string]

    # Detect Falling rising edge
    if ($fallBool -and (-not $script:prevFallActive)) {
        $script:fallCount++
        $reasonTxt = if ($aDist -le 30) { "30cm 이하 근접 (${aDist}cm)" } else { "급낙하 속도/가상 감지 (${aDist}cm)" }
        $srcNote = if ($script:latestEchoUs -gt 0) { '실물 초음파 트리거' } else { '가상 낙하 테스트' }
        $ev = @{
            TimeStr = $nowDt.ToString('HH:mm:ss')
            Elapsed = $elapsed
            Kind    = '⚠ 낙하물 트리거'
            Detail  = $reasonTxt
            Dist    = $aDist
            EchoUs  = $script:latestEchoUs
            TempHum = $thDisp
            Note    = $srcNote
        }
        [void]$script:recEvents.Add($ev)
        Add-EventListViewItem $ev
        [void]$notes.Add("FALL_START($aDist cm)")
    }

    # Detect Internal (A0) Heat Index rising edge
    if ($heatBool -and (-not $script:prevHeatActive)) {
        $script:heatEvtCount++
        $detailTxt = if ($extDhtOk -and ($inHiVal -ge ($outHiVal + $diffThr))) {
            "내HI {0:F1}°C ≥ 외HI {1:F1}+{2:F1}" -f $inHiVal, $outHiVal, $diffThr
        } else {
            "내HI {0:F1}°C ≥ 절대기준 {1:F1}°C" -f $inHiVal, $absHiThr
        }
        $ev = @{
            TimeStr = $nowDt.ToString('HH:mm:ss')
            Elapsed = $elapsed
            Kind    = '🔥 내부 체감온도(A0)'
            Detail  = $detailTxt
            Dist    = $aDist
            EchoUs  = $script:latestEchoUs
            TempHum = $thDisp
            Note    = 'heatIndexTable 열사병'
        }
        [void]$script:recEvents.Add($ev)
        Add-EventListViewItem $ev
        [void]$notes.Add(("INT_HI({0:F1}C>=L{1:F1}C)" -f $inHiVal, $heatLimitVal))
    }

    # Detect External (ATmega PF1) Heat Index rising edge
    if ($extHeatBool -and (-not $script:prevExtHeatActive)) {
        $script:heatEvtCount++
        $ev = @{
            TimeStr = $nowDt.ToString('HH:mm:ss')
            Elapsed = $elapsed
            Kind    = '🔥 외부 체감온도(PF1)'
            Detail  = ("외HI {0:F1}°C ≥ 절대기준 {1:F1}°C" -f $outHiVal, $absHiThr)
            Dist    = $aDist
            EchoUs  = $script:latestEchoUs
            TempHum = $thDisp
            Note    = 'PF1 heatIndexTable'
        }
        [void]$script:recEvents.Add($ev)
        Add-EventListViewItem $ev
        [void]$notes.Add(("EXT_HI({0:F1}C)" -f $outHiVal))
    }

    # Detect Tactile Switch rising edges (bits 0..4)
    $tactNamesLong = @('북(앞·D6)', '남(뒤·D7)', '동(우·D8)', '서(좌·D9)', '위(정수리·D10)')
    for ($b = 0; $b -lt 5; $b++) {
        $nowBit = (($effTact -band (1 -shl $b)) -ne 0)
        $prevBit = (($script:prevTactEff -band (1 -shl $b)) -ne 0)
        if ($nowBit -and (-not $prevBit)) {
            $script:tactEvtCount++
            $ev = @{
                TimeStr = $nowDt.ToString('HH:mm:ss')
                Elapsed = $elapsed
                Kind    = '🔘 택트 충격 감지'
                Detail  = $tactNamesLong[$b]
                Dist    = $aDist
                EchoUs  = $script:latestEchoUs
                TempHum = $thDisp
                Note    = if ($isVirtImp) { 'PC 가상 충격 테스트' } else { '실물 스위치 눌림(119사이렌)' }
            }
            [void]$script:recEvents.Add($ev)
            Add-EventListViewItem $ev
            [void]$notes.Add("TACT_$($tactNamesLong[$b])")
        }
    }

    $script:prevFallActive = $fallBool
    $script:prevHeatActive = $heatBool
    $script:prevExtHeatActive = $extHeatBool
    $script:prevTactEff = $effTact
    $script:prevImpDir = $aImp

    $sample = @{
        TimeStr    = $tsStr
        FullTs     = $fullTs
        Elapsed    = $elapsed
        Dist       = [Math]::Max(0, [Math]::Min(300, $aDist))
        EchoUs     = $script:latestEchoUs
        SonicOk    = $sonicConnected
        Fall       = $fallBool
        Heat       = $heatBool
        ExtHeat    = $extHeatBool
        DhtOk      = $dhtOk
        ExtDhtOk   = $extDhtOk
        TempNum    = $tempVal
        HumNum     = $humVal
        InHiNum    = $inHiVal
        ExtTempNum = $extTempVal
        ExtHumNum  = $extHumVal
        OutHiNum   = $outHiVal
        LimitNum   = $heatLimitVal
        ImpDir     = $aImp
        TactEff    = $effTact
        TempC      = $tempStr
        HumPct     = $humStr
        InHiC      = $inHiStr
        ExtTempC   = $extTempStr
        ExtHumPct  = $extHumStr
        OutHiC     = $outHiStr
        LimitC     = $limStr
        Note       = ($notes -join '; ')
    }
    [void]$script:recSamples.Add($sample)
    while ($script:recSamples.Count -gt 12000) {
        $script:recSamples.RemoveAt(0)
    }

    # Auto-append CSV row
    try {
        Ensure-CsvHeader $script:autoCsvPath
        $row = "{0},{1:F2},{2},{3},{4},{5},{6},{7},{8},{9},{10},{11},{12},{13},{14},{15},{16},{17},{18}`r`n" -f `
            $fullTs, $elapsed, $aDist, $script:latestEchoUs, `
            ([int]$sonicConnected), ([int]$fallBool), ([int]$heatBool), ([int]$extHeatBool), $aImp, $effTact, `
            ($tLabel -replace ',', ' '), $tempStr, $humStr, $inHiStr, $extTempStr, $extHumStr, $outHiStr, $limStr, ($sample.Note -replace ',', ' ')
        [System.IO.File]::AppendAllText($script:autoCsvPath, $row, (New-Object System.Text.UTF8Encoding($true)))
    } catch {}

    Update-GraphScrollbar
    Update-GraphStatsUI
}

function Render-TelemetryGraph {
    $w = $picGraph.Width
    $h = $picGraph.Height
    if ($w -le 0 -or $h -le 0) { return }

    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $objs = New-Object System.Collections.Generic.List[object]

    try {
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
        $g.Clear([System.Drawing.Color]::FromArgb(2, 6, 23))

        $left = 48
        $right = $w - 46
        $plotW = $right - $left
        $top1 = 14
        $bot1 = 204
        $h1 = $bot1 - $top1
        $top2 = 228
        $rowH = 19
        $bot2 = $top2 + ($rowH * 7)

        $pGrid = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(30, 41, 59), 1)
        $pThresh = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(245, 158, 11), 1.4)
        $pThresh.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $pCyan = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(56, 189, 248), 2.1)
        $pTemp = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(251, 146, 60), 1.7)
        $pExtTemp = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(232, 121, 249), 1.7)
        $pHum = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(52, 211, 153), 1.5)
        $pDisc = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(100, 116, 139), 1.3)
        $pDisc.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dot
        $pBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(51, 65, 85), 1)
        $pFocus = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(253, 224, 71), 1.6)
        $pFocus.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $pHover = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(200, 248, 250, 252), 1.0)
        $pHover.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash

        $bMuted = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(148, 163, 184))
        $bAmber = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(251, 191, 36))
        $bTemp = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(251, 146, 60))
        $bExtTemp = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(232, 121, 249))
        $bHum = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(52, 211, 153))
        $bFallShade = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(56, 239, 68, 68))
        $bHeatShade = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(52, 249, 115, 22))
        $bCyan = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(56, 189, 248))
        $bLaneBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(15, 23, 42))
        $bText = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(241, 245, 249))

        $laneColors = @(
            [System.Drawing.Color]::FromArgb(245, 158, 11),  # FALL
            [System.Drawing.Color]::FromArgb(249, 115, 22),  # HEAT
            [System.Drawing.Color]::FromArgb(244, 63, 94),   # N
            [System.Drawing.Color]::FromArgb(251, 191, 36),  # S
            [System.Drawing.Color]::FromArgb(56, 189, 248),  # E
            [System.Drawing.Color]::FromArgb(52, 211, 153),  # W
            [System.Drawing.Color]::FromArgb(192, 132, 252)  # TOP
        )
        $laneNames = @('FALL', 'HEAT', 'N(D6)', 'S(D7)', 'E(D8)', 'W(D9)', 'TOP')
        $laneBrushes = @()
        $laneDimBrushes = @()
        $lanePens = @()
        foreach ($lc in $laneColors) {
            $br = New-Object System.Drawing.SolidBrush($lc)
            $dbr = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(65, $lc))
            $pn = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(150, $lc), 1.3)
            $laneBrushes += $br
            $laneDimBrushes += $dbr
            $lanePens += $pn
            $objs.Add($br); $objs.Add($dbr); $objs.Add($pn)
        }
        $objs.AddRange(@($pGrid, $pThresh, $pCyan, $pTemp, $pExtTemp, $pHum, $pDisc, $pBorder, $pFocus, $pHover, $bMuted, $bAmber, $bTemp, $bExtTemp, $bHum, $bFallShade, $bHeatShade, $bCyan, $bLaneBg, $bText))

        # Plot frames
        $g.DrawRectangle($pBorder, $left, $top1, $plotW, $h1)

        # Y grid & 30cm danger line (0..300 cm left; 0..50C / 0..100% right)
        foreach ($cmVal in @(0, 30, 100, 200, 300)) {
            $yy = $bot1 - [int][Math]::Round(($cmVal / 300.0) * $h1)
            if ($cmVal -eq 30) {
                $g.DrawLine($pThresh, $left, $yy, $right, $yy)
                $g.DrawString('30', $fChartBd, $bAmber, 18, $yy - 7)
                $g.DrawString('30cm 낙하선', $fChartBd, $bAmber, ($left + 6), ($yy - 16))
            } else {
                $g.DrawLine($pGrid, $left, $yy, $right, $yy)
                $g.DrawString("$cmVal", $fChartSm, $bMuted, 14, $yy - 7)
            }
        }
        $g.DrawString('cm', $fChartSm, $bMuted, 6, $top1 - 2)
        $g.DrawString('50°C', $fChartSm, $bTemp, ($right + 4), ($top1 - 4))
        $g.DrawString('25°C', $fChartSm, $bTemp, ($right + 4), ($top1 + [int]($h1 / 2) - 6))
        $g.DrawString('0', $fChartSm, $bMuted, ($right + 6), ($bot1 - 8))

        # Top-right compact legend
        $pLimLine = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(244, 63, 94), 1.4)
        $pLimLine.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $bLimBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(244, 63, 94))
        $objs.Add($pLimLine); $objs.Add($bLimBrush)
        $g.DrawString('━ 거리(cm)', $fChartBd, $bCyan, ($right - 270), ($top1 + 3))
        $g.DrawString('━ 내HI', $fChartBd, $bTemp, ($right - 196), ($top1 + 3))
        $g.DrawString('━ 외HI', $fChartBd, $bExtTemp, ($right - 134), ($top1 + 3))
        $g.DrawString('┄ HI기준', $fChartBd, $bLimBrush, ($right - 72), ($top1 + 3))

        # Lower trigger swimlane backgrounds (7 rows: FALL, HEAT, N, S, E, W, TOP)
        for ($r = 0; $r -lt 7; $r++) {
            $ry = $top2 + ($r * $rowH)
            if (($r % 2) -eq 0) { $g.FillRectangle($bLaneBg, $left, $ry, $plotW, $rowH) }
            $g.DrawRectangle($pGrid, $left, $ry, $plotW, $rowH)
            $g.DrawString($laneNames[$r], $fChartBd, $laneBrushes[$r], 4, $ry + 2)
        }

        if ($script:recSamples.Count -eq 0) {
            $g.DrawString('아두이노 데이터를 수신하는 중입니다... (초음파·온습도·낙하·택트 자동 기록됨)', $fHeader, $bMuted, ($left + 110), ($top1 + 78))
        } else {
            $winSec = Get-WindowSec
            $maxSec = $script:recSamples[$script:recSamples.Count - 1].Elapsed
            if ($winSec -le 0) {
                $tMin = $script:recSamples[0].Elapsed
                $tMax = [Math]::Max($tMin + 5.0, $maxSec)
            } elseif ($script:followLatest) {
                $tMax = [Math]::Max($winSec, $maxSec)
                $tMin = [Math]::Max(0.0, $tMax - $winSec)
            } else {
                $tMin = [Math]::Max(0.0, ($scrollGraph.Value / 10.0))
                $tMax = $tMin + $winSec
            }
            $script:viewStartSec = $tMin
            $script:viewEndSec = $tMax
            $span = [Math]::Max(1.0, ($tMax - $tMin))

            # Time X-axis grid & labels
            for ($k = 0; $k -le 5; $k++) {
                $frac = $k / 5.0
                $xx = $left + [int][Math]::Round($frac * $plotW)
                $tVal = $tMin + $frac * $span
                $g.DrawLine($pGrid, $xx, $top1, $xx, $bot2)
                $lblT = "{0:F0}s" -f $tVal
                $g.DrawString($lblT, $fChartSm, $bMuted, ($xx - 10), ($bot1 + 3))
            }

            # Gather visible slice (plus margin for line continuity)
            $vis = New-Object 'System.Collections.Generic.List[hashtable]'
            foreach ($s in $script:recSamples) {
                if ($s.Elapsed -ge ($tMin - 0.5) -and $s.Elapsed -le ($tMax + 0.5)) {
                    [void]$vis.Add($s)
                }
            }

            $prevX = -1; $prevY = -1; $prevOk = $false; $prevFall = $false; $prevHeat = $false; $prevExtHeat = $false; $prevTact = 0
            $prevTy = -1; $prevLy = -1; $prevDht = $false; $prevEty = -1; $prevExtDht = $false
            for ($i = 0; $i -lt $vis.Count; $i++) {
                $s = $vis[$i]
                $px = $left + [int][Math]::Round((($s.Elapsed - $tMin) / $span) * $plotW)
                if ($px -lt $left) { $px = $left }
                if ($px -gt $right) { $px = $right }
                $distClamped = [Math]::Max(0, [Math]::Min(300, $s.Dist))
                $py = $bot1 - [int][Math]::Round(($distClamped / 300.0) * $h1)

                $inHiValG = if ($s.ContainsKey('InHiNum')) { [double]$s.InHiNum } else { [double]$s.TempNum }
                $outHiValG = if ($s.ContainsKey('OutHiNum')) { [double]$s.OutHiNum } else { [double]$s.ExtTempNum }
                $limValG = if ($s.ContainsKey('LimitNum')) { [double]$s.LimitNum } else { [double]$numAbsHiThr.Value }

                $ty = $bot1 - [int][Math]::Round(([Math]::Max(0.0, [Math]::Min(50.0, $inHiValG)) / 50.0) * $h1)
                $ety = $bot1 - [int][Math]::Round(([Math]::Max(0.0, [Math]::Min(50.0, $outHiValG)) / 50.0) * $h1)
                $ly = $bot1 - [int][Math]::Round(([Math]::Max(0.0, [Math]::Min(50.0, $limValG)) / 50.0) * $h1)

                $nextX = if ($i + 1 -lt $vis.Count) {
                    $nx = $left + [int][Math]::Round((($vis[$i + 1].Elapsed - $tMin) / $span) * $plotW)
                    [Math]::Min($right, [Math]::Max($px + 3, $nx))
                } else {
                    [Math]::Min($right, $px + 5)
                }
                $barW = [Math]::Max(3, ($nextX - $px))

                # Falling highlight band (row 0)
                if ($s.Fall) {
                    $g.FillRectangle($bFallShade, $px, $top1, $barW, $h1)
                    $g.FillRectangle($laneBrushes[0], $px, ($top2 + 3), $barW, ($rowH - 6))
                    if (-not $prevFall) {
                        $g.DrawLine($lanePens[0], $px, $top1, $px, $bot1)
                        $g.DrawString(("▼FALL {0}cm" -f $s.Dist), $fChartBd, $laneBrushes[0], ($px + 2), ($top1 + 16))
                    }
                }

                # Heat Index trigger highlight band (row 1: Internal A0 or External PF1)
                if ($s.Heat -or $s.ExtHeat) {
                    $g.FillRectangle($bHeatShade, $px, $top1, $barW, $h1)
                    $hBarBrush = if ($s.ExtHeat -and -not $s.Heat) { $bExtTemp } else { $laneBrushes[1] }
                    $g.FillRectangle($hBarBrush, $px, ($top2 + $rowH + 3), $barW, ($rowH - 6))
                    if ($s.Heat -and (-not $prevHeat)) {
                        $g.DrawLine($lanePens[1], $px, $top1, $px, $bot1)
                        $g.DrawString(("🔥내HI {0:F1}°C" -f $inHiValG), $fChartBd, $bTemp, ($px + 2), ($top1 + 30))
                    }
                    if ($s.ExtHeat -and (-not $prevExtHeat)) {
                        $g.DrawLine($pExtTemp, $px, $top1, $px, $bot1)
                        $g.DrawString(("🔥외HI {0:F1}°C" -f $outHiValG), $fChartBd, $bExtTemp, ($px + 2), ($top1 + 44))
                    }
                }

                # Tactile / Impact markers (rows 2..6)
                for ($b = 0; $b -lt 5; $b++) {
                    $rowIdx = $b + 2
                    $ry = $top2 + ($rowIdx * $rowH)
                    $isPhys = (($s.TactEff -band (1 -shl $b)) -ne 0)
                    $isImp = ($s.ImpDir -eq ($b + 1))
                    if ($isPhys) {
                        $g.FillRectangle($laneBrushes[$rowIdx], $px, ($ry + 3), [Math]::Max(5, $barW), ($rowH - 6))
                        if (($prevTact -band (1 -shl $b)) -eq 0) {
                            $g.DrawLine($lanePens[$rowIdx], $px, $top1, $px, $bot1)
                            $g.DrawString($laneNames[$rowIdx], $fChartBd, $laneBrushes[$rowIdx], ($px + 2), ($top1 + 56 + ($b * 12)))
                        }
                    } elseif ($isImp) {
                        $g.FillRectangle($laneDimBrushes[$rowIdx], $px, ($ry + 6), $barW, ($rowH - 12))
                    }
                }

                # Connect HI Limit reference & Internal/External Heat Index waveforms
                if ($prevX -ge 0) {
                    $g.DrawLine($pLimLine, $prevX, $prevLy, $px, $ly)
                }
                if ($prevX -ge 0 -and $s.DhtOk -and $prevDht) {
                    $g.DrawLine($pTemp, $prevX, $prevTy, $px, $ty)
                }
                if ($prevX -ge 0 -and $s.ExtDhtOk -and $prevExtDht) {
                    $g.DrawLine($pExtTemp, $prevX, $prevEty, $px, $ety)
                }

                # Connect ultrasonic distance waveform
                if ($prevX -ge 0) {
                    if ($s.SonicOk -and $prevOk) {
                        $g.DrawLine($pCyan, $prevX, $prevY, $px, $py)
                    } else {
                        $g.DrawLine($pDisc, $prevX, $prevY, $px, $py)
                    }
                }
                if ($s.SonicOk -and $vis.Count -lt 260) {
                    $g.FillEllipse($bCyan, ($px - 2), ($py - 2), 4, 4)
                }

                $prevX = $px; $prevY = $py; $prevOk = $s.SonicOk; $prevFall = $s.Fall; $prevHeat = $s.Heat; $prevExtHeat = $s.ExtHeat; $prevTact = $s.TactEff
                $prevTy = $ty; $prevLy = $ly; $prevDht = $s.DhtOk; $prevEty = $ety; $prevExtDht = $s.ExtDhtOk
            }

            # Selected event marker
            if ($script:selectedEventElapsed -ge $tMin -and $script:selectedEventElapsed -le $tMax) {
                $fx = $left + [int][Math]::Round((($script:selectedEventElapsed - $tMin) / $span) * $plotW)
                $g.DrawLine($pFocus, $fx, $top1, $fx, $bot2)
            }

            # Mouse hover crosshair & closest sample readout
            if ($script:hoverX -ge $left -and $script:hoverX -le $right -and $vis.Count -gt 0) {
                $targetT = $tMin + (($script:hoverX - $left) / [double]$plotW) * $span
                $best = $vis[0]
                $bestDiff = [Math]::Abs($best.Elapsed - $targetT)
                foreach ($s in $vis) {
                    $df = [Math]::Abs($s.Elapsed - $targetT)
                    if ($df -lt $bestDiff) { $best = $s; $bestDiff = $df }
                }
                $hx = $left + [int][Math]::Round((($best.Elapsed - $tMin) / $span) * $plotW)
                $g.DrawLine($pHover, $hx, $top1, $hx, $bot2)
                $tTxt = Get-TactLabel $best.TactEff
                $fTxt = if ($best.Fall) { '낙하!' } else { '대기' }
                $bInHi = if ($best.ContainsKey('InHiNum')) { $best.InHiNum } else { $best.TempNum }
                $bOutHi = if ($best.ContainsKey('OutHiNum')) { $best.OutHiNum } else { $best.ExtTempNum }
                $bLim = if ($best.ContainsKey('LimitNum')) { $best.LimitNum } else { [double]$numAbsHiThr.Value }
                $hTxt = if ($best.DhtOk) { "{0:F1}°C({1:F0}°C/{2:F0}%){3}" -f $bInHi, $best.TempNum, $best.HumNum, $(if ($best.Heat) { '!' } else { '' }) } else { '대기' }
                $eTxt = if ($best.ExtDhtOk) { "{0:F1}°C(기준{1:F1})" -f $bOutHi, $bLim } else { "대기(기준{0:F1})" -f $bLim }
                $connTxt = if ($best.SonicOk) { "$($best.Dist)cm" } else { '미연결' }
                $lblGraphHover.Text = ("[{0:F1}s] 거리:{1} | 내HI:{2} | 외HI:{3} | 낙하:{4} | 택트:{5}" -f $best.Elapsed, $connTxt, $hTxt, $eTxt, $fTxt, $tTxt)
            }
        }
    } finally {
        $g.Dispose()
        foreach ($o in $objs) { try { $o.Dispose() } catch {} }
    }

    $oldImg = $picGraph.Image
    $picGraph.Image = $bmp
    if ($oldImg -ne $null) { $oldImg.Dispose() }
}

function Save-TelemetryCsv {
    if ($script:recSamples.Count -eq 0) {
        [System.Windows.Forms.MessageBox]::Show('저장할 센서 기록이 아직 없습니다.', 'SmartHelmet') | Out-Null
        return
    }
    $sfd = New-Object System.Windows.Forms.SaveFileDialog
    $sfd.InitialDirectory = $script:logDir
    $sfd.Filter = 'CSV 파일 (*.csv)|*.csv'
    $sfd.FileName = "SmartHelmet_Log_$(Get-Date -Format 'yyyyMMdd_HHmmss').csv"
    if ($sfd.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
        $sb = New-Object System.Text.StringBuilder
        [void]$sb.AppendLine($script:csvHeader)
        foreach ($s in $script:recSamples) {
            $tLbl = Get-TactLabel $s.TactEff
            [void]$sb.AppendFormat("{0},{1:F2},{2},{3},{4},{5},{6},{7},{8},{9},{10},{11},{12},{13},{14},{15},{16},{17},{18}`r`n", `
                $s.FullTs, $s.Elapsed, $s.Dist, $s.EchoUs, ([int]$s.SonicOk), ([int]$s.Fall), ([int]$s.Heat), ([int]$s.ExtHeat), $s.ImpDir, $s.TactEff, $tLbl, $s.TempC, $s.HumPct, $s.InHiC, $s.ExtTempC, $s.ExtHumPct, $s.OutHiC, $s.LimitC, $s.Note)
        }
        [System.IO.File]::WriteAllText($sfd.FileName, $sb.ToString(), (New-Object System.Text.UTF8Encoding($true)))
        $lblGraphHover.Text = "저장 완료: $(Split-Path $sfd.FileName -Leaf) ($($script:recSamples.Count)건)"
    }
}

function Load-TelemetryCsv {
    $ofd = New-Object System.Windows.Forms.OpenFileDialog
    $ofd.InitialDirectory = $script:logDir
    $ofd.Filter = 'CSV 파일 (*.csv)|*.csv'
    if ($ofd.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return }

    $lines = Get-Content -Path $ofd.FileName -Encoding UTF8
    if ($lines.Count -le 1) { return }

    $hasHeatCol = ($lines[0] -match 'HeatTrigger')
    $hasExtHeatCol = ($lines[0] -match 'ExtHeatTrigger')
    $hasHiCol = ($lines[0] -match 'InHiC')
    $script:isRecording = $false
    $btnRecToggle.Text = '⏸ 불러온 기록'
    $btnRecToggle.BackColor = $cAmber
    $script:recSamples.Clear()
    $script:recEvents.Clear()
    $lvEvents.Items.Clear()
    $script:fallCount = 0
    $script:heatEvtCount = 0
    $script:tactEvtCount = 0
    $prevF = $false; $prevH = $false; $prevEH = $false; $prevT = 0

    for ($i = 1; $i -lt $lines.Count; $i++) {
        $cols = $lines[$i].Split(',')
        if ($cols.Count -lt 11) { continue }
        [double]$el = 0; [int]$d = 300; [long]$ec = 0; [int]$sc = 0; [int]$fl = 0; [int]$ht = 0; [int]$eht = 0; [int]$im = 0; [int]$tm = 0
        [void][double]::TryParse($cols[1], [ref]$el)
        [void][int]::TryParse($cols[2], [ref]$d)
        [void][long]::TryParse($cols[3], [ref]$ec)
        [void][int]::TryParse($cols[4], [ref]$sc)
        [void][int]::TryParse($cols[5], [ref]$fl)
        $off = if ($hasExtHeatCol -and $cols.Count -ge 15) { 2 } elseif ($hasHeatCol -and $cols.Count -ge 12) { 1 } else { 0 }
        if ($off -ge 1) { [void][int]::TryParse($cols[6], [ref]$ht) }
        if ($off -eq 2) { [void][int]::TryParse($cols[7], [ref]$eht) }
        [void][int]::TryParse($cols[6 + $off], [ref]$im)
        [void][int]::TryParse($cols[7 + $off], [ref]$tm)
        $tStrC = $cols[9 + $off]
        $hStrC = $cols[10 + $off]
        $inHiC = ''
        $etStrC = ''; $ehStrC = ''; $outHiC = ''; $limC = ''
        if ($hasHiCol -and $cols.Count -ge 19) {
            $inHiC = $cols[13]; $etStrC = $cols[14]; $ehStrC = $cols[15]; $outHiC = $cols[16]; $limC = $cols[17]
        } elseif ($off -eq 2 -and $cols.Count -ge 15) {
            $etStrC = $cols[13]; $ehStrC = $cols[14]
        }
        [double]$tNum = 0; [double]$hNum = 0; [double]$etNum = 0; [double]$ehNum = 0
        $dhtOk = [double]::TryParse($tStrC, [ref]$tNum) -and [double]::TryParse($hStrC, [ref]$hNum)
        $extDhtOk = [double]::TryParse($etStrC, [ref]$etNum) -and [double]::TryParse($ehStrC, [ref]$ehNum)
        [double]$inHiNum = if ($dhtOk) { (Get-HeatIndex10 ([int][Math]::Round($tNum * 10)) ([int][Math]::Round($hNum * 10))) / 10.0 } else { 0.0 }
        [double]$outHiNum = if ($extDhtOk) { (Get-HeatIndex10 ([int][Math]::Round($etNum * 10)) ([int][Math]::Round($ehNum * 10))) / 10.0 } else { 0.0 }
        if ($inHiC) { [void][double]::TryParse($inHiC, [ref]$inHiNum) }
        if ($outHiC) { [void][double]::TryParse($outHiC, [ref]$outHiNum) }
        [double]$limNum = [double]$numAbsHiThr.Value
        if ($limC) { [void][double]::TryParse($limC, [ref]$limNum) }

        $tsShort = if ($cols[0].Length -ge 19) { $cols[0].Substring(11, 10) } else { $cols[0] }
        $thDisp = if ($dhtOk) { "내HI:{0:F1}°C" -f $inHiNum } else { 'DHT 대기' }
        if ($extDhtOk) { $thDisp = "$thDisp · 외HI:{0:F1}°C" -f $outHiNum }
        $noteIdx = if ($hasHiCol) { 18 } elseif ($off -eq 2) { 15 } else { 11 + $off }
        $noteTxt = if ($cols.Count -gt $noteIdx) { $cols[$noteIdx] } else { '' }
        $fBool = ($fl -ne 0); $hBool = ($ht -ne 0); $ehBool = ($eht -ne 0)

        $sample = @{
            TimeStr = $tsShort; FullTs = $cols[0]; Elapsed = $el; Dist = $d; EchoUs = $ec; SonicOk = ($sc -ne 0)
            Fall = $fBool; Heat = $hBool; ExtHeat = $ehBool; DhtOk = $dhtOk; ExtDhtOk = $extDhtOk
            TempNum = $tNum; HumNum = $hNum; InHiNum = $inHiNum; ExtTempNum = $etNum; ExtHumNum = $ehNum; OutHiNum = $outHiNum; LimitNum = $limNum
            ImpDir = $im; TactEff = $tm; TempC = $tStrC; HumPct = $hStrC; InHiC = ("{0:F1}" -f $inHiNum)
            ExtTempC = $etStrC; ExtHumPct = $ehStrC; OutHiC = ("{0:F1}" -f $outHiNum); LimitC = ("{0:F1}" -f $limNum); Note = $noteTxt
        }
        [void]$script:recSamples.Add($sample)

        if ($fBool -and (-not $prevF)) {
            $script:fallCount++
            $ev = @{ TimeStr = $tsShort; Elapsed = $el; Kind = '⚠ 낙하물 트리거'; Detail = "거리 ${d}cm"; Dist = $d; EchoUs = $ec; TempHum = $thDisp; Note = 'CSV 로드' }
            [void]$script:recEvents.Add($ev)
            Add-EventListViewItem $ev
        }
        if ($hBool -and (-not $prevH)) {
            $script:heatEvtCount++
            $ev = @{ TimeStr = $tsShort; Elapsed = $el; Kind = '🔥 내부 온습도(A0)'; Detail = $thDisp; Dist = $d; EchoUs = $ec; TempHum = $thDisp; Note = 'CSV 로드' }
            [void]$script:recEvents.Add($ev)
            Add-EventListViewItem $ev
        }
        if ($ehBool -and (-not $prevEH)) {
            $script:heatEvtCount++
            $ev = @{ TimeStr = $tsShort; Elapsed = $el; Kind = '🔥 외부 온습도(PF1)'; Detail = ("외부 {0:F1}°C/{1:F0}%" -f $etNum, $ehNum); Dist = $d; EchoUs = $ec; TempHum = $thDisp; Note = 'CSV 로드' }
            [void]$script:recEvents.Add($ev)
            Add-EventListViewItem $ev
        }
        $tactNamesLong = @('북(앞·D6)', '남(뒤·D7)', '동(우·D8)', '서(좌·D9)', '위(정수리·D10)')
        for ($b = 0; $b -lt 5; $b++) {
            if ((($tm -band (1 -shl $b)) -ne 0) -and (($prevT -band (1 -shl $b)) -eq 0)) {
                $script:tactEvtCount++
                $ev = @{ TimeStr = $tsShort; Elapsed = $el; Kind = '🔘 택트 충격 감지'; Detail = $tactNamesLong[$b]; Dist = $d; EchoUs = $ec; TempHum = $thDisp; Note = 'CSV 로드' }
                [void]$script:recEvents.Add($ev)
                Add-EventListViewItem $ev
            }
        }
        $prevF = $fBool; $prevH = $hBool; $prevEH = $ehBool; $prevT = $tm
    }
    $cmbWindow.SelectedIndex = 3
    $script:followLatest = $true
    $script:selectedEventElapsed = -1.0
    Update-GraphScrollbar
    Update-GraphStatsUI
    Render-TelemetryGraph
    $lblGraphHover.Text = "불러오기 완료: $(Split-Path $ofd.FileName -Leaf) ($($script:recSamples.Count)건)"
}

function Clear-TelemetryHistory {
    $script:recStart = Get-Date
    $script:recSamples.Clear()
    $script:recEvents.Clear()
    $lvEvents.Items.Clear()
    $script:fallCount = 0
    $script:heatEvtCount = 0
    $script:tactEvtCount = 0
    $script:prevFallActive = $false
    $script:prevHeatActive = $false
    $script:prevExtHeatActive = $false
    $script:prevTactEff = 0
    $script:prevImpDir = 0
    $script:selectedEventElapsed = -1.0
    $script:followLatest = $true
    Update-GraphScrollbar
    Update-GraphStatsUI
    Render-TelemetryGraph
}

function Refresh-PortList {
    $prev = [string]$cmbPort.SelectedItem
    $cmbPort.Items.Clear()
    $ports = [System.IO.Ports.SerialPort]::GetPortNames() | Sort-Object
    foreach ($p in $ports) { [void]$cmbPort.Items.Add($p) }
    if ($prev -and $cmbPort.Items.Contains($prev)) {
        $cmbPort.SelectedItem = $prev
    } elseif ($cmbPort.Items.Contains('COM4')) {
        $cmbPort.SelectedItem = 'COM4'
    } elseif ($cmbPort.Items.Count -gt 0) {
        $cmbPort.SelectedIndex = ($cmbPort.Items.Count - 1)
    }
}

function Close-TesterSerial {
    if ($script:sp -ne $null) {
        try { if ($script:sp.IsOpen) { $script:sp.Close() } } catch {}
        try { $script:sp.Dispose() } catch {}
        $script:sp = $null
    }
    $script:rxBuf = ''
    $btnConnect.Text = '연결'
    $btnConnect.BackColor = $cGreen
    $cmbPort.Enabled = $true
    $lblRxStatus.Text = '연결 해제됨'
    $lblRxStatus.ForeColor = $cMuted
}

function Open-TesterSerial {
    Close-TesterSerial
    $portName = [string]$cmbPort.SelectedItem
    if ([string]::IsNullOrWhiteSpace($portName)) {
        $lblRxStatus.Text = '포트 없음'
        $lblRxStatus.ForeColor = $cRedHi
        return
    }
    try {
        $port = New-Object System.IO.Ports.SerialPort $portName, 9600, 'None', 8, 'One'
        $port.DtrEnable = $false
        $port.RtsEnable = $false
        $port.ReadTimeout = 100
        $port.Open()
        $script:sp = $port
        $btnConnect.Text = '연결 해제 (업로드용)'
        $btnConnect.BackColor = $cBlue
        $cmbPort.Enabled = $false
        $lblRxStatus.Text = "$portName 연결됨 · 수신 중"
        $lblRxStatus.ForeColor = $cGreenHi
    } catch {
        $lblRxStatus.Text = "$portName 열기 실패 (점유 중)"
        $lblRxStatus.ForeColor = $cRedHi
        $bannerPanel.BackColor = $cAmber
        $lblBanner.Text = "$portName 포트를 열 수 없음 — Arduino IDE 시리얼 모니터를 닫고 [연결] 클릭"
    }
}

function Send-SerialCmd([string]$cmdChar) {
    if ($script:sp -eq $null -or -not $script:sp.IsOpen) {
        $bannerPanel.BackColor = $cAmber
        $lblBanner.Text = '먼저 COM4에 연결된 상태인지 확인하세요!'
        return
    }
    try {
        $script:sp.Write($cmdChar)
    } catch {}
}

function Update-IspWarningBadge {
    try {
        $isp = Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'AVRISP|Atmel-ICE|USBasp|JTAG' }
        if ($isp) {
            $lblIspBadge.Text = '⚠ AVRISP mkII 꽂힘 (통신시 분리!)'
            $lblIspBadge.BackColor = $cAmber
            $lblIspBadge.ForeColor = $cText
        } else {
            $lblIspBadge.Text = '✓ ISP 케이블 분리됨 (UART 안전)'
            $lblIspBadge.BackColor = $cGreen
            $lblIspBadge.ForeColor = $cText
        }
    } catch {}
}

function Refresh-OverallBanner {
    if ($script:lastDiagState -eq $null) { return }
    $st = $script:lastDiagState
    $issues = New-Object System.Collections.Generic.List[string]
    if (-not $st.DhtOk) { [void]$issues.Add('DHT11(A0) 미응답') }
    if (-not $st.SonicOk) { [void]$issues.Add('초음파(D2/D3) 미연결') }
    foreach ($td in $tactDefs) {
        if ($script:tactState[$td.Bit].Stuck) {
            [void]$issues.Add("$($td.Pin)($($td.Name)) 고착/90°오결선 의심")
        }
    }

    if ($issues.Count -eq 0) {
        $bannerPanel.BackColor = $cGreen
        $lblBanner.Text = '핵심 헬멧 센서(DHT11 · 초음파 · 5택트 고착없음) 정상! 아래 ④·⑥ 체크 후 전체 완료'
    } else {
        $bannerPanel.BackColor = $cRed
        $lblBanner.Text = '미연결 / 점검 필요: [' + ($issues -join '] [') + ']'
    }
}

function Process-Line([string]$rawLine) {
    $line = $rawLine.Trim()
    if ([string]::IsNullOrEmpty($line)) { return }

    if ($line.StartsWith('#D,')) {
        $p = $line.Substring(3).Split(',')
        if ($p.Count -lt 10) { return }
        [int]$mask = 0; [long]$echoUs = 0; [int]$dhtOk = 0; [int]$t10 = 0; [int]$h10 = 0
        [int]$mqAdc = 0; [int]$kyAdc = 0; [int]$ledOut = 0; [int]$buzOut = 0; [int]$tAct = 0
        if (-not [int]::TryParse($p[0], [ref]$mask)) { return }
        if (-not [long]::TryParse($p[1], [ref]$echoUs)) { return }
        if (-not [int]::TryParse($p[2], [ref]$dhtOk)) { return }
        if (-not [int]::TryParse($p[3], [ref]$t10)) { return }
        if (-not [int]::TryParse($p[4], [ref]$h10)) { return }
        if (-not [int]::TryParse($p[5], [ref]$mqAdc)) { return }
        if (-not [int]::TryParse($p[6], [ref]$kyAdc)) { return }
        if (-not [int]::TryParse($p[7], [ref]$ledOut)) { return }
        if (-not [int]::TryParse($p[8], [ref]$buzOut)) { return }
        [void][int]::TryParse($p[9], [ref]$tAct)

        $nowDt = Get-Date
        $script:lastDiagAt = $nowDt
        $script:pktCount++
        $script:latestEchoUs = $echoUs
        $script:latestTactMask = $mask
        $script:pendingTactBits = ($script:pendingTactBits -bor $mask)
        $lblRxStatus.Text = ("{0} 수신 양호 · {1}회 ({2})" -f $script:sp.PortName, $script:pktCount, $nowDt.ToString('HH:mm:ss'))

        # 1. Internal DHT11 (Uno A0) -> heatIndexTable
        if ($dhtOk -eq 1) {
            $inHi10 = Get-HeatIndex10 $t10 $h10
            $script:latestInHi10 = $inHi10
            $badgeDht.Text = '✓ A0 정상 OK'
            $badgeDht.BackColor = $cGreen
            $lblDhtVal.Text = ("내HI:{0:F1}°C ({1:F1}°C/{2:F0}%)" -f ($inHi10 / 10.0), ($t10 / 10.0), ($h10 / 10.0))
            $lblDhtVal.ForeColor = $cGreenHi
        } else {
            $badgeDht.Text = '✕ A0 미응답'
            $badgeDht.BackColor = $cRed
            $lblDhtVal.Text = '내HI: 데이터 없음'
            $lblDhtVal.ForeColor = $cRedHi
        }

        # 2. Ultrasonic HC-SR04
        if ($echoUs -gt 0) {
            $tempC = if ($dhtOk -eq 1) { $t10 / 10.0 } else { 20.0 }
            $distCm = [Math]::Round(($echoUs * ((331.3 + 0.606 * $tempC) / 10000.0)) * 0.5, 1)
            $badgeSonic.Text = '✓ 연결 정상 OK'
            $badgeSonic.BackColor = $cGreen
            $lblSonicVal.Text = ("{0:F1} cm  (에코: {1} μs)" -f $distCm, $echoUs)
            $lblSonicVal.ForeColor = $cGreenHi
            $lblSonicHint.Text = 'TRIG(D2)·ECHO(D3) 정상 동작! 손으로 센서를 가리면 cm가 줄어듭니다.'
            $lblSonicHint.ForeColor = $cGreenHi
        } else {
            $badgeSonic.Text = '✕ 미연결 / 에코없음'
            $badgeSonic.BackColor = $cRed
            $lblSonicVal.Text = '0 μs (응답 신호 없음)'
            $lblSonicVal.ForeColor = $cRedHi
            $lblSonicHint.Text = '해결: VCC→5V, TRIG→D2, ECHO→D3, GND→GND 네 가닥이 빠지거나 바뀌지 않았는지 확인!'
            $lblSonicHint.ForeColor = $cAmberHi
        }

        # 3. 5-Way Tactile Switches
        $verifiedCount = 0
        foreach ($td in $tactDefs) {
            $b = $td.Bit
            $isLow = (($mask -band (1 -shl $b)) -ne 0)
            $st = $script:tactState[$b]
            if ($isLow) {
                if ($st.LowSince -eq $null) { $st.LowSince = $nowDt }
                $heldSec = ($nowDt - $st.LowSince).TotalSeconds
                $st.WasLow = $true
                if ($heldSec -ge 2.5) {
                    $st.Stuck = $true
                    $st.Verified = $false
                    $script:tactTiles[$b].BackColor = $cRed
                    $script:tactTiles[$b].Text = "$($td.Pin) $($td.Name)`r`n고착/90°오결선!"
                } else {
                    $st.Stuck = $false
                    $script:tactTiles[$b].BackColor = $cBlue
                    $script:tactTiles[$b].Text = "$($td.Pin) $($td.Name)`r`n지금 눌림!"
                }
            } else {
                if ($st.WasLow -and -not $st.Stuck) {
                    $st.Verified = $true
                }
                $st.LowSince = $null
                $st.WasLow = $false
                $st.Stuck = $false
                if ($st.Verified) {
                    $verifiedCount++
                    $script:tactTiles[$b].BackColor = $cGreen
                    $script:tactTiles[$b].Text = "$($td.Pin) $($td.Name)`r`n✓ 정상확인"
                } else {
                    $script:tactTiles[$b].BackColor = $cInner
                    $script:tactTiles[$b].Text = "$($td.Pin) $($td.Name)`r`n눌러보기"
                }
            }
        }
        $badgeTact.Text = "$verifiedCount / 5 확인됨"
        $badgeTact.BackColor = if ($verifiedCount -eq 5) { $cGreen } else { $cInner }

        # 5. Analog MQ-2 & KY-037
        $v1 = $mqAdc * 5.0 / 1023.0
        $v2 = $kyAdc * 5.0 / 1023.0
        $lblAnalogVal.Text = ("A1(MQ-2): {0,4} ({1:F2}V)    |    A2(KY-037): {2,4} ({3:F2}V)" -f $mqAdc, $v1, $kyAdc, $v2)

        # 6. Link Badge
        $badgeLink.Text = '✓ Uno TX 송신 중'
        $badgeLink.BackColor = $cGreen

        $script:lastDiagState = @{
            DhtOk = ($dhtOk -eq 1)
            SonicOk = ($echoUs -gt 0)
        }
        Refresh-OverallBanner
    }

    if ($line.StartsWith('#M,')) {
        $mp = $line.Substring(3).Split(',')
        if ($mp.Count -ge 6) {
            [int]$mLink = 0; [int]$mVal = 0; [int]$mT = 250; [int]$mH = 600; [int]$mHi = 250; [int]$mReas = 0
            if ([int]::TryParse($mp[0], [ref]$mLink) -and
                [int]::TryParse($mp[1], [ref]$mVal) -and
                [int]::TryParse($mp[2], [ref]$mT) -and
                [int]::TryParse($mp[3], [ref]$mH) -and
                [int]::TryParse($mp[4], [ref]$mHi) -and
                [int]::TryParse($mp[5], [ref]$mReas))
            {
                $script:latestExtLink = $mLink
                $script:latestExtValid = $mVal
                $script:latestExtTemp10 = $mT
                $script:latestExtHum10 = $mH
                $script:latestAtmegaReason = $mReas
                if ($mLink -eq 1 -and $mVal -eq 1) {
                    $outHi10 = Get-HeatIndex10 $mT $mH
                    $dHi = ($script:latestInHi10 - $outHi10) / 10.0
                    $badgeExtDht.Text = if ($mReas -eq 2) { '🔥 PF1 테스트!' } else { '✓ PF1 정상' }
                    $badgeExtDht.BackColor = if ($mReas -eq 2) { $cAmber } else { $cGreen }
                    $lblExtDhtVal.Text = ("외HI:{0:F1}°C (Δ{1:+0.0;-0.0;0.0}°C)" -f ($outHi10 / 10.0), $dHi)
                    $lblExtDhtVal.ForeColor = if ($mReas -eq 2) { $cAmberHi } else { $cGreenHi }
                } elseif ($mLink -eq 1) {
                    $badgeExtDht.Text = '✕ PF1 미응답'
                    $badgeExtDht.BackColor = $cRed
                    $lblExtDhtVal.Text = '외HI: J14 PF1 확인'
                    $lblExtDhtVal.ForeColor = $cRedHi
                } else {
                    $badgeExtDht.Text = 'PE1→D4 대기'
                    $badgeExtDht.BackColor = $cInner
                    $lblExtDhtVal.Text = '외HI: PE1→D4 연결시표시'
                    $lblExtDhtVal.ForeColor = $cMuted
                }
            }
        }
    }

    if ($line.StartsWith('@')) {
        $ap = $line.Substring(1).Split(',')
        if ($ap.Count -ge 7) {
            [int]$aT = 250; [int]$aH = 600; [int]$aImp = 0; [int]$aVal = 0; [int]$aFall = 0; [int]$aDist = 300; [int]$aGas = 45
            if ([int]::TryParse($ap[0], [ref]$aT) -and
                [int]::TryParse($ap[1], [ref]$aH) -and
                [int]::TryParse($ap[2], [ref]$aImp) -and
                [int]::TryParse($ap[3], [ref]$aVal) -and
                [int]::TryParse($ap[4], [ref]$aFall) -and
                [int]::TryParse($ap[5], [ref]$aDist) -and
                [int]::TryParse($ap[6], [ref]$aGas))
            {
                $script:lastMirrorPacket = @{
                    T = $aT; H = $aH; Imp = $aImp; Val = $aVal; Fall = $aFall; Dist = $aDist; Gas = $aGas
                }
                Record-TelemetrySample $aT $aH $aImp $aVal $aFall $aDist $aGas
                Render-AtmegaMirror
            }
        }
    }

    if ($line.StartsWith('@') -or $line.StartsWith('#D,')) {
        $ts = Get-Date -Format 'HH:mm:ss'
        $script:logQueue.Enqueue("[$ts] $line")
        while ($script:logQueue.Count -gt 6) { [void]$script:logQueue.Dequeue() }
        $txtLog.Text = ($script:logQueue.ToArray() -join "`r`n")
        $txtLog.SelectionStart = $txtLog.TextLength
        $txtLog.ScrollToCaret()
    }
}

# Button handlers
$btnRefresh.Add_Click({ Refresh-PortList })
$btnConnect.Add_Click({
    if ($script:sp -ne $null -and $script:sp.IsOpen) { Close-TesterSerial } else { Open-TesterSerial }
})
$btnReset.Add_Click({
    foreach ($td in $tactDefs) {
        $b = $td.Bit
        $script:tactState[$b] = @{ LowSince = $null; Verified = $false; WasLow = $false; Stuck = $false }
        $script:tactTiles[$b].BackColor = $cInner
        $script:tactTiles[$b].Text = "$($td.Pin) $($td.Name)`r`n눌러보기"
    }
    $badgeTact.Text = '0 / 5 확인됨'
    $badgeTact.BackColor = $cInner
    $chkLedOk.Checked = $false
    $chkBuzOk.Checked = $false
    Refresh-OverallBanner
})
$btnTestLed.Add_Click({ Send-SerialCmd 'L' })
$btnTestBuzDc.Add_Click({ Send-SerialCmd 'I' })
$btnTestBuzTone.Add_Click({ Send-SerialCmd 'F' })
$btnTestBuzHeat.Add_Click({ Send-SerialCmd 'H' })
$btnTestStop.Add_Click({ Send-SerialCmd 'S' })
$btnTestIntHeat.Add_Click({ Send-SerialCmd 'H' })
$btnTestExtHeat.Add_Click({ Send-SerialCmd 'E' })

function Render-AtmegaMirror {
    $mp = $script:lastMirrorPacket
    $w2 = "{0:D2}" -f $script:activeWorker
    $wBit = $script:activeWorker - 1
    $altPhase = (([Math]::Floor(([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()) / 1800)) % 2) -eq 0

    if ($mp -eq $null) {
        foreach ($mld in $mirrorLedDefs) {
            $ctrl = $script:mirrorLedCtrls[$mld.Id]
            $ctrl.Text = if ($script:mirrorLedMode -eq 'worker') { $mld.WorkerTxt } else { $mld.ChTxt }
            $on = if ($script:mirrorLedMode -eq 'worker') { $mld.Id -eq $wBit } else { $mld.Id -eq 7 }
            $ctrl.BackColor = if ($on) { $cLedOn } else { $cLedOff }
            $ctrl.ForeColor = if ($on) { [System.Drawing.Color]::FromArgb(2, 6, 23) } else { $cMuted }
        }
        return
    }

    $aT = $mp.T; $aH = $mp.H; $aImp = $mp.Imp; $aVal = $mp.Val; $aFall = $mp.Fall; $aDist = $mp.Dist; $aGas = $mp.Gas
    $dClamp = [Math]::Max(0, [Math]::Min(999, $aDist))
    $d3 = "{0:D3}" -f $dClamp
    $isHazard = ($aImp -ge 1 -and $aImp -le 5) -or ($aFall -ne 0) -or ($aGas -ge 300) -or ($aVal -eq 1 -and $aT -ge 350)

    foreach ($mld in $mirrorLedDefs) {
        $cid = $mld.Id
        $ctrl = $script:mirrorLedCtrls[$cid]
        $ctrl.Text = if ($script:mirrorLedMode -eq 'worker') { $mld.WorkerTxt } else { $mld.ChTxt }
        $on = $false
        $useAlert = $false
        if ($script:mirrorLedMode -eq 'worker') {
            if ($cid -eq $wBit) {
                if ($isHazard) {
                    $on = $script:mirrorBlinkOn
                    $useAlert = $true
                } else {
                    $on = $true
                }
            }
        } else {
            if ($cid -eq 7) { $on = $true }
            elseif ($cid -le 4 -and $aImp -eq ($cid + 1)) { $on = $script:mirrorBlinkOn; $useAlert = $true }
            elseif ($cid -eq 5 -and $aFall -ne 0) { $on = $script:mirrorBlinkOn; $useAlert = $true }
            elseif ($cid -eq 6 -and ($aGas -ge 300 -or ($aVal -eq 1 -and $aT -ge 350))) { $on = $script:mirrorBlinkOn; $useAlert = $true }
        }

        $ctrl.BackColor = if ($on) { if ($useAlert) { $cLedAlert } else { $cLedOn } } else { $cLedOff }
        $ctrl.ForeColor = if ($on) { [System.Drawing.Color]::FromArgb(2, 6, 23) } else { $cMuted }
    }

    if ($aImp -ge 1 -and $aImp -le 5) {
        $hdrs = @('DIR:CHK', 'DIR:N  ', 'DIR:S  ', 'DIR:E  ', 'DIR:W  ', 'DIR:TOP')
        $nms  = @('IMPACT   SIREN! ', 'NORTH(D6) SIREN!', 'SOUTH(D7) SIREN!', 'EAST(D8)  SIREN!', 'WEST(D9)  SIREN!', 'CROWN(D10) SIREN')
        $fChs = @('0.119', 'n.119', 'S.119', 'E.119', 'U.119', 't.119')
        if ($aFall -ne 0) {
            $dc = @('?', 'N', 'S', 'E', 'W', 'T')[$aImp]
            $lblMirrorLcd1.Text = "W${w2}:119! $dc+FALL "
            $lblMirrorLcd2.Text = "DIST:${d3}cm SIREN"
        } else {
            $lblMirrorLcd1.Text = "W${w2}:119! $($hdrs[$aImp])"
            $lblMirrorLcd2.Text = $nms[$aImp]
        }
        if ($altPhase) {
            $lblMirrorFnd.Text = "${w2}.E1"
            $lblMirrorFndSub.Text = "W${w2} 119 충격 경보"
        } else {
            $lblMirrorFnd.Text = $fChs[$aImp]
            $lblMirrorFndSub.Text = '충격 방향 + 119'
        }
    } elseif ($aFall -ne 0) {
        $lblMirrorLcd1.Text = "W${w2}:FALL! ${d3}cm "
        $lblMirrorLcd2.Text = 'TOP US1!  ALARM!'
        if ($altPhase) {
            $lblMirrorFnd.Text = "${w2}.F1"
            $lblMirrorFndSub.Text = "W${w2} 낙하물 경보"
        } else {
            $lblMirrorFnd.Text = "F.$d3"
            $lblMirrorFndSub.Text = "상단 거리 ${dClamp}cm"
        }
    } elseif ($aGas -ge 300) {
        $lblMirrorLcd1.Text = ("W{0}:GAS!  {1:D3}ppm" -f $w2, [Math]::Min(999, $aGas))
        $lblMirrorLcd2.Text = 'MQ-2 LEAK EVAC! '
        $lblMirrorFnd.Text = if ($altPhase) { "${w2}.g1" } else { "g{0:D3}" -f [Math]::Min(999, $aGas) }
        $lblMirrorFndSub.Text = "W${w2} 유해가스(ppm)"
    } elseif ($aVal -eq 1 -and $aT -ge 350) {
        $tC = $aT / 10.0
        $lblMirrorLcd1.Text = ("W{0}:HEAT! IN:{1:F1}" -f $w2, $tC)
        $lblMirrorLcd2.Text = ("HUM:{0:F0}% LIM+3.0C" -f ($aH / 10.0))
        $lblMirrorFnd.Text = if ($altPhase) { "${w2}.H1" } else { "H{0:F1}" -f $tC }
        $lblMirrorFndSub.Text = "W${w2} 두부 고온(°C)"
    } elseif ($aVal -eq 0) {
        $lblMirrorLcd1.Text = "W${w2}:NO DHT A0   "
        $lblMirrorLcd2.Text = "UART OK D:${d3}cm"
        if ($altPhase) {
            $lblMirrorFnd.Text = "${w2}.00"
            $lblMirrorFndSub.Text = "W${w2} 연결 · DHT미응답"
        } else {
            $lblMirrorFnd.Text = "C$d3"
            $lblMirrorFndSub.Text = "상단 거리 ${dClamp}cm"
        }
    } else {
        $lblMirrorLcd1.Text = "W${w2}:SAFE D:${d3}cm"
        $lblMirrorLcd2.Text = ("IN:{0:F1}C H:{1:F0}%" -f ($aT / 10.0), ($aH / 10.0))
        if ($altPhase) {
            $lblMirrorFnd.Text = "${w2}.00"
            $lblMirrorFndSub.Text = "W${w2} 단독 · 경보 0건"
        } else {
            $lblMirrorFnd.Text = "C$d3"
            $lblMirrorFndSub.Text = "상단 거리 ${dClamp}cm"
        }
    }
}

$btnMirrorMode.Add_Click({
    if ($script:mirrorLedMode -eq 'worker') {
        $script:mirrorLedMode = 'channel'
        $btnMirrorMode.Text = 'LED: 8채널 직관'
        $btnMirrorMode.BackColor = $cBlue
    } else {
        $script:mirrorLedMode = 'worker'
        $btnMirrorMode.Text = 'LED: W3(작업자)'
        $btnMirrorMode.BackColor = $cGreen
    }
    Render-AtmegaMirror
})

$btnToggleView.Add_Click({
    $showGraph = -not $viewGraph.Visible
    $viewGraph.Visible = $showGraph
    $viewDiag.Visible = -not $showGraph
    Update-GraphStatsUI
    if ($showGraph) {
        Update-GraphScrollbar
        Render-TelemetryGraph
    }
})

$btnRecToggle.Add_Click({
    $script:isRecording = -not $script:isRecording
    if ($script:isRecording) {
        $script:prevFallActive = $false
        $script:prevHeatActive = $false
        $script:prevExtHeatActive = $false
        $script:prevTactEff = 0
        $script:prevImpDir = 0
        $btnRecToggle.Text = '● 기록 중'
        $btnRecToggle.BackColor = $cRed
    } else {
        $btnRecToggle.Text = '⏸ 일시정지'
        $btnRecToggle.BackColor = $cAmber
    }
})

$numDiffThr.Add_ValueChanged({
    $script:prevHeatActive = $false
    $script:prevExtHeatActive = $false
    if ($viewGraph.Visible) { Render-TelemetryGraph }
})
$numAbsHiThr.Add_ValueChanged({
    $script:prevHeatActive = $false
    $script:prevExtHeatActive = $false
    if ($viewGraph.Visible) { Render-TelemetryGraph }
})

$cmbWindow.Add_SelectedIndexChanged({
    $script:followLatest = $true
    Update-GraphScrollbar
    Render-TelemetryGraph
})

$scrollGraph.Add_Scroll({
    if ($script:suppressScroll) { return }
    $maxStart = $scrollGraph.Maximum - $scrollGraph.LargeChange + 1
    $script:followLatest = ($scrollGraph.Value -ge $maxStart)
    Render-TelemetryGraph
})

$btnSaveCsv.Add_Click({ Save-TelemetryCsv })
$btnLoadCsv.Add_Click({ Load-TelemetryCsv })
$btnOpenLogDir.Add_Click({ Start-Process explorer.exe $script:logDir })
$btnClearGraph.Add_Click({ Clear-TelemetryHistory })

$picGraph.Add_MouseMove({
    param($s, $e)
    $script:hoverX = $e.X
    if ($viewGraph.Visible) { Render-TelemetryGraph }
})

$picGraph.Add_MouseLeave({
    $script:hoverX = -1
    if ($viewGraph.Visible) {
        $lblGraphHover.Text = '그래프 위에 마우스를 올리면 시점별 거리(cm)·에코(μs)·트리거 상태를 확인할 수 있습니다.'
        Render-TelemetryGraph
    }
})

$lvEvents.Add_SelectedIndexChanged({
    if ($lvEvents.SelectedItems.Count -eq 0) { return }
    $evElapsed = [double]$lvEvents.SelectedItems[0].Tag
    $script:selectedEventElapsed = $evElapsed
    $winSec = Get-WindowSec
    if ($winSec -gt 0) {
        $script:followLatest = $false
        $targetStart = [Math]::Max(0.0, $evElapsed - ($winSec * 0.5))
        $script:viewStartSec = $targetStart
        Update-GraphScrollbar
    }
    Render-TelemetryGraph
})

# Timers
$graphTimer = New-Object System.Windows.Forms.Timer
$graphTimer.Interval = 200
$graphTimer.Add_Tick({
    if ($viewGraph.Visible) { Render-TelemetryGraph }
})

$mirrorTimer = New-Object System.Windows.Forms.Timer
$mirrorTimer.Interval = 240
$mirrorTimer.Add_Tick({
    $script:mirrorBlinkOn = -not $script:mirrorBlinkOn
    Render-AtmegaMirror
})

$rxTimer = New-Object System.Windows.Forms.Timer
$rxTimer.Interval = 60
$rxTimer.Add_Tick({
    if ($script:sp -eq $null -or -not $script:sp.IsOpen) { return }
    try {
        $chunk = $script:sp.ReadExisting()
        if (-not [string]::IsNullOrEmpty($chunk)) {
            $script:rxBuf += $chunk
            while ($true) {
                $idx = $script:rxBuf.IndexOf("`n")
                if ($idx -lt 0) { break }
                $one = $script:rxBuf.Substring(0, $idx)
                $script:rxBuf = $script:rxBuf.Substring($idx + 1)
                Process-Line $one
            }
        }
    } catch {
        Close-TesterSerial
    }
})

$ispTimer = New-Object System.Windows.Forms.Timer
$ispTimer.Interval = 3000
$ispTimer.Add_Tick({ Update-IspWarningBadge })

$form.Add_Shown({
    Refresh-PortList
    Update-IspWarningBadge
    Open-TesterSerial
    Render-AtmegaMirror
    Update-GraphStatsUI
    $graphTimer.Start()
    $mirrorTimer.Start()
    $rxTimer.Start()
    $ispTimer.Start()
})

$form.Add_FormClosing({
    $graphTimer.Stop()
    $mirrorTimer.Stop()
    $rxTimer.Stop()
    $ispTimer.Stop()
    $graphTimer.Dispose()
    $mirrorTimer.Dispose()
    $rxTimer.Dispose()
    $ispTimer.Dispose()
    if ($picGraph.Image -ne $null) { $picGraph.Image.Dispose() }
    Close-TesterSerial
})

[void]$form.ShowDialog()
