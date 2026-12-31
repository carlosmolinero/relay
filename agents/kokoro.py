"""Offline Kokoro speech synthesis. Input is UTF-8 text, output is mono PCM."""
import sys
import wave
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

weights, catalog, voice, output = sys.argv[1:]
language = {'a': 'en-us', 'b': 'en-gb', 'e': 'es'}[voice[0]]
options = ort.SessionOptions()
options.intra_op_num_threads = 4
session = ort.InferenceSession(weights, sess_options=options, providers=['CPUExecutionProvider'])
tts = Kokoro.from_session(session, catalog)
samples, rate = tts.create(sys.stdin.read().strip(), voice=voice, lang=language)
with wave.open(output, 'wb') as wav:
    wav.setparams((1, 2, rate, 0, 'NONE', ''))
    wav.writeframes((np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes())
