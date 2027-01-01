#!/usr/bin/env bash
# Validation driver: session → prompt → stream → event summary.
# Usage: ./scripts/validate-turn.sh "<report text>"
set -euo pipefail
BASE=http://localhost:3020
REPORT="$1"
SID=$(curl -s -m 10 -X POST $BASE/api/agent/session | python3 -c 'import sys,json;print(json.load(sys.stdin)["sessionId"])')
echo "session: $SID"
curl -s -m 10 -X POST $BASE/api/agent/prompt/$SID -H 'content-type: application/json' \
	-d "$(python3 -c 'import sys,json;print(json.dumps({"message":sys.argv[1]}))' "$REPORT")" > /dev/null
# stream until done/error event appears
python3 - "$SID" <<'PYEOF'
import json, sys, urllib.request

sid = sys.argv[1]
url = f"http://localhost:3020/api/agent/stream/{sid}"
events = []
with urllib.request.urlopen(url, timeout=180) as resp:
    kind = None
    for raw in resp:
        line = raw.decode("utf-8").rstrip("\n")
        if line.startswith("event: "):
            kind = line[7:]
        elif line.startswith("data: ") and kind:
            try:
                payload = json.loads(line[6:])
            except json.JSONDecodeError:
                payload = {"raw": line[6:]}
            events.append((kind, payload))
            if kind in ("done", "error"):
                break

deltas = "".join(payload.get("text", "") for k, payload in events if k == "delta" and isinstance(payload, dict))
print("=== TOOL EVENTS ===")
for k, payload in events:
    if k == "tool" and isinstance(payload, dict):
        r = payload.get("result")
        brief = json.dumps(r)[:300] if not isinstance(r, str) else r[:300]
        print(f"[{payload.get('name')}] {payload.get('state')} -> {brief}")
    elif k == "error":
        print("ERROR:", payload)
print()
print("=== AGENT REPLY ===")
print(deltas if deltas else "(no deltas)")
print()
print("=== DONE META ===")
for k, payload in events:
    if k in ("done", "error"):
        print(k, json.dumps(payload))
PYEOF
