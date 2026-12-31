"""Reject silent 16 kHz mono PCM before transcription, without extra packages."""


def audible(samples, scale):
    # Four active 20 ms frames in a 200 ms window. Ignore DC offset and
    # isolated clicks. The floor is about -55 dBFS, not a speech classifier.
    threshold = (scale * 0.0018) ** 2
    recent = []
    for pos in range(0, len(samples) - 319, 320):
        frame = samples[pos:pos + 320]
        mean = sum(frame) / 320
        power = sum(x*x for x in frame) / 320 - mean*mean
        recent.append(power > threshold)
        if len(recent) > 10:
            recent.pop(0)
        if sum(recent) >= 4:
            return True
    return False
