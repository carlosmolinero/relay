"""Relay's offline Whisper adapter. Emit only the transcript on stdout."""
import sys
from faster_whisper import WhisperModel

def timestamp(seconds):
    minutes, millis = divmod(round(seconds * 1000), 60000)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02}:{minutes:02}:{millis // 1000:02},{millis % 1000:03}"

def main():
    model, path, language, task, fmt = sys.argv[1:]
    recognizer = WhisperModel(model, device="cpu", compute_type="int8", local_files_only=True)
    segments, _ = recognizer.transcribe(path, language=language or None, task=task)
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
