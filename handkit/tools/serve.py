"""A tiny local web server for the kit:  python tools/serve.py [port]
A browser lets a page use the camera only from an address that starts with https or localhost,
so the kit is opened through this server and not by double-clicking index.html."""
import os, sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8377

class Handler(SimpleHTTPRequestHandler):
    # Set by hand: some computers report the wrong kind for .js and .mjs files, and a browser then refuses the code.
    extensions_map = {'': 'application/octet-stream', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
                      '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
                      '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
                      '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm'}
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def log_message(self, *args):
        pass

print(f'Hand Kit is open at  http://localhost:{PORT}/   (Ctrl+C closes the server)')
ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
