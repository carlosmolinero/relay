"""Generate Spanish speech from local Kitten TTS 2 Pico files."""
import os
from pathlib import Path
import sys

os.environ["HF_HUB_OFFLINE"] = "1"
from kittenml import KittenTTS
import soundfile as sf

config, voice, output = sys.argv[1:]
tts = KittenTTS(str(Path(config).parent))
audio = tts.generate(sys.stdin.read().strip(), language="es", voice=voice)
sf.write(output, audio, 24000, subtype="PCM_16")
