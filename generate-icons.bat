@echo off
REM AI Form Autofill Extension - Icon Generation Script
REM This script generates placeholder PNG icons for the extension

echo Generating placeholder icons...
echo Please replace these with proper icons for production use.

REM Create a simple placeholder using PowerShell
powershell -Command "& {
  Add-Type -AssemblyName System.Drawing
  $sizes = @{'16'=16; '48'=48; '128'=128}
  
  foreach ($size in $sizes.Keys) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bmp)
    $graphics.Clear([System.Drawing.Color]::FromArgb(102, 126, 234))
    $font = New-Object System.Drawing.Font('Arial', $size/3, [System.Drawing.FontStyle]::Bold)
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $graphics.DrawString('AI', $font, $brush, $size/4, $size/4)
    $bmp.Save('icon${size}.png')
    $bmp.Dispose()
  }
  
  echo Icons generated successfully!
}"

echo Icon generation complete!
pause
