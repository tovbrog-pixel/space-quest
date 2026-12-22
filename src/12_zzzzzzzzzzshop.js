// ===== CC: CREDITS AND THE WORKSHOP (Tov, 17 Dec: "First, we need to earn credits. Second, we need a path to getting recovered tech"; recovered tech should give
// "better weapons, better sensors, shields, improved engines, maybe better jamming if we get intel on enemy systems, maps to other sectors when we finally develop them") =====
// He then kept CC to a first slice ("let's not get ahead of ourselves"): missions, trade routes and salvageable raider wrecks wait for a later build and for other sectors.
// EARNING: a bounty for each hostile you kill (SHOP.pay: raider 200 since CL, 60 before, range raider 25, range drone 10, the Zevach 1500) and salvage sales (12_zzzzzzzzzsalv.js).
// Tov turned down a fee for winning range exercises (17 Dec: "No, I don't like that idea"). Credits show on the glass for a few seconds when they change.
// THE PATH TO RECOVERED TECH: strip a derelict, dock anywhere, and choose for each item: sell it, or pay the base workshop to fit it. Each kind fits once and stays
// fitted between flights. Comm menu "Workshop: fit ...", or "Computer, fit upgrades" (fits everything aboard you can pay for), "Computer, workshop" (what is fitted).
//   capacitor ring -> WEAPONS: a gun burst costs 1/1.3 of the energy.     sensor lens array -> SENSORS: radar range 40 to 50 km.
//   shield coil -> SHIELDS: capacity up 25%.                               reactor core -> ENGINES: boost lasts 30% longer.
//   ship's log memory -> JAMMING: burn-through distances down 20%.         navigation core -> MAPS: fixes the nearest uncharted derelict; sector maps later.
// First-pass numbers, all in SHOP. Log lines start "CREDITS" and "WORKSHOP".
const SHOP = { pay: { raider: 200, pod: 40, rangeRaider: 25, drone: 10, zevach: 1500, range: 150, rangeAgain: 50 }, won: new Set(), earned: { bounty: 0, range: 0 }, flashT: -99, flash: '',
  fit: { cap: ['WEAPONS', 'a gun burst costs less energy', 150], lens: ['SENSORS', 'radar range 50 kilometres', 200], coil: ['SHIELDS', 'shield capacity up a quarter', 250], core: ['ENGINES', 'boost lasts longer', 300], log: ['JAMMING', 'burn-through distances down a fifth', 100], nav: ['MAPS', 'the nearest uncharted derelict fixed', 0] },
  k: { gun: 1.3, radar: 1.25, shield: 1.25, boost: 1.3, burn: 0.8 } };
const shopHas = k => SALV.fits.includes(k);
function shopGunCost() { return shopHas('cap') ? 0.1 / SHOP.k.gun : 0.1; }
function shopShield() { return shopHas('coil') ? 600 * SHOP.k.shield : 600; }
function shopBoost() { return shopHas('core') ? 7 * SHOP.k.boost : 7; }
function shopCredit(n, why) { SALV.cr += n; salvSave(); SHOP.flash = '+' + n + ' CR  ' + why.toUpperCase() + '   BALANCE ' + SALV.cr; SHOP.flashT = clockT; log('CREDITS: +' + n + ' ' + why + '; balance ' + SALV.cr); }
{ const f = kill; kill = function (e, by) { const r = f.apply(this, arguments); if (by === 'player' && e.fac === 'mid') { const P = SHOP.pay, n = e === ZEV.ent ? P.zevach : e.tacDrone ? P.drone : (typeof EWT !== 'undefined' && EWT.ents.includes(e)) ? P.rangeRaider : P.raider;
      SHOP.earned.bounty += n; shopCredit(n, 'bounty, ' + ((e.contact && e.contact.name) || e.kind)); } return r; }; }
{ const f = log; log = function (m) { const r = f(m);
    if (m === 'session ended' || /^flight ended from the cockpit/.test(String(m))) f('CREDITS: earned this flight: bounties ' + SHOP.earned.bounty + ', salvage sold ' + SALV.sold + '; balance ' + SALV.cr + '; fitted: ' + (SALV.fits.map(k => SHOP.fit[k][0].toLowerCase()).join(', ') || 'nothing')); return r; }; }
