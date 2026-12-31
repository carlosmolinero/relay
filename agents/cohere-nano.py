"""One private llama.cpp transcription server per invocation, no cloud API."""
import http.client
import io
import json
import os
import re
import secrets
import subprocess
import sys
import wave
from pathlib import Path

import av
from itertools import chain

sys.path.append(str(Path(__file__).resolve().parent))
from audio_gate import audible


def chunks(path):
    # Decode microphone WebM/Opus and other containers to bounded mono PCM.
    rate = 16000
    limit = 25 * rate * 2
    pcm = bytearray()
    with open(path, 'rb') as raw, av.open(raw, options={'protocol_whitelist': 'pipe'}) as audio:
        if not audio.streams.audio:
            raise ValueError('No audio stream found.')
        resampler = av.AudioResampler(format='s16', layout='mono', rate=rate)
        for frame in audio.decode(audio=0):
            for block in resampler.resample(frame):
                pcm.extend(bytes(block.planes[0])[:block.samples * 2])
            while len(pcm) >= limit:
                # Cut near a quiet interval in the last five seconds.
                cut = min(range(limit-5*rate*2, limit, 640),
                          key=lambda i: sum(abs(x) for x in memoryview(pcm)[i:i+640].cast('h')))
                yield pcm[:cut]
                del pcm[:cut]
        for block in resampler.resample(None):
            pcm.extend(bytes(block.planes[0])[:block.samples * 2])
        if pcm:
            yield pcm


def transcribe(port, key, samples, language):
    wav = io.BytesIO()
    with wave.open(wav, 'wb') as out:
        out.setparams((1, 2, 16000, 0, 'NONE', ''))
        out.writeframes(samples)
    boundary = secrets.token_hex(16)
    form = ''
    if language:
        form = f'--{boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\n{language}\r\n'
    form += f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="clip.wav"\r\nContent-Type: audio/wav\r\n\r\n'
    body = form.encode() + wav.getvalue() + f'\r\n--{boundary}--\r\n'.encode()
    client = http.client.HTTPConnection('127.0.0.1', port)
    try:
        client.request('POST', '/v1/audio/transcriptions', body, {
            'Authorization': 'Bearer ' + key,
            'Content-Type': 'multipart/form-data; boundary=' + boundary})
        reply = json.load(client.getresponse())
        if 'error' in reply:
            raise ValueError(reply['error']['message'])
        return reply['text'].strip()
    finally:
        client.close()


def main():
    server, decoder, encoder, audio, language, threads = sys.argv[1:]
    if not Path(audio).stat().st_size:
        return
    clips = (part for part in chunks(audio) if audible(memoryview(part).cast('h'), 32768))
    first = next(clips, None)
    if first is None:
        return
    key = secrets.token_hex(32)
    args = [server, '-m', decoder, '--mmproj', encoder, '--host', '127.0.0.1',
            '--port', '0', '--no-ui', '-np', '1', '-c', '2048',
            '-ngl', '0', '--no-mmproj-offload', '-t', threads]
    env = {k: v for k, v in os.environ.items() if not k.startswith('LLAMA_')}
    env['LLAMA_API_KEY'] = key
    # Relay stops the adapter with SIGKILL. On Linux tie the server to it too.
    parent = os.getpid()
    def die_with_parent():
        import ctypes
        if ctypes.CDLL(None).prctl(1, 9, 0, 0, 0) or os.getppid() != parent:
            os._exit(1)

    with subprocess.Popen(args, cwd=Path(server).parent, env=env, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          preexec_fn=die_with_parent if sys.platform=='linux' else None) as proc:
        try:
            for line in proc.stdout:
                match = re.search(rb'listening on http://(?:localhost|127\.0\.0\.1):(\d+)', line)
                if match:
                    break
            else:
                raise RuntimeError('Cannot start llama-server. Check the build and both Nano GGUF files.')
            # Drain diagnostics without retaining audio or server logs.
            import threading
            def drain():
                while proc.stdout.read(8192):
                    pass
            reader = threading.Thread(target=drain, daemon=True)
            reader.start()
            for samples in chain([first], clips):
                print(transcribe(int(match[1]), key, samples, language), flush=True)
        finally:
            proc.kill()
            proc.wait()


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        sys.exit('Cohere Nano: ' + str(error))
