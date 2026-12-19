// Themes: a whole set of looks you can put on a filter.
// Built-in themes change every look by a rule; saved themes store the looks of one filter by name.
(function (root) {
  const FIELDS = {
    colours: ['text', 'border', 'bg'],
    sizes: ['font'],
    sounds: ['sound', 'custom', 'dropSound'],
    icons: ['icon'],
    beams: ['effect']
  };

  function hsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function rgb(h, s, l) {
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  const withA = (c, a) => c.concat([a == null ? null : a]).slice(0, 4);
  const map = (c, fn) => c ? withA(fn(hsl(c.slice(0, 3))), c[3]) : c;
  const WARM = ['Red', 'Orange', 'Yellow', 'Brown', 'Pink'];
  const importance = st => (st.font || 32) + (st.sound && st.sound !== 'None' ? 6 : 0) + (st.effect && st.effect !== 'off' ? 4 : 0);

  const BUILT_IN = [
    { id: 'none', name: 'Keep as it is', by: 'No change', apply: st => ({}) },
    {
      id: 'colourblind', name: 'Colour-blind safe', by: 'Blue and orange only, told apart by brightness too',
      apply: st => {
        const cb = ([h, s, l]) => rgb(h < 75 || h > 300 ? 30 : 215, Math.max(s, 0.55), l);
        const out = { text: map(st.text, cb), border: map(st.border, cb), bg: map(st.bg, cb) };
        if (st.effect && st.effect !== 'off') out.effect = { color: WARM.includes(st.effect.color) ? 'Orange' : st.effect.color === 'White' || st.effect.color === 'Grey' ? st.effect.color : 'Blue', temp: st.effect.temp };
        if (st.icon && st.icon !== 'off') out.icon = Object.assign({}, st.icon, { color: WARM.includes(st.icon.color) ? 'Orange' : st.icon.color === 'White' || st.icon.color === 'Grey' ? st.icon.color : 'Blue' });
        return out;
      }
    },
    {
      id: 'midnight', name: 'Midnight', by: 'Deep blue backgrounds, soft pastel text',
      apply: st => ({
        bg: st.bg ? withA(rgb(230, 0.45, Math.min(0.16, hsl(st.bg)[2] * 0.5 + 0.04)), st.bg[3] == null ? 240 : st.bg[3]) : [12, 16, 34, 230],
        text: map(st.text, ([h, s, l]) => rgb(h, Math.min(s, 0.6), Math.max(l, 0.72))),
        border: map(st.border, ([h, s, l]) => rgb(h, Math.min(s, 0.6), Math.max(l, 0.6)))
      })
    },
    {
      id: 'loud', name: 'Loud and bright', by: 'Bigger text, full colour, alerts at full volume',
      apply: st => ({
        font: Math.min(45, (st.font || 32) + 4),
        text: map(st.text, ([h, s, l]) => rgb(h, Math.min(1, s + 0.2), Math.min(0.8, Math.max(l, 0.55)))),
        border: map(st.border, ([h, s, l]) => rgb(h, Math.min(1, s + 0.2), Math.max(l, 0.5))),
        sound: st.sound && st.sound !== 'None' ? Object.assign({}, st.sound, { volume: 300 }) : st.sound
      })
    },
    {
      id: 'quiet', name: 'Quiet', by: 'Only the best drops make noise or beams',
      apply: st => {
        const top = importance(st) >= 46;
        return {
          sound: st.sound && st.sound !== 'None' ? (top ? Object.assign({}, st.sound, { volume: Math.round((st.sound.volume || 100) * 0.6) }) : null) : st.sound,
          effect: st.effect && st.effect !== 'off' && !top ? null : st.effect,
          dropSound: top ? st.dropSound : 'disable'
        };
      }
    },
    {
      id: 'neon', name: 'Neon', by: 'Black backgrounds, glowing saturated colours',
      apply: st => ({
        bg: st.bg ? [0, 0, 0, 255] : st.bg,
        text: map(st.text, ([h, s, l]) => rgb(h, 1, Math.min(0.62, Math.max(l, 0.55)))),
        border: map(st.border, ([h, s, l]) => rgb(h, 1, 0.55))
      })
    }
  ];

  // Keeps only the parts of a patch that the chosen options allow.
  function pick(patch, opts) {
    const out = {};
    for (const [opt, keys] of Object.entries(FIELDS)) if (!opts || opts[opt] !== false) for (const k of keys) if (k in patch) out[k] = patch[k];
    return out;
  }
  // groups: [{ key, blocks, style }]; theme: built-in id or { looks: { key: style } }. Returns [{ blocks, patch }].
  function plan(groups, theme, opts) {
    const out = [];
    for (const g of groups) {
      let patch;
      if (typeof theme === 'string') { const t = BUILT_IN.find(x => x.id === theme); if (!t) continue; patch = t.apply(g.style); }
      else { const st = theme.looks && theme.looks[g.key]; if (!st) continue; patch = {}; for (const ks of Object.values(FIELDS)) for (const k of ks) patch[k] = st[k] == null ? null : st[k]; }
      patch = pick(patch, opts);
      if (Object.keys(patch).length) out.push({ blocks: g.blocks, patch });
    }
    return out;
  }
  function snapshotLooks(groups) {
    const looks = {};
    for (const g of groups) {
      const s = g.style, keep = {};
      for (const ks of Object.values(FIELDS)) for (const k of ks) if (s[k] != null) keep[k] = s[k];
      looks[g.key] = keep;
    }
    return looks;
  }

  Object.assign(root, { BUILT_IN, FIELDS, plan, pick, snapshotLooks, importance });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.Themes = {}));
