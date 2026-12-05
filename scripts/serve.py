"""Local dev server for the site: static files with HTTP Range support (audio seeking needs it)
and no caching, so edits show up on reload. Usage: python3 scripts/serve.py [port]

It also backs the dashboard's local mode: /__dev/list and /__dev/commit read and write files
under articles/ and drafts/ only, and only for requests from this machine. The live site has no such
endpoints; there the dashboard commits through the GitHub API instead."""
import base64
import json
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WRITABLE = [os.path.realpath(os.path.join(ROOT, d)) for d in ("articles", "drafts")]
WRITABLE_FILES = [os.path.realpath(os.path.join(ROOT, "sitemap.xml"))]


def safe_article_path(rel):
    """Resolve a repo-relative path and refuse anything outside articles/ and drafts/."""
    full = os.path.realpath(os.path.join(ROOT, rel))
    if full not in WRITABLE_FILES and not any(full.startswith(d + os.sep) for d in WRITABLE):
        raise ValueError(f"path outside articles/ and drafts/: {rel}")
    return full


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _local_only(self):
        if self.client_address[0] not in ("127.0.0.1", "::1"):
            self.send_error(403)
            return False
        return True

    def _json(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/__dev/list":
            if not self._local_only():
                return
            prefix = parse_qs(url.query).get("prefix", ["articles/"])[0]
            files = []
            for top in WRITABLE:
                for base, _, names in os.walk(top):
                    for n in names:
                        rel = os.path.relpath(os.path.join(base, n), ROOT).replace(os.sep, "/")
                        if rel.startswith(prefix) and not n.startswith("."):
                            files.append(rel)
            return self._json(200, {"files": sorted(files)})
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/__dev/commit":
            return self.send_error(404)
        if not self._local_only():
            return
        try:
            payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            for change in payload.get("changes", []):
                full = safe_article_path(change["path"])
                if change.get("delete"):
                    if os.path.isfile(full):
                        os.remove(full)
                        try:
                            os.rmdir(os.path.dirname(full))
                        except OSError:
                            pass  # folder still has files
                else:
                    os.makedirs(os.path.dirname(full), exist_ok=True)
                    with open(full, "wb") as f:
                        f.write(base64.b64decode(change["base64"]))
            return self._json(200, {"ok": True})
        except Exception as e:  # report to the dashboard instead of dropping the connection
            return self._json(400, {"ok": False, "error": str(e)})

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def send_head(self):
        rng = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        m = re.match(r"bytes=(\d*)-(\d*)$", rng.strip())
        size = os.path.getsize(path)
        if not m:
            self.send_error(416)
            return None
        start = int(m.group(1)) if m.group(1) else max(0, size - int(m.group(2) or 0))
        end = int(m.group(2)) if m.group(1) and m.group(2) else size - 1
        end = min(end, size - 1)
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return None
        f = open(path, "rb")
        f.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        self._remaining = end - start + 1
        return f

    def copyfile(self, source, outputfile):
        remaining = getattr(self, "_remaining", None)
        if remaining is None:
            return super().copyfile(source, outputfile)
        while remaining > 0:
            chunk = source.read(min(64 * 1024, remaining))
            if not chunk:
                break
            try:
                outputfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError):
                break
            remaining -= len(chunk)
        self._remaining = None


if __name__ == "__main__":
    # 5280, not 5173: the majikkuhando project already serves on 5173.
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5280
    Handler.extensions_map.update({".m4a": "audio/mp4", ".wav": "audio/wav"})
    print(f"Serving {ROOT} on http://localhost:{port}")
    ThreadingHTTPServer(("", port), Handler).serve_forever()
