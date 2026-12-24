"""Generate speech using only local Phonon model and voice files."""
from pathlib import Path
import sys

import ptts

hub = Path(sys.prefix) / "hf" / "hub"


def snapshot(name, required):
    folder = hub / ("models--gradium--phonon-" + name) / "snapshots"
    candidates = [p for p in folder.glob("*") if (p / required).is_file()]
    if not candidates:
        sys.exit(f"Missing Phonon {name} files. Run the Phonon setup in README.md.")
    return str(max(candidates, key=lambda p: p.stat().st_mtime))


voice, output = sys.argv[1:]
tts = ptts.TTS(model=snapshot("31m-en", "model.safetensors"),
               voice_catalog=snapshot("voices", "voices.jsonl"),
               voice=voice, lang="en", device="cpu")
tts.save(output, sys.stdin.read().strip())
