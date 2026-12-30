"""The strip of plain colours along the edge of every light crew picture, for what people hold."""
STRIP = dict(dark=(0.02, 0.02, 0.025), glow=(0.2, 0.6, 1.0), wand=(1.0, 0.25, 0.02), white=(0.6, 0.6, 0.6)); STRIP_H = 0.03


def strip_uv(k): return (list(STRIP).index(k) + 0.5) / len(STRIP), STRIP_H * 0.4
