"""Fail-closed heuristic inspection of public deployment files; never log matches."""
import base64
import json
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) == 2 else "dist")
if not root.is_dir() or not (root / "index.html").is_file():
    sys.exit("Missing build directory or index.")
secret = re.compile(rb'(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,}|sb_secret_[A-Za-z0-9_-]{15,}|sk-(?:proj-)?[A-Za-z0-9_-]{24,}|(?:AKIA|ASIA)[A-Z0-9]{16}|-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|xox[baprs]-[A-Za-z0-9-]{15,})')
private_link = re.compile(rb'https?://(?:docs\.google\.com/(?:document|spreadsheets|presentation|forms)/d/|drive\.google\.com/(?:file/d/|drive/(?:u/\d+/)?folders/)|(?:www\.)?notion\.so/|app\.notion\.com/p/|chatgpt\.com/(?:c/|share/|g/[^/\s"\x27]+/c/))[A-Za-z0-9_-]{16,}', re.I)
bad_path = re.compile(r'(?:^|/)(?:\.git|private-data|personal-data|production-exports|database-backups|local-backups)(?:/|$)|(?:^|/)\.env(?:\.|$)|\.(?:pem|key|p12|pfx|sqlite3?|db|dump|log|map)$', re.I)
count = 0
hits = 0
for f in sorted(root.rglob("*")):
    if f.is_symlink():
        hits += 1
        print("Rejected symlink in public build.")
        continue
    if not f.is_file():
        continue
    count += 1
    data = f.read_bytes()
    flags = set()
    if bad_path.search(f.relative_to(root).as_posix()):
        flags.add("restricted-path")
    if secret.search(data):
        flags.add("credential-signature")
    if private_link.search(data):
        flags.add("private-link-review")
    for token in re.findall(rb'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', data):
        try:
            value = token.split(b'.')[1]
            payload = json.loads(base64.urlsafe_b64decode(value + b'=' * (-len(value) % 4)))
            if isinstance(payload, dict) and payload.get("role") == "service_role":
                flags.add("privileged-jwt")
        except (ValueError, TypeError, UnicodeError):
            pass
    if flags:
        hits += 1
        print("File #%d: %s" % (count, ", ".join(sorted(flags))))
print("Public build inspected: %d files; %d require review." % (count, hits))
sys.exit(1 if hits or not count else 0)
