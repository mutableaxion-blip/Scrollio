# A tiny local web server for the kit, for a Windows computer with neither Node nor Python.
# Started by "Start the kit (Windows).bat". Serves this project's folder at http://localhost:<port>/ and nowhere else.
param([int]$Port = 8377)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json'; '.wasm'='application/wasm'; '.task'='application/octet-stream'; '.woff2'='font/woff2'; '.txt'='text/plain; charset=utf-8';
  '.jpg'='image/jpeg'; '.png'='image/png'; '.mp4'='video/mp4'; '.webm'='video/webm' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Hand Kit is open at  http://localhost:$Port/   (close this window to close the server)"
Start-Process "http://localhost:$Port/"
while ($listener.IsListening) {
  $context = $listener.GetContext()
  $response = $context.Response
  try {
    $path = [System.Uri]::UnescapeDataString($context.Request.Url.AbsolutePath)
    if ($path.EndsWith('/')) { $path += 'index.html' }
    $file = [System.IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
    if ($file.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $file -PathType Leaf)) {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      if ($types.ContainsKey($ext)) { $response.ContentType = $types[$ext] } else { $response.ContentType = 'application/octet-stream' }
      $response.Headers.Add('Cache-Control', 'no-cache')
      $response.ContentLength64 = $bytes.Length
      $response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $response.StatusCode = 404 }
  } catch { $response.StatusCode = 500 }
  finally { $response.Close() }
}
