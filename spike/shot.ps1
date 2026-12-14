param([string]$Out)
# Captures ONLY the test game's own window (matched by my test settings folder), never the rest of the desktop.
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W { [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rr, B; }
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
[DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }
"@
[void][W]::SetProcessDPIAware()
$ids = Get-CimInstance Win32_Process -Filter "Name like 'openrct2%'" | Where-Object { $_.CommandLine -like '*openui-rct2\spike\userdata*' } | ForEach-Object { $_.ProcessId }
$p = $ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue } | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*OpenRCT2*' } | Select-Object -First 1
if (-not $p) { "no game window; processes: $($ids -join ',')"; $ids | ForEach-Object { $q = Get-Process -Id $_; "$($q.Id) '$($q.MainWindowTitle)' $($q.MainWindowHandle)" }; exit 0 }
$r = New-Object W+R; [void][W]::GetWindowRect($p.MainWindowHandle, [ref]$r)
$b = New-Object System.Drawing.Bitmap(($r.Rr - $r.L), ($r.B - $r.T)); $g = [System.Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc()
$ok = [W]::PrintWindow($p.MainWindowHandle, $dc, 2); $g.ReleaseHdc($dc); $b.Save($Out); "saved $Out $($b.Width)x$($b.Height) ok=$ok title='$($p.MainWindowTitle)'"
