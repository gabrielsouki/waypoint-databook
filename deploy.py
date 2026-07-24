#!/usr/bin/env python3
# =============================================================================
# Waypoint Databook — portfolio demo deploy
# Publishes the static site to Vercel through the REST API.
#
#     export VERCEL_TOKEN="..."      # or /tmp/vercel_token.txt
#     python3 deploy.py              # PREVIEW: own URL, does not touch production
#     python3 deploy.py --prod       # promotes production
#
# No Node, no GitHub: it uploads the files and that is it. Standard library only.
# The project name below drives the default domain (waypoint-databook-gsouki.vercel.app).
# =============================================================================

import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
PROJECT = "waypoint-databook-gsouki"
API = "https://api.vercel.com"

# Only what the page needs. index.html is the host page.
FILES = ["index.html", "data.js", "demo-backend.js", "config.js", "logo.js", "databook.js", "test-version.pdf"]


def token():
    t = os.environ.get("VERCEL_TOKEN", "").strip()
    if t:
        return t
    p = Path("/tmp/vercel_token.txt")
    if p.exists():
        return p.read_text(encoding="utf-8").strip()
    sys.exit("ERROR: no token. export VERCEL_TOKEN=... or /tmp/vercel_token.txt")


def call(url, tok, method="GET", body=None, binary=False, extra=None):
    h = {"Authorization": "Bearer " + tok}
    h.update(extra or {})
    data = body
    if body is not None and not binary:
        data = json.dumps(body).encode("utf-8")
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req) as r:
            b = r.read().decode("utf-8")
            return json.loads(b) if b.strip() else {}
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:400]
        raise RuntimeError(f"HTTP {e.code} — {detail}") from None


def main():
    prod = "--prod" in sys.argv or "--producao" in sys.argv
    tok = token()

    uploads = []
    for name in FILES:
        p = HERE / name
        if not p.exists():
            sys.exit(f"ERROR: missing file: {name}")
        b = p.read_bytes()
        uploads.append({"file": name, "sha": hashlib.sha1(b).hexdigest(),
                        "size": len(b), "bytes": b})
        print(f"  {name:16} {len(b):>8} bytes")

    print("Uploading…")
    for a in uploads:
        call(f"{API}/v2/files", tok, "POST", a["bytes"], True,
             {"Content-Type": "application/octet-stream",
              "x-vercel-digest": a["sha"],
              "Content-Length": str(a["size"])})

    body = {
        "name": PROJECT,
        "files": [{"file": a["file"], "sha": a["sha"], "size": a["size"]} for a in uploads],
        "projectSettings": {"framework": None},
    }
    if prod:
        body["target"] = "production"

    print("Deploying " + ("to PRODUCTION…" if prod else "as PREVIEW…"))
    dep = call(f"{API}/v13/deployments", tok, "POST", body)
    did, url = dep.get("id"), dep.get("url")
    if not did:
        sys.exit("response without id: " + json.dumps(dep)[:300])
    print(f"  {did}")

    for _ in range(80):
        st = call(f"{API}/v13/deployments/{did}", tok)
        state = st.get("readyState") or st.get("status")
        if state == "READY":
            print("\n✓ LIVE")
            print(f"  https://{url}")
            for a in (st.get("alias") or []):
                print(f"  https://{a}")
            return
        if state in ("ERROR", "CANCELED"):
            sys.exit(f"failed: {state}")
        time.sleep(3)
    print("still building — check https://vercel.com/dashboard")


if __name__ == "__main__":
    main()
