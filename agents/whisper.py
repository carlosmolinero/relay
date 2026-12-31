"""Relay's offline Whisper adapter. Emit only the transcript on stdout."""
import sys
from pathlib import Path
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio

sys.path.append(str(Path(__file__).resolve().parent))
from audio_gate import audible

def timestamp(seconds):
    minutes, millis = divmod(round(seconds * 1000), 60000)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02}:{minutes:02}:{millis // 1000:02},{millis % 1000:03}"

def main():
    model, path, language, task, fmt = sys.argv[1:]
    if not Path(path).stat().st_size:
        return
    audio = decode_audio(path)
    if not audible(memoryview(audio), 1):
        return
    recognizer = WhisperModel(model, device="cpu", compute_type="int8", local_files_only=True)
    segments, _ = recognizer.transcribe(audio, vad_filter=True, language=language or None, task=task)
    for index, segment in enumerate(segments, 1):
        if fmt == "srt":
            print(index)
            print(timestamp(segment.start), "-->", timestamp(segment.end))
        print(segment.text.strip())
        if fmt == "srt":
            print()

if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        sys.exit(f"Whisper: {error}")
