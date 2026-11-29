"""Pack the browser compiler's imported modules from a verified upstream Mathlib layer."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "lean"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("upstream", type=Path, help="upstream lean-mathlib directory")
parser.add_argument("imports", type=Path, help="compiler output containing CERTDEPS followed by comma-separated module names")
options = parser.parse_args()
source = json.loads((options.upstream / "real-analysis-layer.json").read_text())
core = json.loads((root / "runtime/lean-wasm/core-layer.json").read_text())
if source["leanCommit"] != core["leanCommit"] or source["mathlibCommit"] != "de3a9cf33016bbb6d15880d7680643f7ca2d25ba":
    raise ValueError("Incompatible Lean or Mathlib builds")
output = options.imports.read_text(encoding="utf8")
if output.startswith("{"):
    output = json.loads(output)["output"]
modules = {m.replace(".", "/") for m in output.split("CERTDEPS ", 1)[1].splitlines()[0].split(",")}
core_files = set(core["files"])
target = root / "runtime/lean-mathlib"
target.mkdir(exist_ok=True)
packs, files, hashes = [], [], {}
data, entries = bytearray(), []


def flush():
    if not entries:
        return
    compressed = gzip.compress(data, compresslevel=6, mtime=0)
    digest = hashlib.sha256(compressed).hexdigest()
    name = "geometry-" + digest[:20] + ".pack"
    (target / name).write_bytes(compressed)
    hashes[name] = digest
    packs.append(dict(file=name, bytes=len(data), compressedBytes=len(compressed), entries=list(entries)))
    entries.clear()
    data.clear()


for pack in source["packs"]:
    original = gzip.decompress((options.upstream / pack["file"]).read_bytes())
    for entry in pack["entries"]:
        path = entry["path"]
        if path.split(".", 1)[0] not in modules or path in core_files:
            continue
        if len(data) + entry["bytes"] > 12 * 1024 * 1024:
            flush()
        start, size = entry["offset"], entry["bytes"]
        entries.append(dict(path=path, offset=len(data), bytes=size))
        files.append(path)
        data.extend(original[start:start + size])
flush()
if not {"Mathlib/Tactic/Linarith.olean", "Mathlib/Analysis/Real/Sqrt.olean"} <= set(files):
    raise ValueError("Missing the geometry library's required imports")
module_count = len({f.split(".", 1)[0] for f in files})
manifest = dict(source, files=files, packs=packs, modules=module_count, dependencyModules=module_count,
                bytes=sum(p["bytes"] for p in packs), compressedBytes=sum(p["compressedBytes"] for p in packs))
name = "real-analysis-layer.json"
encoded = json.dumps(manifest, separators=(",", ":")).encode()
(target / name).write_bytes(encoded)
hashes[name] = hashlib.sha256(encoded).hexdigest()
(root / "mathlib-integrity.js").write_bytes(("self.mathlibIntegrity = " + json.dumps(hashes, indent=2) + ";\n").encode())
print(len(packs), "packs,", len(files), "files,", manifest["compressedBytes"], "compressed bytes")
