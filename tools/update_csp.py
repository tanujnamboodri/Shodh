#!/usr/bin/env python3
"""Refresh the security policy (CSP) in shodh.html. Run after editing any script in it.

The policy lists a hash of each inline script, so injected code cannot run.
A script that was edited without this step will not run either.
Usage: python3 tools/update_csp.py [--check] [file]
"""
import base64, hashlib, os, re, sys

args = [a for a in sys.argv[1:] if a != "--check"]
path = args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shodh.html")
html = open(path, encoding="utf-8", newline="").read()
hashes = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(t.replace("\r\n", "\n").encode("utf-8")).digest()).decode()
          for t in re.findall(r"<script>(.*?)</script>", html, re.S)]
policy = "; ".join([
    "default-src 'none'",
    "script-src blob: " + " ".join(hashes),      # blob: = the bundled PDF.js
    "worker-src blob:",
    "style-src 'unsafe-inline'",
    "img-src data: blob:",
    "font-src data: blob:",
    "connect-src 'self' blob: http://localhost:* http://127.0.0.1:*",  # local Ollama, app server
    "object-src 'none'", "base-uri 'none'", "form-action 'none'",
])
new, n = re.subn(r'(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)',
                 lambda m: m.group(1) + policy + m.group(2), html, count=1)
if n != 1:
    sys.exit("No policy tag found in " + path)
if "--check" in sys.argv:
    sys.exit(0 if new == html else "Policy is out of date: run python3 tools/update_csp.py")
open(path, "w", encoding="utf-8", newline="").write(new)
print("Policy updated for %d scripts" % len(hashes))
