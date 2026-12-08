Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'

$logDir = 'C:\Users\0\.gemini\antigravity\brain\6187522b-c3d9-48bd-850f-ba475567dc00\scratch\logs'
$outDir = 'C:\Users\0\.gemini\antigravity\brain\6187522b-c3d9-48bd-850f-ba475567dc00\scratch'
$outCsv = Join-Path $outDir 'SmartHelmet_Last4Min_Data.csv'
$outPng = Join-Path $outDir 'SmartHelmet_Last4Min_Graph.png'

$latestFile = Get-ChildItem -Path $logDir -Filter '*.csv' -ErrorAction Stop |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $latestFile) {
    throw "No CSV files found in $logDir"
}

$fs = [System.IO.FileStream]::new($latestFile.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
$sr = [System.IO.StreamReader]::new($fs, [System.Text.Encoding]::UTF8)
$allLines = New-Object System.Collections.Generic.List[string]
try {
    while (-not $sr.EndOfStream) {
        $allLines.Add($sr.ReadLine())
    }
} finally {
    $sr.Close()
    $fs.Close()
}

if ($allLines.Count -lt 2) {
    throw "CSV file has insufficient rows: $($latestFile.FullName)"
}

$headerLine = $allLines[0]
$inv = [System.Globalization.CultureInfo]::InvariantCulture
$dtStyles = [System.Globalization.DateTimeStyles]::None

$parsedRows = New-Object System.Collections.Generic.List[object]
for ($i = 1; $i -lt $allLines.Count; $i++) {
    $line = $allLines[$i]
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $p = $line.Split(',')
    if ($p.Length -lt 18) { continue }
    $ts = [DateTime]::MinValue
    $ok = [DateTime]::TryParseExact($p[0].Trim(), 'yyyy-MM-dd HH:mm:ss.fff', $inv, $dtStyles, [ref]$ts)
    if (-not $ok) {
        $ok = [DateTime]::TryParse($p[0].Trim(), $inv, $dtStyles, [ref]$ts)
    }
    if (-not $ok) { continue }

    $dist = 0; [void][int]::TryParse($p[2], [ref]$dist)
    $echoUs = 0; [void][int]::TryParse($p[3], [ref]$echoUs)
    $sonicConn = 0; [void][int]::TryParse($p[4], [ref]$sonicConn)
    $fallTrig = 0; [void][int]::TryParse($p[5], [ref]$fallTrig)
    $heatTrig = 0; [void][int]::TryParse($p[6], [ref]$heatTrig)
    $extHeatTrig = 0; [void][int]::TryParse($p[7], [ref]$extHeatTrig)
    $impactDir = 0; [void][int]::TryParse($p[8], [ref]$impactDir)
    $tactMask = 0; [void][int]::TryParse($p[9], [ref]$tactMask)
    $tactLabel = $p[10].Trim()

    $tempC = [double]::NaN; [void][double]::TryParse($p[11], [System.Globalization.NumberStyles]::Float, $inv, [ref]$tempC)
    $humPct = [double]::NaN; [void][double]::TryParse($p[12], [System.Globalization.NumberStyles]::Float, $inv, [ref]$humPct)
    $inHiC = [double]::NaN; [void][double]::TryParse($p[13], [System.Globalization.NumberStyles]::Float, $inv, [ref]$inHiC)
    $extTempC = [double]::NaN
    if ($p.Length -gt 14 -and -not [string]::IsNullOrWhiteSpace($p[14])) { [void][double]::TryParse($p[14], [System.Globalization.NumberStyles]::Float, $inv, [ref]$extTempC) }
    $extHumPct = [double]::NaN
    if ($p.Length -gt 15 -and -not [string]::IsNullOrWhiteSpace($p[15])) { [void][double]::TryParse($p[15], [System.Globalization.NumberStyles]::Float, $inv, [ref]$extHumPct) }
    $outHiC = [double]::NaN
    if ($p.Length -gt 16 -and -not [string]::IsNullOrWhiteSpace($p[16])) { [void][double]::TryParse($p[16], [System.Globalization.NumberStyles]::Float, $inv, [ref]$outHiC) }
    $heatLimitC = 36.0
    if ($p.Length -gt 17 -and -not [string]::IsNullOrWhiteSpace($p[17])) { [void][double]::TryParse($p[17], [System.Globalization.NumberStyles]::Float, $inv, [ref]$heatLimitC) }
    $eventNote = if ($p.Length -gt 18) { $p[18].Trim() } else { '' }

    $parsedRows.Add([PSCustomObject]@{
        Raw = $line
        Ts = $ts
        DistCm = $dist
        EchoUs = $echoUs
        SonicConn = $sonicConn
        Fall = $fallTrig
        Heat = $heatTrig
        ExtHeat = $extHeatTrig
        ImpactDir = $impactDir
        TactMask = $tactMask
        TactLabel = $tactLabel
        TempC = $tempC
        HumPct = $humPct
        InHiC = $inHiC
        ExtTempC = $extTempC
        ExtHumPct = $extHumPct
        OutHiC = $outHiC
        HeatLimitC = $heatLimitC
        EventNote = $eventNote
    })
}

if ($parsedRows.Count -lt 2) {
    throw "Not enough valid timestamped rows in $($latestFile.Name)"
}

$tEnd = $parsedRows[$parsedRows.Count - 1].Ts
$tStart = $tEnd.AddMinutes(-4)
$totalSpanSec = ($tEnd - $tStart).TotalSeconds
if ($totalSpanSec -le 0) { $totalSpanSec = 240.0 }

$rows = New-Object System.Collections.Generic.List[object]
foreach ($r in $parsedRows) {
    if ($r.Ts -ge $tStart -and $r.Ts -le $tEnd) {
        $rows.Add($r)
    }
}

if ($rows.Count -lt 2) {
    throw "Fewer than 2 rows in the last 4 minutes ($tStart ~ $tEnd)"
}

# Save 4-minute filtered CSV slice (UTF-8 with BOM)
$utf8Bom = [System.Text.UTF8Encoding]::new($true)
$csvOutLines = New-Object System.Collections.Generic.List[string]
$csvOutLines.Add($headerLine)
foreach ($r in $rows) { $csvOutLines.Add($r.Raw) }
[System.IO.File]::WriteAllLines($outCsv, $csvOutLines, $utf8Bom)

# Aggregate metrics and rising edges
$hasOutHi = $false
$sonicConnCount = 0
$distSum = 0.0
$distMin = 9999
$distMax = -1
$inHiMin = 9999.0; $inHiMax = -9999.0
$tempMin = 9999.0; $tempMax = -9999.0
$humMin = 9999.0; $humMax = -9999.0
$outHiMin = 9999.0; $outHiMax = -9999.0
$heatLimitVal = $rows[$rows.Count - 1].HeatLimitC

$fallDurSec = 0.0
$heatDurSec = 0.0
$fallEdges = New-Object System.Collections.Generic.List[object]
$heatEdges = New-Object System.Collections.Generic.List[object]
$tactEdges = New-Object System.Collections.Generic.List[object]
$laneEdgeCounts = @(0, 0, 0, 0, 0, 0, 0) # FALL, HEAT, N, S, E, W, TOP

$prevFall = 0; $prevHeatAny = 0; $prevTactMask = 0
for ($i = 0; $i -lt $rows.Count; $i++) {
    $r = $rows[$i]
    if (-not [double]::IsNaN($r.OutHiC)) {
        $hasOutHi = $true
        if ($r.OutHiC -lt $outHiMin) { $outHiMin = $r.OutHiC }
        if ($r.OutHiC -gt $outHiMax) { $outHiMax = $r.OutHiC }
    }
    if ($r.SonicConn -eq 1) {
        $sonicConnCount++
        $distSum += $r.DistCm
        if ($r.DistCm -lt $distMin) { $distMin = $r.DistCm }
        if ($r.DistCm -gt $distMax) { $distMax = $r.DistCm }
    }
    if (-not [double]::IsNaN($r.InHiC)) {
        if ($r.InHiC -lt $inHiMin) { $inHiMin = $r.InHiC }
        if ($r.InHiC -gt $inHiMax) { $inHiMax = $r.InHiC }
    }
    if (-not [double]::IsNaN($r.TempC)) {
        if ($r.TempC -lt $tempMin) { $tempMin = $r.TempC }
        if ($r.TempC -gt $tempMax) { $tempMax = $r.TempC }
    }
    if (-not [double]::IsNaN($r.HumPct)) {
        if ($r.HumPct -lt $humMin) { $humMin = $r.HumPct }
        if ($r.HumPct -gt $humMax) { $humMax = $r.HumPct }
    }

    $dt = 0.1
    if ($i -gt 0) {
        $dt = ($r.Ts - $rows[$i - 1].Ts).TotalSeconds
        if ($dt -gt 2.0 -or $dt -lt 0) { $dt = 0.1 }
    }
    if ($r.Fall -eq 1) { $fallDurSec += $dt }
    $heatAny = if ($r.Heat -eq 1 -or $r.ExtHeat -eq 1) { 1 } else { 0 }
    if ($heatAny -eq 1) { $heatDurSec += $dt }

    if ($r.Fall -eq 1 -and $prevFall -eq 0) {
        $laneEdgeCounts[0]++
        $fallEdges.Add([PSCustomObject]@{
            Idx = $fallEdges.Count + 1
            Ts = $r.Ts
            DistCm = $r.DistCm
            SonicConn = $r.SonicConn
        })
    }
    if ($heatAny -eq 1 -and $prevHeatAny -eq 0) {
        $laneEdgeCounts[1]++
        $kind = if ($r.ExtHeat -eq 1 -and $r.Heat -eq 0) { '외HI' } else { '내HI' }
        $val = if ($r.ExtHeat -eq 1 -and -not [double]::IsNaN($r.OutHiC)) { $r.OutHiC } else { $r.InHiC }
        $heatEdges.Add([PSCustomObject]@{
            Idx = $heatEdges.Count + 1
            Ts = $r.Ts
            Kind = $kind
            Val = $val
        })
    }
    for ($b = 0; $b -lt 5; $b++) {
        $bit = 1 -shl $b
        $curSet = (($r.TactMask -band $bit) -ne 0)
        $prevSet = (($prevTactMask -band $bit) -ne 0)
        if ($curSet -and -not $prevSet) {
            $laneEdgeCounts[2 + $b]++
        }
    }
    if ($r.TactMask -gt 0 -and $prevTactMask -eq 0) {
        $tactEdges.Add([PSCustomObject]@{
            Idx = $tactEdges.Count + 1
            Ts = $r.Ts
            Mask = $r.TactMask
            Label = $r.TactLabel
        })
    }

    $prevFall = $r.Fall
    $prevHeatAny = $heatAny
    $prevTactMask = $r.TactMask
}

$distAvg = if ($sonicConnCount -gt 0) { $distSum / $sonicConnCount } else { 0.0 }
$sonicPct = (100.0 * $sonicConnCount) / $rows.Count

# Canvas setup: 1800 x 1000
$W = 1800
$H = 1000
$bmp = [System.Drawing.Bitmap]::new($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

function New-Color([int]$a, [int]$r, [int]$gr, [int]$b) {
    return [System.Drawing.Color]::FromArgb($a, $r, $gr, $b)
}
function New-Hex([string]$hex, [int]$alpha = 255) {
    $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
    return [System.Drawing.Color]::FromArgb($alpha, $c.R, $c.G, $c.B)
}
function Add-RoundedRectPath([System.Drawing.Drawing2D.GraphicsPath]$path, [float]$x, [float]$y, [float]$w, [float]$h, [float]$rad) {
    $d = $rad * 2.0
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
}
function Draw-Pill([System.Drawing.Graphics]$gfx, [float]$x, [float]$y, [float]$w, [float]$h, [float]$rad, [System.Drawing.Color]$fill, [System.Drawing.Color]$border) {
    $p = [System.Drawing.Drawing2D.GraphicsPath]::new()
    Add-RoundedRectPath $p $x $y $w $h $rad
    $br = [System.Drawing.SolidBrush]::new($fill)
    $pen = [System.Drawing.Pen]::new($border, 1.2)
    $gfx.FillPath($br, $p)
    $gfx.DrawPath($pen, $p)
    $br.Dispose(); $pen.Dispose(); $p.Dispose()
}

# Colors
$bgCanvas = New-Hex '#0A0F1E'
$bgPlot   = New-Hex '#0F172A'
$bgCard   = New-Hex '#111C33'
$colGrid  = New-Hex '#1E293B'
$colGridSub = New-Hex '#162033'
$colBorder = New-Hex '#334155'
$colText  = New-Hex '#F8FAFC'
$colSub   = New-Hex '#94A3B8'
$colDim   = New-Hex '#64748B'

$colCyan  = New-Hex '#38BDF8'
$colCyanSoft = New-Hex '#38BDF8' 40
$colDisc  = New-Hex '#64748B'
$colAmber = New-Hex '#F59E0B'
$colOrange = New-Hex '#FB923C'
$colTemp  = New-Hex '#FDE047' 160
$colMagenta = New-Hex '#E879F9'
$colRose  = New-Hex '#F43F5E'
$colPink  = New-Hex '#EC4899'
$colRed   = New-Hex '#EF4444'
$colGreen = New-Hex '#22C55E'
$colBlue  = New-Hex '#60A5FA'
$colPurple = New-Hex '#A855F7'
$colTeal  = New-Hex '#14B8A6'

$g.Clear($bgCanvas)

# Fonts
$fTitle   = [System.Drawing.Font]::new('Malgun Gothic', 18, [System.Drawing.FontStyle]::Bold)
$fSub     = [System.Drawing.Font]::new('Malgun Gothic', 10.5, [System.Drawing.FontStyle]::Regular)
$fBadge   = [System.Drawing.Font]::new('Malgun Gothic', 10.5, [System.Drawing.FontStyle]::Bold)
$fLegend  = [System.Drawing.Font]::new('Malgun Gothic', 9.5, [System.Drawing.FontStyle]::Regular)
$fAxisTitle = [System.Drawing.Font]::new('Malgun Gothic', 10, [System.Drawing.FontStyle]::Bold)
$fTick    = [System.Drawing.Font]::new('Consolas', 9.5, [System.Drawing.FontStyle]::Regular)
$fTickSm  = [System.Drawing.Font]::new('Consolas', 8.5, [System.Drawing.FontStyle]::Regular)
$fCallout = [System.Drawing.Font]::new('Malgun Gothic', 8.5, [System.Drawing.FontStyle]::Bold)
$fLane    = [System.Drawing.Font]::new('Malgun Gothic', 9, [System.Drawing.FontStyle]::Bold)
$fCardHdr = [System.Drawing.Font]::new('Malgun Gothic', 9.5, [System.Drawing.FontStyle]::Bold)
$fCardVal = [System.Drawing.Font]::new('Malgun Gothic', 9, [System.Drawing.FontStyle]::Regular)

$brText = [System.Drawing.SolidBrush]::new($colText)
$brSub  = [System.Drawing.SolidBrush]::new($colSub)
$brDim  = [System.Drawing.SolidBrush]::new($colDim)

# Header (y = 14..74)
$titleStr = 'SmartHelmet 실시간 센서 · 트리거 분석 그래프 (마지막 4분 구간)'
$g.DrawString($titleStr, $fTitle, $brText, 30, 14)

$subStr = ("원본 로그: {0}   |   구간: {1:yyyy-MM-dd HH:mm:ss} ~ {2:HH:mm:ss} (240초 · {3:N0} 샘플)" -f $latestFile.Name, $tStart, $tEnd, $rows.Count)
$g.DrawString($subStr, $fSub, $brSub, 32, 48)

# Right summary badges
$bX = 1770.0
$badgeSpecs = @(
    @{ Text = ("택트(119) {0}회" -f $tactEdges.Count); Fill = (New-Hex '#EC4899' 45); Border = $colPink; fg = (New-Hex '#F9A8D4') },
    @{ Text = ("열사병 {0}회" -f $heatEdges.Count); Fill = (New-Hex '#F43F5E' 45); Border = $colRose; fg = (New-Hex '#FDA4AF') },
    @{ Text = ("낙하 감지 {0}회" -f $fallEdges.Count); Fill = (New-Hex '#F59E0B' 45); Border = $colAmber; fg = (New-Hex '#FCD34D') }
)
foreach ($bs in $badgeSpecs) {
    $sz = $g.MeasureString($bs.Text, $fBadge)
    $bw = [Math]::Ceiling($sz.Width + 24)
    $bX -= $bw
    Draw-Pill $g $bX 20 $bw 32 8 $bs.Fill $bs.Border
    $fgBr = [System.Drawing.SolidBrush]::new($bs.fg)
    $g.DrawString($bs.Text, $fBadge, $fgBr, ($bX + 12), 26)
    $fgBr.Dispose()
    $bX -= 10
}

# Plot coordinates
$pxLeft = 95.0
$pxRight = 1690.0
$pxW = $pxRight - $pxLeft

$upTop = 122.0
$upBot = 562.0
$upH = $upBot - $upTop

$dnTop = 602.0
$laneH = 38.0
$laneCount = 7
$dnBot = $dnTop + ($laneH * $laneCount) # 868

function TimeToX([DateTime]$ts) {
    $sec = ($ts - $tStart).TotalSeconds
    if ($sec -lt 0) { $sec = 0 }
    if ($sec -gt $totalSpanSec) { $sec = $totalSpanSec }
    return $pxLeft + ($sec / $totalSpanSec) * $pxW
}
function DistToY([double]$cm) {
    if ($cm -lt 0) { $cm = 0 }
    if ($cm -gt 300) { $cm = 300 }
    return $upBot - ($cm / 300.0) * $upH
}
function HiToY([double]$deg) {
    if ($deg -lt 0) { $deg = 0 }
    if ($deg -gt 50) { $deg = 50 }
    return $upBot - ($deg / 50.0) * $upH
}

# Legend Bar (y = 82..112)
Draw-Pill $g $pxLeft 82 $pxW 30 6 $bgCard $colGrid
$legX = $pxLeft + 14.0
$legItems = New-Object System.Collections.Generic.List[object]
$legItems.Add(@{ Kind='Line'; Color=$colCyan; Label='초음파 거리 (cm)' })
$legItems.Add(@{ Kind='Dash'; Color=$colDisc; Label='초음파 미연결(300cm)' })
$legItems.Add(@{ Kind='Dash'; Color=$colAmber; Label='30cm 근접 기준선' })
$legItems.Add(@{ Kind='Line'; Color=$colOrange; Label='내부 체감온도 InHI (°C)' })
$legItems.Add(@{ Kind='Line'; Color=$colTemp; Label='내부 온도 Temp (°C)' })
if ($hasOutHi) {
    $legItems.Add(@{ Kind='Line'; Color=$colMagenta; Label='외부 체감온도 OutHI (°C)' })
}
$legItems.Add(@{ Kind='Dash'; Color=$colRose; Label=("열사병 기준 ({0:F1}°C)" -f $heatLimitVal) })
$legItems.Add(@{ Kind='Box';  Color=(New-Hex '#F59E0B' 120); Label='낙하 경보 구간' })
$legItems.Add(@{ Kind='Box';  Color=(New-Hex '#F43F5E' 135); Label='열사병 경보 구간' })
$legItems.Add(@{ Kind='Box';  Color=(New-Hex '#EC4899' 140); Label='택트(119) 감지' })

foreach ($li in $legItems) {
    $cy = 97.0
    if ($li.Kind -eq 'Line') {
        $p = [System.Drawing.Pen]::new($li.Color, 2.5)
        $g.DrawLine($p, $legX, $cy, ($legX + 18), $cy)
        $p.Dispose()
    } elseif ($li.Kind -eq 'Dash') {
        $p = [System.Drawing.Pen]::new($li.Color, 2.0)
        $p.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $g.DrawLine($p, $legX, $cy, ($legX + 18), $cy)
        $p.Dispose()
    } else {
        $br = [System.Drawing.SolidBrush]::new($li.Color)
        $g.FillRectangle($br, $legX + 2, $cy - 5, 14, 10)
        $br.Dispose()
    }
    $legX += 22
    $g.DrawString($li.Label, $fLegend, $brText, $legX, 88)
    $sz = $g.MeasureString($li.Label, $fLegend)
    $legX += [Math]::Ceiling($sz.Width + 16)
}

# Upper and Lower Plot Backgrounds
$brPlot = [System.Drawing.SolidBrush]::new($bgPlot)
$g.FillRectangle($brPlot, $pxLeft, $upTop, $pxW, $upH)
$g.FillRectangle($brPlot, $pxLeft, $dnTop, $pxW, ($dnBot - $dnTop))
$brPlot.Dispose()

# Shaded trigger bands inside Upper Plot (behind curves)
$brFallBand = [System.Drawing.SolidBrush]::new((New-Hex '#F59E0B' 34))
$brHeatBand = [System.Drawing.SolidBrush]::new((New-Hex '#F43F5E' 42))
$brImpBand  = [System.Drawing.SolidBrush]::new((New-Hex '#EC4899' 24))
for ($i = 0; $i -lt $rows.Count; $i++) {
    $r = $rows[$i]
    $x1 = TimeToX $r.Ts
    $x2 = if ($i -lt $rows.Count - 1) {
        $nxt = TimeToX $rows[$i + 1].Ts
        if (($rows[$i + 1].Ts - $r.Ts).TotalSeconds -le 2.0) { $nxt } else { $x1 + 2.0 }
    } else { $pxRight }
    $bw = [Math]::Max(1.2, $x2 - $x1)
    if ($r.Fall -eq 1) {
        $g.FillRectangle($brFallBand, $x1, $upTop, $bw, $upH)
    }
    if ($r.Heat -eq 1 -or $r.ExtHeat -eq 1) {
        $g.FillRectangle($brHeatBand, $x1, $upTop, $bw, $upH)
    }
    if ($r.ImpactDir -gt 0) {
        $g.FillRectangle($brImpBand, $x1, $upTop, $bw, $upH)
    }
}
$brFallBand.Dispose(); $brHeatBand.Dispose(); $brImpBand.Dispose()

# Horizontal grids for Upper Plot (left axis 0..300 cm step 50, matches right axis 0..50 C step 10 except 300/6=50 vs 50/5=10)
$penGrid = [System.Drawing.Pen]::new($colGrid, 1.0)
$penGridSub = [System.Drawing.Pen]::new($colGridSub, 1.0)

$brCyan = [System.Drawing.SolidBrush]::new($colCyan)
$brOrange = [System.Drawing.SolidBrush]::new($colOrange)

$g.DrawString('거리 (cm)', $fAxisTitle, $brCyan, 16, 94)
$g.DrawString('체감온도 (°C)', $fAxisTitle, $brOrange, ($pxRight + 8), 94)

for ($cm = 0; $cm -le 300; $cm += 50) {
    $yy = DistToY $cm
    $g.DrawLine($penGrid, $pxLeft, $yy, $pxRight, $yy)
    $lbl = "{0,3}" -f $cm
    $g.DrawString($lbl, $fTick, $brCyan, 50, ($yy - 8))
}
for ($deg = 0; $deg -le 50; $deg += 10) {
    $yy = HiToY $deg
    $g.DrawLine($penGridSub, $pxLeft, $yy, $pxRight, $yy)
    $lbl = "{0}°C" -f $deg
    $g.DrawString($lbl, $fTick, $brOrange, ($pxRight + 10), ($yy - 8))
}

# Vertical time grid every 30s (sub-grid every 15s)
for ($sec = 0; $sec -le 240; $sec += 15) {
    $tx = $pxLeft + ($sec / 240.0) * $pxW
    if ($sec % 30 -eq 0) {
        $g.DrawLine($penGrid, $tx, $upTop, $tx, $upBot)
        $g.DrawLine($penGrid, $tx, $dnTop, $tx, $dnBot)
    } else {
        $g.DrawLine($penGridSub, $tx, $upTop, $tx, $upBot)
        $g.DrawLine($penGridSub, $tx, $dnTop, $tx, $dnBot)
    }
}

# Threshold dashed lines: 30 cm and HeatLimitC
$y30 = DistToY 30
$pen30 = [System.Drawing.Pen]::new((New-Hex '#F59E0B' 195), 1.5)
$pen30.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
$g.DrawLine($pen30, $pxLeft, $y30, $pxRight, $y30)
$pen30.Dispose()
Draw-Pill $g ($pxLeft + 8) ($y30 - 18) 88 16 4 (New-Hex '#1E293B' 230) $colAmber
$brAmb = [System.Drawing.SolidBrush]::new((New-Hex '#FCD34D'))
$g.DrawString('낙하 30cm', $fCallout, $brAmb, ($pxLeft + 14), ($y30 - 17))
$brAmb.Dispose()

$yHiLim = HiToY $heatLimitVal
$penLim = [System.Drawing.Pen]::new((New-Hex '#F43F5E' 195), 1.6)
$penLim.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
$g.DrawLine($penLim, $pxLeft, $yHiLim, $pxRight, $yHiLim)
$penLim.Dispose()
$limTxt = ("열사병 {0:F1}°C" -f $heatLimitVal)
Draw-Pill $g ($pxRight - 108) ($yHiLim - 19) 100 17 4 (New-Hex '#1E293B' 230) $colRose
$brRoseTxt = [System.Drawing.SolidBrush]::new((New-Hex '#FDA4AF'))
$g.DrawString($limTxt, $fCallout, $brRoseTxt, ($pxRight - 102), ($yHiLim - 18))
$brRoseTxt.Dispose()

# Draw Curves inside Upper Plot (break segments on > 2.0s gap)
$penCyan = [System.Drawing.Pen]::new($colCyan, 2.0)
$penDisc = [System.Drawing.Pen]::new($colDisc, 1.3)
$penDisc.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dot
$penTemp = [System.Drawing.Pen]::new($colTemp, 1.3)
$penInHi = [System.Drawing.Pen]::new($colOrange, 2.3)
$penOutHi = [System.Drawing.Pen]::new($colMagenta, 2.3)

for ($i = 1; $i -lt $rows.Count; $i++) {
    $a = $rows[$i - 1]
    $b = $rows[$i]
    $gap = ($b.Ts - $a.Ts).TotalSeconds
    if ($gap -gt 2.0 -or $gap -lt 0) { continue }

    $x1 = TimeToX $a.Ts
    $x2 = TimeToX $b.Ts

    # Ultrasonic Distance
    $yd1 = DistToY $a.DistCm
    $yd2 = DistToY $b.DistCm
    if ($a.SonicConn -eq 1 -and $b.SonicConn -eq 1) {
        $g.DrawLine($penCyan, $x1, $yd1, $x2, $yd2)
    } else {
        $g.DrawLine($penDisc, $x1, $yd1, $x2, $yd2)
    }

    # Internal TempC
    if (-not [double]::IsNaN($a.TempC) -and -not [double]::IsNaN($b.TempC)) {
        $g.DrawLine($penTemp, $x1, (HiToY $a.TempC), $x2, (HiToY $b.TempC))
    }

    # Internal InHiC
    if (-not [double]::IsNaN($a.InHiC) -and -not [double]::IsNaN($b.InHiC)) {
        $g.DrawLine($penInHi, $x1, (HiToY $a.InHiC), $x2, (HiToY $b.InHiC))
    }

    # External OutHiC
    if ($hasOutHi -and -not [double]::IsNaN($a.OutHiC) -and -not [double]::IsNaN($b.OutHiC)) {
        $g.DrawLine($penOutHi, $x1, (HiToY $a.OutHiC), $x2, (HiToY $b.OutHiC))
    }
}
$penCyan.Dispose(); $penDisc.Dispose(); $penTemp.Dispose(); $penInHi.Dispose(); $penOutHi.Dispose()

# Draw Collision-Free Falling Rising-Edge Callout Badges (4 stagger lanes in y = 128..212)
$fallLanesRightX = @(-999.0, -999.0, -999.0, -999.0)
$fallLaneYs = @(128.0, 150.0, 172.0, 194.0)
$penFallDrop = [System.Drawing.Pen]::new((New-Hex '#F59E0B' 165), 1.1)
$penFallDrop.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dot
$brFallDot = [System.Drawing.SolidBrush]::new($colAmber)
$brFallTxt = [System.Drawing.SolidBrush]::new((New-Hex '#FEF3C7'))

foreach ($fe in $fallEdges) {
    $ex = TimeToX $fe.Ts
    $ey = DistToY $fe.DistCm
    $lbl = ("F{0}:{1}cm" -f $fe.Idx, $fe.DistCm)
    $sz = $g.MeasureString($lbl, $fCallout)
    $bw = [Math]::Ceiling($sz.Width + 10)

    # Center badge at ex if room allows
    $bx = $ex - ($bw / 2.0)
    if ($bx -lt $pxLeft + 4) { $bx = $pxLeft + 4 }
    if ($bx + $bw -gt $pxRight - 4) { $bx = $pxRight - $bw - 4 }

    $chosenLane = 0
    $bestRight = [double]::MaxValue
    $found = $false
    for ($l = 0; $l -lt 4; $l++) {
        if ($bx -ge ($fallLanesRightX[$l] + 6)) {
            $chosenLane = $l
            $found = $true
            break
        }
        if ($fallLanesRightX[$l] -lt $bestRight) {
            $bestRight = $fallLanesRightX[$l]
            $chosenLane = $l
        }
    }
    if (-not $found -and $bx -lt ($fallLanesRightX[$chosenLane] + 6)) {
        $bx = $fallLanesRightX[$chosenLane] + 6
    }
    $by = $fallLaneYs[$chosenLane]
    $fallLanesRightX[$chosenLane] = $bx + $bw

    $g.DrawLine($penFallDrop, $ex, ($by + 16), $ex, $ey)
    $g.FillEllipse($brFallDot, ($ex - 3.5), ($ey - 3.5), 7, 7)
    Draw-Pill $g $bx $by $bw 17 4 (New-Hex '#451A03' 225) $colAmber
    $g.DrawString($lbl, $fCallout, $brFallTxt, ($bx + 5), ($by + 1))
}
$penFallDrop.Dispose(); $brFallDot.Dispose(); $brFallTxt.Dispose()

# Draw Tactile 119 Rising-Edge Vertical Markers & Badges
$penTactLine = [System.Drawing.Pen]::new((New-Hex '#EC4899' 220), 2.0)
$brTactTxt = [System.Drawing.SolidBrush]::new((New-Hex '#FCE7F3'))
$tactRightX = -999.0
foreach ($te in $tactEdges) {
    $tx = TimeToX $te.Ts
    $g.DrawLine($penTactLine, $tx, $upTop, $tx, $upBot)
    $dirShort = if ([string]::IsNullOrWhiteSpace($te.Label) -or $te.Label -eq '-') { "M$($te.Mask)" } else { $te.Label }
    $lbl = ("119 {0} ({1:HH:mm:ss})" -f $dirShort, $te.Ts)
    $sz = $g.MeasureString($lbl, $fCallout)
    $bw = [Math]::Ceiling($sz.Width + 12)
    $bx = $tx - ($bw / 2.0)
    $by = 224.0
    if ($bx -lt ($tactRightX + 8)) { $by = 246.0 }
    $tactRightX = $bx + $bw
    Draw-Pill $g $bx $by $bw 18 5 (New-Hex '#831843' 235) $colPink
    $g.DrawString($lbl, $fCallout, $brTactTxt, ($bx + 6), ($by + 1.5))
}
$penTactLine.Dispose(); $brTactTxt.Dispose()

# Heat Rising-Edge Markers (if any, collision-free across 3 lanes)
$penHeatLine = [System.Drawing.Pen]::new((New-Hex '#F43F5E' 220), 2.0)
$brHeatTxt = [System.Drawing.SolidBrush]::new((New-Hex '#FFE4E6'))
$heatLanesRightX = @(-999.0, -999.0, -999.0)
$heatLaneYs = @(268.0, 290.0, 312.0)
foreach ($he in $heatEdges) {
    $hx = TimeToX $he.Ts
    $g.DrawLine($penHeatLine, $hx, $upTop, $hx, $upBot)
    $lbl = ("{0} {1:F1}°C ({2:HH:mm:ss})" -f $he.Kind, $he.Val, $he.Ts)
    $sz = $g.MeasureString($lbl, $fCallout)
    $bw = [Math]::Ceiling($sz.Width + 12)
    $bx = [Math]::Min($pxRight - $bw - 4, [Math]::Max($pxLeft + 4, $hx - $bw / 2.0))

    $chosenLane = 0
    $bestRight = [double]::MaxValue
    $found = $false
    for ($l = 0; $l -lt 3; $l++) {
        if ($bx -ge ($heatLanesRightX[$l] + 8)) {
            $chosenLane = $l
            $found = $true
            break
        }
        if ($heatLanesRightX[$l] -lt $bestRight) {
            $bestRight = $heatLanesRightX[$l]
            $chosenLane = $l
        }
    }
    if (-not $found -and $bx -lt ($heatLanesRightX[$chosenLane] + 8)) {
        $bx = $heatLanesRightX[$chosenLane] + 8
    }
    $by = $heatLaneYs[$chosenLane]
    $heatLanesRightX[$chosenLane] = $bx + $bw

    Draw-Pill $g $bx $by $bw 18 5 (New-Hex '#881337' 235) $colRose
    $g.DrawString($lbl, $fCallout, $brHeatTxt, ($bx + 6), ($by + 1.5))
}
$penHeatLine.Dispose(); $brHeatTxt.Dispose()

# Lower Plot: 7 Trigger Swimlanes
$g.DrawString('트리거 타임라인 (7채널)', $fAxisTitle, $brSub, $pxLeft, ($dnTop - 22))
$laneNames = @('FALL (낙하)', 'HEAT (열사병)', 'N (앞·D6)', 'S (뒤·D7)', 'E (우·D8)', 'W (좌·D9)', 'TOP (위·D10)')
$laneColors = @($colAmber, $colRose, $colGreen, $colBlue, $colPurple, $colTeal, $colRed)

for ($l = 0; $l -lt $laneCount; $l++) {
    $ly = $dnTop + ($l * $laneH)
    if ($l -gt 0) {
        $g.DrawLine($penGrid, $pxLeft, $ly, $pxRight, $ly)
    }
    $lcBr = [System.Drawing.SolidBrush]::new($laneColors[$l])
    $g.DrawString($laneNames[$l], $fLane, $lcBr, 14, ($ly + 10))
    $cntStr = ("{0}회" -f $laneEdgeCounts[$l])
    $cntBr = if ($laneEdgeCounts[$l] -gt 0) { $lcBr } else { $brDim }
    $g.DrawString($cntStr, $fLane, $cntBr, ($pxRight + 12), ($ly + 10))
    $lcBr.Dispose()
}

# Draw swimlane bars
$brLanes = @()
$brLanesSoft = @()
for ($l = 0; $l -lt $laneCount; $l++) {
    $brLanes += [System.Drawing.SolidBrush]::new($laneColors[$l])
    $brLanesSoft += [System.Drawing.SolidBrush]::new((New-Color 65 $laneColors[$l].R $laneColors[$l].G $laneColors[$l].B))
}

for ($i = 0; $i -lt $rows.Count; $i++) {
    $r = $rows[$i]
    $x1 = TimeToX $r.Ts
    $x2 = if ($i -lt $rows.Count - 1) {
        $nxt = TimeToX $rows[$i + 1].Ts
        if (($rows[$i + 1].Ts - $r.Ts).TotalSeconds -le 2.0) { $nxt } else { $x1 + 2.0 }
    } else { $pxRight }
    $bw = [Math]::Max(1.5, $x2 - $x1)

    # Lane 0: FALL
    if ($r.Fall -eq 1) {
        $g.FillRectangle($brLanes[0], $x1, ($dnTop + 7), $bw, ($laneH - 14))
    }
    # Lane 1: HEAT
    if ($r.Heat -eq 1 -or $r.ExtHeat -eq 1) {
        $g.FillRectangle($brLanes[1], $x1, ($dnTop + $laneH + 7), $bw, ($laneH - 14))
    }
    # Lanes 2..6: Tactile N, S, E, W, TOP (ImpactDir hold soft + TactMask active bright min 5px)
    for ($b = 0; $b -lt 5; $b++) {
        $dirNum = $b + 1
        $bit = 1 -shl $b
        $ly = $dnTop + ((2 + $b) * $laneH)
        if ($r.ImpactDir -eq $dirNum) {
            $g.FillRectangle($brLanesSoft[2 + $b], $x1, ($ly + 9), $bw, ($laneH - 18))
        }
        if (($r.TactMask -band $bit) -ne 0) {
            $tbw = [Math]::Max(5.0, $bw)
            $g.FillRectangle($brLanes[2 + $b], ($x1 - 1.5), ($ly + 5), $tbw, ($laneH - 10))
        }
    }
}
foreach ($b in $brLanes) { $b.Dispose() }
foreach ($b in $brLanesSoft) { $b.Dispose() }

# Shared X-axis tick labels under Lower Plot (every 30s -> 9 ticks)
$sfCenter = [System.Drawing.StringFormat]::new()
$sfCenter.Alignment = [System.Drawing.StringAlignment]::Center
for ($sec = 0; $sec -le 240; $sec += 30) {
    $tx = $pxLeft + ($sec / 240.0) * $pxW
    $tickTs = $tStart.AddSeconds($sec)
    $tsStr = $tickTs.ToString('HH:mm:ss')
    $relMin = [int][Math]::Floor($sec / 60)
    $relSec = $sec % 60
    $relStr = ("+{0}:{1:D2}" -f $relMin, $relSec)
    $g.DrawString($tsStr, $fTick, $brText, $tx, ($dnBot + 6), $sfCenter)
    $g.DrawString($relStr, $fTickSm, $brDim, $tx, ($dnBot + 24), $sfCenter)
}
$sfCenter.Dispose()

# Plot Outer Borders
$penBorder = [System.Drawing.Pen]::new($colBorder, 1.4)
$g.DrawRectangle($penBorder, $pxLeft, $upTop, $pxW, $upH)
$g.DrawRectangle($penBorder, $pxLeft, $dnTop, $pxW, ($dnBot - $dnTop))
$penBorder.Dispose()
$penGrid.Dispose(); $penGridSub.Dispose()

# Bottom Summary Footer Cards (y = 922..986)
$cardTop = 920.0
$cardH = 66.0
$cardGap = 14.0
$cardW = ($pxW - ($cardGap * 3)) / 4.0

$distRangeStr = if ($sonicConnCount -gt 0) {
    ("최소 {0} cm ~ 최대 {1} cm (평균 {2:F1} cm)" -f $distMin, $distMax, $distAvg)
} else { '연결 샘플 없음' }
$sonicInfoStr = ("초음파 정상 연결: {0:N0} / {1:N0} ({2:F1}%)" -f $sonicConnCount, $rows.Count, $sonicPct)

$inHiRangeStr = ("InHI {0:F1} ~ {1:F1}°C   (기준선 {2:F1}°C)" -f $inHiMin, $inHiMax, $heatLimitVal)
$thRangeStr = ("온도 {0:F1}~{1:F1}°C  |  습도 {2:F0}~{3:F0}%  |  외부 {4}" -f $tempMin, $tempMax, $humMin, $humMax, $(if ($hasOutHi) { ("{0:F1}~{1:F1}°C" -f $outHiMin, $outHiMax) } else { '미수신' }))

$fallSummary1 = ("총 {0}회 발동  |  누적 유지 {1:F1}초" -f $fallEdges.Count, $fallDurSec)
$fallSummary2 = if ($fallEdges.Count -gt 0) {
    ("최초 {0:HH:mm:ss} ({1}cm) ~ 최종 {2:HH:mm:ss} ({3}cm)" -f $fallEdges[0].Ts, $fallEdges[0].DistCm, $fallEdges[$fallEdges.Count - 1].Ts, $fallEdges[$fallEdges.Count - 1].DistCm)
} else { '발동 이력 없음' }

$tactTimes = if ($tactEdges.Count -gt 0) {
    (($tactEdges | ForEach-Object { "{0} {1:HH:mm:ss}" -f $_.Label, $_.Ts }) -join ', ')
} else { '없음' }
$tactSummary1 = ("택트(119) {0}회  |  열사병 {1}회 ({2:F1}초)" -f $tactEdges.Count, $heatEdges.Count, $heatDurSec)
$tactSummary2 = ("발동 시각: {0}" -f $tactTimes)

$cards = @(
    @{ Title = '초음파 거리 (HC-SR04 · D2/D3)'; Accent = $colCyan; Line1 = $distRangeStr; Line2 = $sonicInfoStr },
    @{ Title = '체감온도 · 온습도 (Heat Index)'; Accent = $colOrange; Line1 = $inHiRangeStr; Line2 = $thRangeStr },
    @{ Title = '낙하물 감지 트리거 (30cm 이하)'; Accent = $colAmber; Line1 = $fallSummary1; Line2 = $fallSummary2 },
    @{ Title = '119 택트 · 열사병 트리거 요약'; Accent = $colPink; Line1 = $tactSummary1; Line2 = $tactSummary2 }
)

for ($c = 0; $c -lt 4; $c++) {
    $cx = $pxLeft + $c * ($cardW + $cardGap)
    Draw-Pill $g $cx $cardTop $cardW $cardH 8 $bgCard $colBorder
    $accBr = [System.Drawing.SolidBrush]::new($cards[$c].Accent)
    $g.FillRectangle($accBr, ($cx + 8), ($cardTop + 10), 4, ($cardH - 20))
    $g.DrawString($cards[$c].Title, $fCardHdr, $accBr, ($cx + 18), ($cardTop + 8))
    $g.DrawString($cards[$c].Line1, $fCardVal, $brText, ($cx + 18), ($cardTop + 28))
    $g.DrawString($cards[$c].Line2, $fCardVal, $brSub, ($cx + 18), ($cardTop + 45))
    $accBr.Dispose()
}

# Save PNG
$bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)

# Cleanup
$brText.Dispose(); $brSub.Dispose(); $brDim.Dispose(); $brCyan.Dispose(); $brOrange.Dispose()
$fTitle.Dispose(); $fSub.Dispose(); $fBadge.Dispose(); $fLegend.Dispose(); $fAxisTitle.Dispose()
$fTick.Dispose(); $fTickSm.Dispose(); $fCallout.Dispose(); $fLane.Dispose(); $fCardHdr.Dispose(); $fCardVal.Dispose()
$g.Dispose(); $bmp.Dispose()

Write-Output ("PNG_SAVED={0}" -f $outPng)
Write-Output ("CSV_SAVED={0}" -f $outCsv)
Write-Output ("ROWS={0} WINDOW={1:yyyy-MM-dd HH:mm:ss.fff}~{2:HH:mm:ss.fff}" -f $rows.Count, $tStart, $tEnd)
Write-Output ("FALL_EDGES={0} HEAT_EDGES={1} TACT_EDGES={2}" -f $fallEdges.Count, $heatEdges.Count, $tactEdges.Count)
