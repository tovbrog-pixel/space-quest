# Records the radio lines in src/lines.json with the Kokoro speech model. Hebrew words get hand-written phonemes.
# usage: python3 tools/voices.py [line ids...]   (model files in ~/tts or $KOKORO_DIR)
import json, os, re, subprocess, sys
import soundfile as sf, numpy as np
from kokoro_onnx import Kokoro
D = os.environ.get('KOKORO_DIR', os.path.expanduser('~/tts'))
k = Kokoro(os.path.join(D, 'kokoro-v1.0.onnx'), os.path.join(D, 'voices-v1.0.bin'))
VOICE = {'ctlA': ('am_michael', 'en-us'), 'ctlB': ('bf_emma', 'en-gb'), 'zev71': ('bm_george', 'en-gb'), 'zev72': ('af_bella', 'en-us'), 'zev73': ('am_fenrir', 'en-us'),
         'kinor': ('af_sarah', 'en-us'), 'benayahu': ('bm_lewis', 'en-gb'), 'yehoshua': ('bf_isabella', 'en-gb'), 'exch': ('am_eric', 'en-us'), 'wing': ('am_puck', 'en-us'),
         'yoav': ('am_echo', 'en-us'), 'tutor': ('am_onyx', 'en-us'), 'warn': ('af_nicole', 'en-us'), 'pilot': (os.environ.get('PILOT', 'am_adam'), 'en-gb' if os.environ.get('PILOT', 'am_adam').startswith('b') else 'en-us')}
IPA = {"arba-echad": "ˈɑːɹbɑː eɪhˈɑːd", "sheva-echad": "ʃˈɛvɑː eɪhˈɑːd", "sheva-shtayim": "ʃˈɛvɑː ʃtˈaɪjim", "sheva-shalosh": "ʃˈɛvɑː ʃɑːlˈoʊʃ",
       "Sheva-echad": "ʃˈɛvɑː eɪhˈɑːd", "Sheva-shtayim": "ʃˈɛvɑː ʃtˈaɪjim", "B'hatzlacha": "bəhɑːtslˈɑːhɑː", "Mazal tov": "mˈɑːzɑːl tˈoʊv",
       "Shofar": "ʃoʊfˈɑːɹ", "Magen": "mɑːɡˈɛn", "Kibalti": "kibˈɑːlti", "kibalti": "kibˈɑːlti", "Todah": "toʊdˈɑː", "Shilo": "ʃiːlˈoʊ", "Gilad": "ɡiːlˈɑːd", "Zevulun": "zəvuːlˈuːn",
       "Yehoshua": "jəhoʊʃˈuːɑː", "Benayahu": "bənɑːjˈɑːhuː", "Yoav": "joʊˈɑːv", "Kinor": "kinˈoʊɹ", "Ken": "kˈɛn", "rega": "ɹˈɛɡɑː", "Gidons": "ɡidˈoʊnz", "Shalom": "ʃɑːlˈoʊm", "bow": "bˈaʊ"}   # bow: the ship's front, never the ribbon
PAT = re.compile(r"(?<![\w'])(" + "|".join(re.escape(w) for w in sorted(IPA, key=len, reverse=True)) + r")(?![\w-])")
def phonemes(text, lang):
    out, pos = [], 0
    for m in PAT.finditer(text):
        seg = text[pos:m.start()]
        if seg.strip(): out.append(k.tokenizer.phonemize(seg, lang))
        out.append(IPA[m.group(1)]); pos = m.end()
    tail = text[pos:]
    if tail.strip(): out.append(k.tokenizer.phonemize(tail, lang))
    return re.sub(r"\s+", " ", " ".join(out)).strip()
root = os.path.join(os.path.dirname(__file__), '..')
data = json.load(open(os.path.join(root, 'src/lines.json')))
ids = sys.argv[1:] or list(data['lines'])
os.makedirs(os.path.join(root, 'audio'), exist_ok=True)
for i in ids:
    ln = data['lines'][i]
    if ln['v'] == 'tutor' and not os.environ.get('TUTOR'): continue   # Shofar Lead is recorded with Chatterbox; TUTOR=1 makes Kokoro stand-ins for testing
    if ln['v'] == 'pilot' and not os.environ.get('PILOT'): continue   # the pilot is Tov's own voice via Chatterbox: tools/pilot.sh
    voice, lang = VOICE[ln['v']]
    ph = phonemes(ln['t'], lang)
    a, sr = k.create(ph, voice=voice, speed=1.08, lang=lang, is_phonemes=True)
    a = np.concatenate([np.zeros(int(sr * 0.08), np.float32), a, np.zeros(int(sr * 0.12), np.float32)])
    wav = f'/tmp/{i}.wav'; sf.write(wav, a, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '48k', os.path.join(root, 'audio', i + '.mp3')], check=True)
    print(i, ln['v'], f'{len(a) / sr:.1f}s', ph[:70])
