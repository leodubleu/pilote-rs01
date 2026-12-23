// Tous les sons sont fabriqués à la volée : aucun fichier audio.
export function creerSons() {
  let ctx = null, general, moteur, sifflet, coupeMoteur, gainMoteur, gainSifflet, gainPneus, bruit, actif = true, volume = .5, dernierChoc = 0;
  function reveiller() {                       // le son n'est permis qu'après un geste
    if (!actif) return;
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    general = ctx.createGain(); general.gain.value = volume;
    const limite = ctx.createDynamicsCompressor(); general.connect(limite); limite.connect(ctx.destination);
    const gain = (v, vers) => { const g = ctx.createGain(); g.gain.value = v; g.connect(vers); return g; };
    const osc = (type, vers) => { const o = ctx.createOscillator(); o.type = type; o.connect(vers); o.start(); return o; };
    // Petit moteur électrique : un bourdon filtré et le sifflement des engrenages.
    gainMoteur = gain(0, general); coupeMoteur = ctx.createBiquadFilter(); coupeMoteur.type = 'lowpass'; coupeMoteur.connect(gainMoteur);
    moteur = osc('sawtooth', coupeMoteur);
    gainSifflet = gain(0, general); sifflet = osc('triangle', gainSifflet);
    const t = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = t.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    bruit = t;
    const b = ctx.createBufferSource(); b.buffer = t; b.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 2.5;
    gainPneus = gain(0, general); b.connect(f); f.connect(gainPneus); b.start();
  }
  const note = (hz, quand, duree, force = .16, type = 'triangle') => {
    if (!ctx || !actif) return;
    const t = ctx.currentTime + quand, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz; o.connect(g); g.connect(general);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(force, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + duree);
    o.start(t); o.stop(t + duree + .02); o.onended = () => g.disconnect();
  };
  const viser = (p, v, k = .05) => p.setTargetAtTime(v, ctx.currentTime, k);
  return {
    reveiller,
    regler(a, v) {
      actif = a; volume = v;
      if (!ctx) return;
      viser(general.gain, actif ? volume : 0, .03);
    },
    /** `vitesse` en cm/s, `gaz` et `crisse` de 0 à 1. */
    rouler(vitesse, gaz, crisse) {
      if (!ctx) return;
      const v = Math.min(1, Math.abs(vitesse) / 120), marche = v > .01 || gaz > .01;
      viser(moteur.frequency, 58 + v * 190 + gaz * 24); viser(coupeMoteur.frequency, 260 + v * 900 + gaz * 500);
      viser(gainMoteur.gain, marche ? .05 + gaz * .09 + v * .03 : 0, .07);
      viser(sifflet.frequency, 420 + v * 1500); viser(gainSifflet.gain, marche ? v * .022 : 0, .07);
      viser(gainPneus.gain, crisse * .16, .04);
    },
    choc(force) {
      if (!ctx || !actif || ctx.currentTime - dernierChoc < .18) return;
      dernierChoc = ctx.currentTime;
      const t = ctx.currentTime, b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      b.buffer = bruit; f.type = 'lowpass'; f.frequency.value = 500 + force * 1100;
      g.gain.setValueAtTime(.15 + force * .45, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
      b.connect(f); f.connect(g); g.connect(general); b.start(t, Math.random() * .5, .2); b.onended = () => g.disconnect();
    },
    depart() { note(880, 0, .16); },
    tour() { note(660, 0, .12); note(880, .1, .2); },
    record() { [523, 659, 784, 1047].forEach((h, i) => note(h, i * .1, i === 3 ? .5 : .16, .18)); },
  };
}

export const sons = creerSons();
