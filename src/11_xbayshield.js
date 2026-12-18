// ===== SHILO'S BAY FORCE FIELD (build AZ, 11 Dec 2026) =====
// Tov, 11 Dec: the bay mouth is see-through, with a shimmering force field that drops as a ship enters or leaves.
// A thin sheet across the mouth: faint blue ripples, brighter at the frame. It drops (about half a second) when you or any craft
// comes within 120 m of the mouth from outside, or 30 m from inside,, and comes back two seconds after the mouth is clear. Nothing collides with it.
const BAYF = { k: 1, clearT: 0 };
{ const { c, hx, hy, wall: w } = BAY, W = 2 * (hx - w), Hh = 2 * (hy - w);
  BAYF.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { t: { value: 0 }, a: { value: 1 }, asp: { value: W / Hh } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',   /* the renderer uses a log depth buffer: without these chunks the sheet is clipped away */
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float t, a, asp; varying vec2 vU;
      void main() {
#include <logdepthbuf_fragment>
 vec2 p = vec2(vU.x * asp, vU.y) * 4.0;
        float w = sin(p.x * 1.7 + t * 1.3) * sin(p.y * 2.3 - t * 1.1) + 0.6 * sin((p.x + p.y) * 2.9 + t * 2.2) + 0.4 * sin(length(p - vec2(4.0 * asp, 4.5)) * 3.1 - t * 3.0);
        float rib = pow(0.5 + 0.25 * w, 3.0);
        vec2 e = min(vU, 1.0 - vU); float edge = exp(-min(e.x * asp, e.y) * 12.0);
        float cell = smoothstep(0.86, 1.0, abs(sin(p.x * 6.2832)) ) + smoothstep(0.86, 1.0, abs(sin((p.y + 0.5 * p.x) * 6.2832)));
        float s = (0.03 + 0.14 * rib + 0.035 * cell + 0.45 * edge) * a;
        gl_FragColor = vec4(vec3(0.35, 0.7, 1.0) * s, 1.0); }`   /* additive blending multiplies by alpha: keep it 1 */ });
  BAYF.m = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), BAYF.mat); BAYF.m.position.set(c.x, c.y, BAY.mouth - 3); BAYF.m.renderOrder = 5; station.add(BAYF.m); }
function bayFieldNear(p) { const { c, hx, hy } = BAY; return Math.abs(p.x - c.x) < hx + 10 && Math.abs(p.y - c.y) < hy + 10 && p.z - BAY.mouth > -30 && p.z - BAY.mouth < 120; }   /* 120 m out, 30 m in: a shuttle parked 60 m inside does not hold it open */
function updateBayField(dt) { const t = LIFE.t; BAYF.mat.uniforms.t.value = t;
  let busy = bayFieldNear(S.pos) || BAY.phase === 'out';
  if (!busy) for (const e of ENTS) { if (!e.dead && e.obj.visible && bayFieldNear(e.obj.position)) { busy = true; break; } }
  if (!busy) for (const cr of LIFE.craft) { if (cr.obj.visible && bayFieldNear(cr.obj.position)) { busy = true; break; } }
  if (busy) BAYF.clearT = t; const want = busy || t - BAYF.clearT < 2 ? 0 : 1;
  if (want !== BAYF.want) { BAYF.want = want; if (S.pos.distanceTo(BAY.c) < 1500) sound.field(want); }
  BAYF.k = want ? Math.min(1, BAYF.k + dt / 1.2) : Math.max(0, BAYF.k - dt / 0.4);
  const flick = BAYF.k < 1 && BAYF.k > 0 ? (Math.random() < 0.5 ? 0.4 : 1) : 1;   // it stutters as it goes and comes
  BAYF.mat.uniforms.a.value = BAYF.k * flick; BAYF.m.visible = BAYF.k > 0.01; }
{ const f = updateLife; updateLife = function (dt) { guard('life', f, dt); updateBayField(dt); }; }
