"""Cuts the recorded battle sounds from CC0 packs (see CREDITS.md) into public/assets/sounds.

Usage: python3 tools/build-sounds.py RAW, where RAW holds `punch`, `clash`, `yell` and `death`: the unpacked files of each pack.
Needs GStreamer (gst-launch-1.0). Each clip is trimmed, brought to one loudness, and saved as a small mono mp3.
"""
import array
import math
import pathlib
import subprocess
import sys
import tempfile
import wave

RATE = 44100
STEP = RATE // 100
PEAK = 26000
OUT = pathlib.Path(__file__).parent.parent / 'public/assets/sounds'

SHORT_GRUNTS = '1yell1 1yell10 1yell12 1yell13 1yell14 1yell2 1yell7 1yell8 2yell1 2yell10 3grunt1 3grunt3'.split()
EFFORTS = '1yell15 1yell9 1yell16 3grunt4 3grunt5 3yell3'.split()
WAR_CRIES = '3yell1 3yell10 3yell14 3yell2 yell1 yell10 yell2 yell5 2yell8'.split()
DEATHS = [(0.45, 1.4), (3.95, 2.1), (14.4, 1.6), (20.35, 1.2), (23.8, 1.9), (27.5, 1.0), (31.5, 1.0), (35.9, 1.3), (47.3, 1.45)]
LONGEST = 2.2


def launch(*pipeline):
    subprocess.run(['gst-launch-1.0', '-q', *map(str, pipeline)], check=True)


def decode(source, work):
    target = work / 'decoded.wav'
    launch('filesrc', f'location={source}', '!', 'decodebin', '!', 'audioconvert', '!', 'audioresample', '!',
           f'audio/x-raw,format=S16LE,channels=1,rate={RATE}', '!', 'wavenc', '!', 'filesink', f'location={target}')
    with wave.open(str(target)) as clip:
        return array.array('h', clip.readframes(clip.getnframes()))


def loudness(samples):
    return [math.sqrt(sum(x * x for x in samples[i:i + STEP:4]) / (STEP / 4)) for i in range(0, len(samples) - STEP, STEP)]


def trimmed(samples):
    levels = loudness(samples)
    heard = [i for i, level in enumerate(levels) if level > max(levels) * 0.07]
    start = max(0, heard[0] - 1) * STEP
    end = min((heard[-1] + 5) * STEP, start + int(LONGEST * RATE))
    return samples[start:end]


def finished(samples):
    """One loudness for every clip, and a short fade so that no clip ends with a click."""
    samples = trimmed(samples)
    gain = PEAK / max(abs(x) for x in samples)
    fade = min(len(samples), RATE // 25)
    last = len(samples)
    return array.array('h', (int(x * gain * min(1, (last - i) / fade)) for i, x in enumerate(samples)))


def save(name, samples, work):
    raw = work / 'clip.wav'
    with wave.open(str(raw), 'wb') as clip:
        clip.setparams((1, 2, RATE, 0, 'NONE', ''))
        clip.writeframes(finished(samples).tobytes())
    launch('filesrc', f'location={raw}', '!', 'wavparse', '!', 'audioconvert', '!', 'lamemp3enc', 'target=bitrate', 'bitrate=64',
           'cbr=true', '!', 'filesink', f'location={OUT / name}.mp3')


def deepness(samples):
    """Fewer crossings of the zero line means a deeper sound: a thud, not a slap."""
    samples = trimmed(samples)
    return sum((a < 0) != (b < 0) for a, b in zip(samples, samples[1:])) / len(samples)


def main(raw):
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        work = pathlib.Path(folder)
        punches = sorted((decode(f, work) for f in sorted((raw / 'punch').iterdir())), key=deepness)
        kinds = {
            'punch': punches[:8],
            'clash': [decode(f, work) for f in sorted((raw / 'clash').iterdir())][:8],
            'grunt': [decode(raw / 'yell' / f'{name}.wav', work) for name in SHORT_GRUNTS],
            'effort': [decode(raw / 'yell' / f'{name}.wav', work) for name in EFFORTS],
            'warcry': [decode(raw / 'yell' / f'{name}.wav', work) for name in WAR_CRIES],
        }
        deaths = decode(next((raw / 'death').iterdir()), work)
        kinds['death'] = [deaths[int(at * RATE):int((at + seconds) * RATE)] for at, seconds in DEATHS]
        for kind, clips in kinds.items():
            for number, clip in enumerate(clips, 1):
                save(f'{kind}-{number}', clip, work)
            print(kind, len(clips), [round(len(trimmed(clip)) / RATE, 2) for clip in clips])


main(pathlib.Path(sys.argv[1]))
