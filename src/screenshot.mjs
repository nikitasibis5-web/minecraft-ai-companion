import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const execFileAsync = promisify(execFile)

/** Capture the Minecraft Java client window on Windows; the temporary JPEG is deleted after reading. */
export async function captureMinecraftWindow({ maxWidth = 1280 } = {}) {
  if (process.platform !== 'win32') throw new Error('Minecraft window capture is currently supported on Windows only')
  if (!Number.isInteger(maxWidth) || maxWidth < 320 || maxWidth > 1920) throw new Error('maxWidth must be an integer from 320 to 1920')

  const output = join(tmpdir(), `mc-companion-${randomUUID()}.jpg`)
  const escapedOutput = output.replace(/'/g, "''")
  const script = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class McCaptureWin32 {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [StructLayout(LayoutKind.Sequential)]
  public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr hWnd, ref POINT point);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
}
'@
$window = Get-Process -ErrorAction SilentlyContinue |
  Where-Object { $_.ProcessName -in @('java', 'javaw') -and $_.MainWindowHandle -ne [IntPtr]::Zero -and $_.MainWindowTitle -match '(?i)minecraft' } |
  Select-Object -First 1
if (-not $window) { throw 'Minecraft window not found. Open the Minecraft Java game window and try again.' }
if ([McCaptureWin32]::IsIconic($window.MainWindowHandle)) { throw 'Minecraft is minimized. Restore its window before taking a screenshot.' }
$rect = New-Object -TypeName 'McCaptureWin32+RECT'
if (-not [McCaptureWin32]::GetClientRect($window.MainWindowHandle, [ref]$rect)) { throw 'Could not read Minecraft window bounds.' }
$width = $rect.Right - $rect.Left
$height = $rect.Bottom - $rect.Top
if ($width -lt 320 -or $height -lt 200) { throw 'Minecraft window is too small to capture.' }
$origin = New-Object -TypeName 'McCaptureWin32+POINT'
$origin.X = 0
$origin.Y = 0
if (-not [McCaptureWin32]::ClientToScreen($window.MainWindowHandle, [ref]$origin)) { throw 'Could not locate Minecraft window on screen.' }
$bitmap = New-Object System.Drawing.Bitmap($width, $height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
try {
  $graphics.CopyFromScreen($origin.X, $origin.Y, 0, 0, $bitmap.Size)
  if ($bitmap.Width -gt ${maxWidth}) {
    $scaledHeight = [Math]::Max(1, [int][Math]::Round($bitmap.Height * ${maxWidth} / $bitmap.Width))
    $scaled = New-Object System.Drawing.Bitmap(${maxWidth}, $scaledHeight)
    $scaledGraphics = [System.Drawing.Graphics]::FromImage($scaled)
    try {
      $scaledGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $scaledGraphics.DrawImage($bitmap, 0, 0, ${maxWidth}, $scaledHeight)
    } finally { $scaledGraphics.Dispose() }
    $bitmap.Dispose()
    $bitmap = $scaled
  }
  $bitmap.Save('${escapedOutput}', [System.Drawing.Imaging.ImageFormat]::Jpeg)
  Write-Output (ConvertTo-Json -Compress @{ width = $bitmap.Width; height = $bitmap.Height })
} finally {
  $graphics.Dispose()
  $bitmap.Dispose()
}
`
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  try {
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
      windowsHide: true, timeout: 15_000, maxBuffer: 1024 * 1024
    })
    const dimensions = JSON.parse(stdout.trim().split(/\r?\n/).at(-1))
    const data = await readFile(output)
    return { data, width: dimensions.width, height: dimensions.height, mimeType: 'image/jpeg' }
  } finally {
    await rm(output, { force: true }).catch(() => {})
  }
}