// what aboard can be fitted now, and the workshop itself
function shopCan() { return [...new Set(SALV.hold.concat(SALV.store))].filter(k => SHOP.fit[k] && !shopHas(k)); }
function shopApply(k) { if (k === 'lens') { RDR_K.range *= SHOP.k.radar; if (!RSTEPS.includes(50000)) RSTEPS.push(50000); } }
function shopFit(k, how) { const F = SHOP.fit[k], I = SALV_ITEMS[k]; if (!F || !(SALV.hold.includes(k) || SALV.store.includes(k))) return false; const take = () => { const A = SALV.hold.includes(k) ? SALV.hold : SALV.store; A.splice(A.indexOf(k), 1); }; if (!S.docked) { say('Dock at a base for the workshop'); return false; } if (shopHas(k)) { say(I[0] + ' is already fitted. Sell the spare.'); return false; }
  if (SALV.cr < F[2]) { say('Fitting the ' + I[0] + ' costs ' + F[2] + ' credits. You have ' + SALV.cr + '.'); log('WORKSHOP: ' + I[0] + ' refused, ' + SALV.cr + ' of ' + F[2] + ' credits'); return false; }
  if (k === 'nav') { const s = SALV.sites.filter(x => !x.fixed && x.items.length).sort((a, b) => salvAt(a).distanceTo(S.pos) - salvAt(b).distanceTo(S.pos))[0]; if (!s) { say('The navigation core holds no hulk you have not found. Sell it.'); return false; } take(); const d = salvAt(s).distanceTo(S.pos); salvFix(s, d); SALV.charted.push(s.id); salvSave();
    say('Navigation core read: ' + s.D.name + ', ' + Math.round(d / 1000) + ' kilometres. It is on your scanner.'); log('WORKSHOP: navigation core read at ' + (S.dockAt || 'Shilo') + ' (' + how + '): charted ' + s.D.name + ', ' + Math.round(d / 1000) + ' km'); return true; }
  take(); SALV.cr -= F[2]; SALV.fits.push(k); shopApply(k); salvSave(); sound.cue('lock'); say(F[0] + ' upgrade fitted: ' + F[1] + '. ' + F[2] + ' credits, ' + SALV.cr + ' left.'); log('WORKSHOP: fitted ' + I[0] + ' as ' + F[0] + ' (' + F[1] + ') for ' + F[2] + ' credits at ' + (S.dockAt || 'Shilo') + ' (' + how + '); balance ' + SALV.cr); return true; }
function shopFitAll(how) { if (!S.docked) { say('Dock at a base for the workshop'); return false; } const c = shopCan(); if (!c.length) { say(SALV.hold.length ? 'Nothing aboard that the workshop can fit' : 'The hold is empty'); return false; } let n = 0; const names = []; for (const k of c) if (shopFit(k, how)) { n++; names.push(SHOP.fit[k][0].toLowerCase()); }
  if (n > 1) say('Workshop fitted ' + n + ' upgrades: ' + names.join(', ') + '. ' + SALV.cr + ' credits left.'); return n > 0; }
function shopReport() { say('Fitted: ' + (SALV.fits.map(k => SHOP.fit[k][0].toLowerCase()).join(', ') || 'nothing') + '. ' + (shopCan().length ? 'Aboard and ready to fit: ' + shopCan().map(k => SALV_ITEMS[k][0]).join(', ') + '. ' : '') + SALV.cr + ' credits.'); }
for (const k of SALV.fits) shopApply(k);
for (const id of SALV.charted) { const s = SALV.sites.find(x => x.id === id); if (s && s.items.length && !s.fixed) { s.fixed = true; s.c = { name: s.D.name, he: 'שלד', cls: 'Derelict, residual energy', obj: s.obj, kind: 'B', emit: 0, r: (s.D.len || 80) * 0.5, plan: 'mark', derelict: s, vox: true, sq: { mode: 'silent', code: '', call: s.D.name.toUpperCase(), type: 'Derelict hull', fac: 'None' } }; if (s.obj) CONTACTS.push(s.c); } }
{ const f = ewBurn; ewBurn = function (b) { const d = f(b); return shopHas('log') ? d * SHOP.k.burn : d; }; }
{ const f = commOptions; commOptions = function () { const o = f(); if (!S.docked || !o || !o.list) return o; const c = shopCan(); if (!c.length) return o; const k = c[0], F = SHOP.fit[k];
    const x = { label: 'Workshop: fit ' + SALV_ITEMS[k][0] + ' as ' + F[0] + ' (' + F[2] + ' cr)', p: 'p_radio', r: 'r_radio', act: () => shopFit(k, 'comm') }; const list = o.list.slice(); list.push(x); while (list.length > 5) list.splice(1, 1); return { who: o.who, list }; }; }
// credits on the glass for six seconds after they change, and always while docked
{ const f = drawHud; drawHud = function () { guard('hud', f); const show = clockT - SHOP.flashT < 6; if (!show || S.dead || armSurged(S)) return; const g = hudG; g.save(); g.textAlign = 'center'; g.font = '600 22px Oxanium, sans-serif'; g.fillStyle = '#ffd27a'; g.fillText(SHOP.flash, 512, 112);   /* CL: 206 sat on the message line, which speaks at every kill; the CREDITS strip carries it during a surge */ g.restore(); hudT.needsUpdate = true; }; }
VC_CMDS.push(['SENSORS', 'fit upgrades (docked: the workshop fits recovered technology)', /^(?:fit|install)(?: the| all| my)? (?:upgrades?|technology|tech|salvage|everything)$/, () => shopFitAll('voice')],
  ['SENSORS', 'workshop (what is fitted, what can be)', /^(?:workshop|upgrades|what is fitted|workshop (?:report|status))$/, () => shopReport()]);
if (Q.has('debug')) window.__shop = SHOP;
