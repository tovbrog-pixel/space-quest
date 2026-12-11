#!/bin/sh
# Builds whisper.wasm for build AV: whisper.cpp (the copy vendored in npm smart-whisper 0.8.1) compiled for wasm32-wasi with zig (pip install ziglang),
# single-threaded with SIMD, because a page opened from a file cannot use SharedArrayBuffer threads. Output: src/12_xwhisper_wasm.js (base64).
# Model: tools/whisper-wasm/quantize (native build of examples/quantize) turns ggml-base.en.bin into ggml-base.en-q5_1.bin (60 MB, about 2x faster).
set -e
REPO=$(cd "$(dirname "$0")/../.." && pwd)
T=${T:-/tmp/wb}; mkdir -p $T/build; cd $T
[ -d package ] || { npm pack smart-whisper@0.8.1 -q; tar xzf smart-whisper-0.8.1.tgz; }
W=$T/package/whisper.cpp; Z="python3 -m ziglang"; cd build; cp "$REPO/tools/whisper-wasm/sw.cpp" .
python3 - "$W" <<'PY'
import sys; W=sys.argv[1]; s=open(W+'/src/whisper.cpp').read()
a=s.index("#ifdef _MSC_VER\n    // Convert UTF-8"); m="auto ctx = whisper_init_with_params_no_state(&loader, params);"; b=s.index(m,a)
s=s[:a]+"whisper_context * ctx = nullptr; return ctx; /* wasm: no files */\n"+s[b+len(m):]
s=s.replace("#include <thread>","namespace std { struct thread { thread() {} template<class F, class... A> thread(F&&, A&&...) {} void join() {} static unsigned hardware_concurrency() { return 1; } }; }",1).replace("#include <fstream>","",1)
open('whisper_w.cpp','w').write(s)
PY
FL="-target wasm32-wasi -O3 -msimd128 -DNDEBUG -D_WASI_EMULATED_MMAN -D_WASI_EMULATED_SIGNAL -D_WASI_EMULATED_PROCESS_CLOCKS -D_GNU_SOURCE -I$W/include -I$W/ggml/include -I$W/ggml/src -I$W/src"
for f in ggml ggml-alloc ggml-backend ggml-quants ggml-aarch64; do $Z cc $FL -std=c11 -c $W/ggml/src/$f.c -o $f.o; done
$Z c++ $FL -std=c++17 -fno-exceptions -c whisper_w.cpp -o whisper.o
$Z c++ $FL -std=c++17 -fno-exceptions -c sw.cpp -o sw.o
$Z c++ -target wasm32-wasi -O3 -msimd128 -mexec-model=reactor -fno-exceptions -s *.o -o sw.wasm -Wl,--initial-memory=536870912 -Wl,--max-memory=2147483648 -lwasi-emulated-mman -lwasi-emulated-signal -lwasi-emulated-process-clocks
node -e "const b=require('fs').readFileSync('sw.wasm').toString('base64');require('fs').writeFileSync(process.argv[1],'// whisper.cpp for wasm32-wasi, built by tools/whisper-wasm/build.sh. Single-threaded SIMD. Exports sw_alloc, sw_free, sw_init, sw_run.\\nconst WH_WASM_B64 = \\''+b+'\\';\\n')" "$REPO/src/12_xwhisper_wasm.js"
