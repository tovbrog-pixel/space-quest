#include "whisper.h"
#include <cstdlib>
#include <cstring>
#include <string>
static whisper_context *ctx = nullptr; static std::string out;
extern "C" {
__attribute__((export_name("sw_alloc"))) void *sw_alloc(int n) { return malloc(n); }
__attribute__((export_name("sw_free"))) void sw_free(void *p) { free(p); }
__attribute__((export_name("sw_init"))) int sw_init(void *buf, int len) {
  whisper_context_params cp = whisper_context_default_params(); cp.use_gpu = false;
  ctx = whisper_init_from_buffer_with_params(buf, len, cp); return ctx ? 1 : 0; }
__attribute__((export_name("sw_run"))) const char *sw_run(const float *pcm, int n, int audio_ctx, const char *prompt, int max_tok) {   /* build BJ: max_tok 0 = a long note, no token limit, several segments */
  out.clear(); if (!ctx) return "";
  whisper_full_params p = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
  p.n_threads = 1; p.print_progress = false; p.print_realtime = false; p.print_timestamps = false; p.print_special = false;
  p.translate = false; p.language = "en"; p.no_context = true; p.single_segment = max_tok > 0; p.no_timestamps = true;
  p.audio_ctx = audio_ctx; p.initial_prompt = (prompt && *prompt) ? prompt : nullptr; p.suppress_blank = true; p.max_tokens = max_tok; p.temperature_inc = 0.0f; p.greedy.best_of = 1;
  if (whisper_full(ctx, p, pcm, n) != 0) return "";
  int s = whisper_full_n_segments(ctx); for (int i = 0; i < s; i++) out += whisper_full_get_segment_text(ctx, i);
  return out.c_str(); }
}
