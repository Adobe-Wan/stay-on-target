# Checks with real clicks and key presses that they reach the window behind the overlay whenever the editor is closed, by
# any way of closing it, and never while it is open. Then checks Hide Outside Star Citizen against a stand-in for the game: a
# window of a program named StarCitizen.exe. Run by test-builds.yml on every In-Game build. It moves the mouse and needs the screen to itself:
#   pwsh ingame/Check-ClickThrough.ps1 -Dir "dist/Stay On Target In-Game"
param([string]$Dir, [string]$Shots = "")   # Shots: a folder for a picture of each step
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class Win {
  public delegate bool Each(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct P { public int X, Y; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p, Each f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  static string Say(IntPtr h) { var c = new StringBuilder(200); GetClassName(h, c, 200); var t = new StringBuilder(200); GetWindowText(h, t, 200); uint pid; GetWindowThreadProcessId(h, out pid);
    int x = GetWindowLong(h, -20); return c + " \"" + t + "\" pid " + pid + " ex " + x.ToString("X8") + ((x & 0x20) != 0 ? " TRANSPARENT" : "") + ((x & 0x80000) != 0 ? " LAYERED" : "") + (IsWindowVisible(h) ? "" : " hidden"); }
  public static string Tree(uint pid) { var s = new StringBuilder(); EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == pid && IsWindowVisible(h)) { s.AppendLine("    " + Say(h)); EnumChildWindows(h, (c, m) => { s.AppendLine("      " + Say(c)); return true; }, IntPtr.Zero); } return true; }, IntPtr.Zero); return s.ToString(); }
  // Whether the overlay's window is on the screen.
  public static bool Shown(uint pid) { bool on = false; EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); var t = new StringBuilder(200); GetWindowText(h, t, 200); if (p == pid && t.ToString() == "Stay On Target In-Game" && IsWindowVisible(h)) on = true; return true; }, IntPtr.Zero); return on; }
  public static string Under(int x, int y) { return Say(WindowFromPoint(new P { X = x, Y = y })); }
  public static string Front() { return Say(GetForegroundWindow()); }
  public static void Click(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(60); mouse_event(2, 0, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(40); mouse_event(4, 0, 0, 0, UIntPtr.Zero); }
  public static void Keys(params byte[] ks) { foreach (var k in ks) keybd_event(k, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(200); Array.Reverse(ks); foreach (var k in ks) keybd_event(k, 0, 2, UIntPtr.Zero); }
}
"@
[void][Win]::SetProcessDPIAware()
$script:clicks = 0; $script:keys = 0; $script:bad = 0
$form = New-Object System.Windows.Forms.Form
$form.Text = "Behind the overlay"; $form.FormBorderStyle = "None"; $form.WindowState = "Maximized"
$form.KeyPreview = $true
$form.Add_MouseDown({ $script:clicks++ }); $form.Add_KeyDown({ if ($_.KeyCode -eq "F13") { $script:keys++ } })
$form.Show(); $form.Activate()
function Wait($ms) { $t = [DateTime]::Now.AddMilliseconds($ms); while ([DateTime]::Now -lt $t) { [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 10 } }
$screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
# Away from the taskbar and the editor's buttons.
$points = @(0.3, 0.5, 0.7 | ForEach-Object { , @([int]($screen.Width * $_), [int]($screen.Height * 0.55)) })
function Check($what, $through) {
  if ($Shots) { $b = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height; $g = [System.Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save((Join-Path $Shots ("$what.png" -replace "[^\w. ]", ""))); $g.Dispose(); $b.Dispose() }
  # The key first: a click that gets through would also bring the window behind to the front.
  $script:clicks = 0; $script:keys = 0; $front = [Win]::Front(); [Win]::Keys([byte[]](, 0x7C)); Wait 300
  foreach ($p in $points) { [Win]::Click($p[0], $p[1]); Wait 120 }
  $want = if ($through) { $points.Count } else { 0 }; $ok = $script:clicks -eq $want -and $script:keys -eq [int]$through
  if (-not $ok) { $script:bad++ }
  Write-Host "$(if ($ok) { 'ok  ' } else { 'FAIL' }) $what`: $($script:clicks) of $($points.Count) clicks and $($script:keys) of 1 keys reached the window behind (want $want and $([int]$through))"
  Write-Host "    under the mouse: $([Win]::Under($points[1][0], $points[1][1]))"
  Write-Host "    in front: $front"
  Write-Host ([Win]::Tree($app.Id))
}
function See($what, $want) {
  $on = [Win]::Shown($app.Id); if ($on -ne $want) { $script:bad++ }
  Write-Host "$(if ($on -eq $want) { 'ok  ' } else { 'FAIL' }) $what`: the overlay is $(if ($on) { 'showing' } else { 'hidden' }) (want $(if ($want) { 'showing' } else { 'hidden' }))"
  Write-Host "    in front: $([Win]::Front())"
}
# The app knows the game by its program's name, so this stand-in is built under that name. The real game is never needed.
function New-Game {
  $dir = Join-Path ([IO.Path]::GetTempPath()) "sot-stand-in"; New-Item $dir -ItemType Directory -Force | Out-Null
  $exe = Join-Path $dir "StarCitizen.exe"
  'using System.Windows.Forms; static class P { [System.STAThread] static void Main() { Application.Run(new Form { Text = "Stand-in for the game", FormBorderStyle = FormBorderStyle.None, WindowState = FormWindowState.Maximized }); } }' | Set-Content "$dir\game.cs"
  & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /out:$exe "$dir\game.cs" | Out-Host
  if (-not (Test-Path $exe)) { throw "The stand-in for the game wasn't built" }
  $exe
}
function Start-Game { $script:game = Start-Process $exe -PassThru; Wait 3000 }
function Stop-Game { if ($script:game -and -not $game.HasExited) { $game.Kill(); $game.WaitForExit() }; $script:game = $null }
if (-not $Dir) { throw "Give the folder of the In-Game build: -Dir" }
# A saved layout next to the page, so the app starts flying; without it the first setup opens.
$profileJs = Join-Path $Dir "profile.js"; $data = Join-Path $env:LOCALAPPDATA "StayOnTarget\InGame"
if (Test-Path $data) { throw "This PC has In-Game layouts in $data. Run this on a PC without them, such as GitHub's." }
Write-Host "Screen $($screen.Width) x $($screen.Height)"
# The first start on a fresh PC can take longer than 12 seconds: until the page has its window there is nothing to check.
function Start-App($ms = 12000) {
  $script:app = Start-Process (Join-Path $Dir "StayOnTarget-InGame.exe") -PassThru; Wait $ms
  $late = [DateTime]::Now.AddSeconds(60)
  while ([Win]::Tree($app.Id) -notmatch "Chrome_RenderWidgetHostHWND") { if ([DateTime]::Now -gt $late) { throw "The page didn't load in 72 seconds" }; Wait 500; $slow = $true }
  if ($slow -and $ms -ge 12000) { Write-Host "The page took longer than 12 seconds to load"; Wait 5000 }
}
$chord = [byte[]](0x11, 0x12, 0x45); $hide = [byte[]](0x11, 0x12, 0x48); $e = [byte[]](, 0x45)
try {
  Start-App
  Check "First start, the setup is open" $false
  [Win]::Keys($chord); Wait 1500; Check "Setup closed (Ctrl+Alt+E)" $true
  $app.Kill(); $app.WaitForExit(); Wait 2000; Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
  "window.JOI_PROFILE = " + (Get-Content (Join-Path $PSScriptRoot "../tests/fixtures/valid.json") -Raw) + ";" | Set-Content $profileJs
  $form.Activate(); Start-App
  Check "Just started, a saved layout" $true
  [Win]::Keys($chord); Wait 2500; Check "Editor open (Ctrl+Alt+E)" $false
  [Win]::Keys($chord); Wait 1500; Check "Editor closed (Ctrl+Alt+E)" $true
  [Win]::Keys($chord); Wait 2500; [Win]::Keys($e); Wait 1500; Check "Editor closed from the page (E)" $true
  [Win]::Keys($chord); Wait 2500; [Win]::Keys($e); [Win]::Keys($chord); Wait 2000; Check "Closed by E and Ctrl+Alt+E in one press" $true
  [Win]::Keys($chord); Wait 2500; [Win]::Keys($e); Wait 1500; [Win]::Keys($chord); Wait 2500; Check "Editor open again after that (Ctrl+Alt+E)" $false
  [Win]::Keys($chord); Wait 1500
  [Win]::Keys($hide); Wait 800; [Win]::Keys($hide); Wait 1500; Check "Hidden and shown again (Ctrl+Alt+H)" $true
  [Win]::Keys($chord); Wait 2000; [Win]::Keys($hide); Wait 800; [Win]::Keys($hide); Wait 1500; Check "Hidden while editing, then shown" $true
  See "Hide Outside Star Citizen is off, another program in front" $true

  $app.Kill(); $app.WaitForExit(); Wait 2000; Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
  $layout = Get-Content (Join-Path $PSScriptRoot "../tests/fixtures/valid.json") -Raw | ConvertFrom-Json -AsHashtable
  if (-not $layout.settings) { $layout.settings = @{} }; $layout.settings.hideAway = $true
  "window.JOI_PROFILE = " + ($layout | ConvertTo-Json -Depth 50) + ";" | Set-Content $profileJs
  $exe = New-Game; $form.Activate(); Start-App
  # A start with the switch already on, and nobody opens the editor. The note about Ctrl+Alt+E has no end then (2026-12-31).
  Start-Game; See "Switch on, just started, the game in front" $true
  Stop-Game; $form.Activate(); Wait 1500; See "The first time out of the game, seconds after the start" $false
  Wait 14000; See "Out of the game, the first note over, the editor never opened" $false
  Start-Game; See "Back in the game" $true
  Stop-Game; $form.Activate(); Wait 1500; See "Out of the game again" $false
  $app.Kill(); $app.WaitForExit(); Wait 2000; Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
  $form.Activate(); Start-App
  See "Switch on, just started, the first note is up" $true
  [Win]::Keys($chord); Wait 2500; See "Editor open, no game" $true
  [Win]::Keys($chord); Wait 2000; See "Editor closed the first time, no game, the note that says why it hides is up" $true
  Wait 12000; See "That note is over, no game" $false
  Check "Hidden, no game" $true
  Start-Game; See "The game in front" $true
  Stop-Game; Wait 1500; See "The game closed, another program in front" $false
  [Win]::Keys($chord); Wait 2500; See "Editor opened while hidden" $true
  [Win]::Keys($chord); Wait 2000; See "Editor closed again, no game" $false
  Start-Game; [Win]::Keys($chord); Wait 2500; See "Editor open over the game" $true
  # From the editor back to the game: nothing may blink.
  [Win]::Keys($chord); $gaps = 0; $t = [DateTime]::Now.AddSeconds(2); while ([DateTime]::Now -lt $t) { if (-not [Win]::Shown($app.Id)) { $gaps++ }; Wait 10 }
  if ($gaps) { $script:bad++; Write-Host "FAIL Back to the game: the overlay was gone $gaps times" } else { Write-Host "ok   Back to the game: the overlay stayed" }
  See "Editor closed, the game in front" $true
  [Win]::Keys($hide); Wait 1000; See "Hidden by Ctrl+Alt+H, the game in front" $false
  [Win]::Keys($hide); Wait 1000; See "Shown again by Ctrl+Alt+H" $true
  # Restarted on a PC where the editor was opened before: a pilot's overlay stayed over other programs then, until the switch
  # was turned off and on (2026-12-31). First seconds after the start, with the note up, then after it.
  Stop-Game; $app.Kill(); $app.WaitForExit(); Wait 2000; $form.Activate(); Start-App 1000
  Start-Game; See "Restarted, the game in front" $true
  Stop-Game; $form.Activate(); Wait 1500; See "Restarted, out of the game while the note is up" $false
  Wait 14000; See "Restarted, still out of the game, the note over" $false
  Start-Game; See "Restarted, back in the game" $true
  Stop-Game; $form.Activate(); Wait 1500; See "Restarted, out of the game again" $false
} finally { Stop-Game; if (-not $app.HasExited) { $app.Kill() }; $form.Close(); Remove-Item $profileJs -ErrorAction SilentlyContinue }
if ($script:bad) { throw "$($script:bad) click-through checks failed" }
