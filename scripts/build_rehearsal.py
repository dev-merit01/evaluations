"""Build the private browser rehearsal using the same audited Python domain module as Django."""

import argparse, json, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from board.domain import build_seed, visible

p = argparse.ArgumentParser()
p.add_argument("destination", type=Path)
p.add_argument("pyodide", type=Path, help="Unpacked pyodide 0.27.7 npm package")
a = p.parse_args()
out = a.destination
out.mkdir(parents=True, exist_ok=True)
for n in ["index.html", "theme.css", "extra.css", "icons.js", "reporting.js", "app.js"]:
    shutil.copy2(ROOT / "web" / n, out / n)
shutil.copy2(ROOT / "web/private-rehearsal.js", out / "transport.js")
shutil.copy2(ROOT / "board/domain.py", out / "domain.py")
runtime = out / "runtime"
runtime.mkdir(exist_ok=True)
for n in (
    "pyodide.mjs",
    "pyodide.asm.js",
    "pyodide.asm.wasm",
    "python_stdlib.zip",
    "pyodide-lock.json",
):
    shutil.copy2(a.pyodide / n, runtime / n)
s = build_seed()
(out / "seed.json").write_text(
    json.dumps(dict(state=s, role="manager", revision=0), separators=(",", ":"))
)
(out / "initial.json").write_text(
    json.dumps(visible(s, "manager"), separators=(",", ":"))
)
