// ===== BT: the sun blinds your own EO/IR head too, and the backdrop summary goes in the log =====
// Attacking out of the sun works both ways: a raider within a few degrees of the sun, seen from your seat, drops out of the gun head's view.
{ const f = gunSees; gunSees = function (c, lim) { const k = f(c, lim); if (!k || !EW_BG.on) return k; const rel = gunRel(c, _gn1); if (rel.lengthSq() < 1) return k;
    const a = rel.normalize().angleTo(SUN) / D2R; if (a >= EW_BG.ir.sun0 + 2) return k;
    if (bgSphere(S.pos, rel, PC, PR * 1.03) < Infinity || bgSphere(S.pos, rel, ORB.moon, MOON_R) < Infinity) return k;   /* Yerushalayim or the moon covers the sun */
    if (clockT - (GUN.glareT || -99) > 10) { GUN.glareT = clockT; log('EO/IR: sun glare, ' + known(c).name + ' ' + a.toFixed(1) + ' deg from the sun'); } return ''; }; }
{ let last = ''; const f = endFlight; endFlight = function () { const s = bgSummary(); if (s && s !== last) { last = s; log(s); } return f.apply(this, arguments); }; }
