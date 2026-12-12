# Build BH: writes the Kokoro voice pack the page loads once (Shofar voices.pack). One file holds everything the in-page speech engine needs:
# onnxruntime-web (JS + wasm), the espeak-ng phonemizer (JS), the Kokoro 82M int8 model and the style vectors of the ten radio voices.
# usage: python3 tools/voicepack.py [out]   (model files in ~/tts or $KOKORO_DIR: kokoro-v1.0.int8.onnx, voices-v1.0.bin from the kokoro-onnx GitHub releases)
import json, os, struct, sys, importlib.util
import numpy as np
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
D = os.environ.get('KOKORO_DIR', os.path.expanduser('~/tts'))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'dist', 'Shofar voices.pack')   # not in git (110 MB): build it, or take it from Downloads\Shofar\Tools
# the same voice per speaker as the recorded radio lines (tools/voices.py)
spec = importlib.util.spec_from_file_location('kv', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voices.py'))
src = open(spec.origin).read()
VOICE = eval(src[src.index('VOICE = ') + 8:src.index('\nIPA = ')].replace("os.environ.get('PILOT', 'am_adam')", "'am_adam'").replace("'en-gb' if 'am_adam'.startswith('b') else 'en-us'", "'en-us'"))
ipa_src = src[src.index('IPA = ') + 6:src.index('\nPAT = ')]; IPA = eval(ipa_src[:ipa_src.rindex('}') + 1])
voices = np.load(os.path.join(D, 'voices-v1.0.bin'))
speakers = ['ctlA', 'ctlB', 'zev71', 'zev72', 'zev73', 'kinor', 'benayahu', 'yehoshua', 'yoav', 'exch', 'wing']
vbytes, vmeta = b'', {}
for i, s in enumerate(speakers):
    vid, lang = VOICE[s]; arr = voices[vid].reshape(510, 256).astype('<f4'); vmeta[s] = {'id': vid, 'lang': 'en-us' if lang == 'en-us' else 'en', 'i': i}; vbytes += arr.tobytes()
from kokoro_onnx.config import DEFAULT_VOCAB
nm = os.path.join(root, 'node_modules')
# The page opens from disk (file://), where Chrome and Edge refuse module workers and import() of blob URLs. So each library's ES module is turned
# into a classic script: its export list becomes the value of an async function (which also allows any top-level await), set on self.
import re
def classic(path, name):
    js = open(path, encoding='utf-8').read(); js = re.sub(r'\n?//# sourceMappingURL=\S*\s*$', '', js); m = re.search(r'export\s*\{([^}]*)\}\s*;?\s*$', js); assert m, path
    exp = ','.join(f"{(p.split(' as ') + [p])[1].strip()}:{p.split(' as ')[0].strip()}" for p in m.group(1).split(','))
    body = js[:m.start()].replace('import.meta.url', 'self.location.href'); assert 'import.meta' not in body and not re.search(r'(^|[;}])\s*import\s*[{*\w]', body[:4000])
    return f'self.{name}=(async()=>{{{body}\nreturn {{{exp}}};}})();'.encode()
def ortjs():   # onnxruntime-web 1.18 core: a classic script with the single-thread loader inside. Its loader is handed the wasm bytes (self.__ortWasm) instead of fetching them.
    js = open(os.path.join(nm, 'onnxruntime-web/dist/ort.wasm-core.min.js'), encoding='utf-8').read(); hook = '(o?an:at)({locateFile:'; assert js.count(hook) == 1
    return js.replace(hook, '(o?an:at)({instantiateWasm:(im,cb)=>{WebAssembly.instantiate(self.__ortWasm,im).then(r=>cb(r.instance,r.module));return{}},locateFile:').encode()
parts = [('ort', ortjs()),
         ('wasm', open(os.path.join(nm, 'onnxruntime-web/dist/ort-wasm-simd.wasm'), 'rb').read()),
         ('phon', classic(os.path.join(nm, 'phonemizer/dist/phonemizer.js'), '__phon')),
         ('model', open(os.path.join(D, 'kokoro-v1.0.int8.onnx'), 'rb').read()),
         ('voices', vbytes)]
off, idx = 0, {}
for n, b in parts: idx[n] = [off, len(b)]; off += len(b)
hdr = json.dumps({'v': 4, 'made': 'Kokoro 82M v1.0 int8, onnxruntime-web 1.18.0, phonemizer 1.2.1', 'parts': idx, 'voices': vmeta, 'vocab': DEFAULT_VOCAB, 'ipa': IPA}, ensure_ascii=False).encode()
with open(out, 'wb') as f:
    f.write(b'SHOFARVP1\n'); f.write(struct.pack('<I', len(hdr))); f.write(hdr)
    for n, b in parts: f.write(b)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB', {k: round(v[1] / 1e6, 2) for k, v in idx.items()})
