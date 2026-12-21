$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'assets/icon.png'
$destination = Join-Path $PSScriptRoot 'icon.ico'
$image = [System.Drawing.Image]::FromFile($source)
try {
 $entries = @()
 foreach ($size in @(16,20,24,32,40,48,64,128,256)) {
  $bitmap = [System.Drawing.Bitmap]::new($size,$size,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $stream = [System.IO.MemoryStream]::new()
  try {
   $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
   $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
   $graphics.DrawImage($image,0,0,$size,$size)
   $bitmap.Save($stream,[System.Drawing.Imaging.ImageFormat]::Png)
   $entries += [PSCustomObject]@{ Size=$size; Bytes=$stream.ToArray() }
  } finally { $stream.Dispose(); $graphics.Dispose(); $bitmap.Dispose() }
 }
 $output = [System.IO.File]::Create($destination)
 $writer = [System.IO.BinaryWriter]::new($output)
 try {
  $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$entries.Count)
  $offset = 6 + 16 * $entries.Count
  foreach ($entry in $entries) {
   $dimension = if ($entry.Size -eq 256) { 0 } else { $entry.Size }
   $writer.Write([byte]$dimension); $writer.Write([byte]$dimension)
   $writer.Write([byte]0); $writer.Write([byte]0)
   $writer.Write([uint16]1); $writer.Write([uint16]32)
   $writer.Write([uint32]$entry.Bytes.Length); $writer.Write([uint32]$offset)
   $offset += $entry.Bytes.Length
  }
  foreach ($entry in $entries) { $writer.Write([byte[]]$entry.Bytes) }
 } finally { $writer.Dispose(); $output.Dispose() }
} finally { $image.Dispose() }
