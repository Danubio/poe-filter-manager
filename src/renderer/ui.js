/* Drawing helpers: icons, item art, in-game labels and the ground scene. */
(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMED = { Red: '#ff4b3e', Green: '#55d655', Blue: '#4d8dff', Brown: '#b8783c', White: '#f2f2f2', Yellow: '#ffe14d', Cyan: '#3fe0e0', Grey: '#9a9a9a', Orange: '#ff9a2e', Pink: '#ff7ad1', Purple: '#b46bff' };
  const rgba = c => c ? `rgba(${c[0]},${c[1]},${c[2]},${c[3] == null ? 1 : (c[3] / 255).toFixed(2)})` : null;
  const hex = c => '#' + (c || [0, 0, 0]).slice(0, 3).map(v => Math.max(0, Math.min(255, Number(v) || 0)).toString(16).padStart(2, '0')).join('');
  const fromHex = (h, a) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];
  let uid = 0;

  const ICON = {
    library: '<path d="M4 5h4v14H4zM10 5h4v14h-4zM16.5 5.5l3.5 1-3.5 13-3.5-1z"/>',
    looks: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2H17a4 4 0 0 0 4-4c0-5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
    studio: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    items: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
    tiers: '<path d="M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5"/>',
    check: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    sounds: '<path d="M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    themes: '<path d="M14 4l6 6-8.5 8.5a3 3 0 0 1-4.2 0l-1.8-1.8a3 3 0 0 1 0-4.2zM4 20l3-3"/>',
    rules: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
    undo: '<path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>', save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',
    play: '<path d="M8 5v14l11-7z"/>', copy: '<path d="M8 8h11v12H8zM5 16V4h11"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', warn: '<path d="M12 3 2 20h20zM12 10v4M12 17v.5"/>',
    clip: '<path d="M9 5h6v3H9zM7 6H5v15h14V6h-2"/>', restore: '<path d="M4 12a8 8 0 1 0 3-6.3M4 4v4h4"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', rename: '<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>',
    back: '<path d="M15 6l-6 6 6 6"/>', ok: '<path d="m5 12 5 5 9-10"/>'
  };
  const icon = (name, size = 18) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name] || ''}</svg>`;

  function logo(size = 28) { // the app icon: a funnel letting one orb through
    const u = ++uid;
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lb${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22242b"/><stop offset="1" stop-color="#121317"/></linearGradient><radialGradient id="lo${u}" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fff4dc"/><stop offset=".45" stop-color="#f2b56b"/><stop offset="1" stop-color="#9a5a1c"/></radialGradient><radialGradient id="lg${u}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f2b56b" stop-opacity=".55"/><stop offset="1" stop-color="#f2b56b" stop-opacity="0"/></radialGradient></defs><rect x="2" y="2" width="60" height="60" rx="14" fill="url(#lb${u})"/><ellipse cx="32" cy="50" rx="14" ry="6" fill="url(#lg${u})"/><path d="M13 13h38l-14 16v9l-10 5V29z" fill="#2b2d35" stroke="#f2b56b" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="50" r="6" fill="url(#lo${u})"/></svg>`;
  }

  // ---------- drawn item art ----------
  function orb(c1, c2, rim, emblem, size) {
    const u = ++uid;
    return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="o${u}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs><ellipse cx="24" cy="43" rx="13" ry="3" fill="#000" opacity=".45"/><circle cx="24" cy="24" r="15" fill="url(#o${u})"/><circle cx="24" cy="24" r="15" fill="none" stroke="${rim}" stroke-width="1.6"/>${emblem}<ellipse cx="18.5" cy="16.5" rx="5" ry="2.6" fill="#fff" opacity=".55" transform="rotate(-35 18.5 16.5)"/></svg>`;
  }
  const svg = (size, body) => `<svg class="art" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="43" rx="12" ry="3" fill="#000" opacity=".45"/>${body}</svg>`;
  const ART = {
    divine: s => orb('#fffbe8', '#c9a24a', '#f8e3a0', '<path d="m24 14 2.4 7.6H34l-6.2 4.6 2.4 7.6L24 29.2l-6.2 4.6 2.4-7.6L14 21.6h7.6z" fill="#fff" opacity=".9"/>', s),
    exalted: s => orb('#ffe2a6', '#b5651d', '#f6c27a', '<path d="M15 25c4-1 6-5 9-9 3 4 5 8 9 9-4 1-6 4-9 7-3-3-5-6-9-7z" fill="#fff4d6" opacity=".85"/>', s),
    chaos: s => orb('#ffd08a', '#8a3b12', '#e49a52', '<circle cx="24" cy="24" r="7" fill="none" stroke="#2b1405" stroke-width="2.4"/><path d="M24 13v6M24 29v6M13 24h6M29 24h6" stroke="#2b1405" stroke-width="2.4"/>', s),
    orb: s => orb('#d7e6ff', '#4a5f8a', '#9fb4dd', '<path d="M18 30 30 18M22 18h8v8" stroke="#eef4ff" stroke-width="2.2" fill="none"/>', s),
    mirror: s => orb('#ffffff', '#7fb6d6', '#d8f0ff', '<rect x="18" y="15" width="12" height="18" rx="6" fill="none" stroke="#fff" stroke-width="2"/>', s),
    gold: s => svg(s, '<ellipse cx="24" cy="32" rx="13" ry="6" fill="#b8862e"/><ellipse cx="24" cy="29" rx="13" ry="6" fill="#f2c94c" stroke="#7a5a1a"/><ellipse cx="20" cy="22" rx="8" ry="4" fill="#ffe08a" stroke="#7a5a1a"/>'),
    scroll: s => svg(s, '<rect x="12" y="13" width="24" height="22" rx="2" fill="#d9c79a" stroke="#7a6232" stroke-width="1.5"/><rect x="9" y="11" width="6" height="26" rx="3" fill="#a5864a"/><rect x="33" y="11" width="6" height="26" rx="3" fill="#a5864a"/><path d="M18 20h12M18 24h10M18 28h11" stroke="#7a6232" stroke-width="1.4"/>'),
    waystone: s => svg(s, '<path d="M24 5 37 13v18L24 40 11 31V13z" fill="#7d8aa3" stroke="#e6ecf5" stroke-width="1.2"/><path d="M24 5v35M11 13l26 18M37 13 11 31" stroke="#2b3240" stroke-width=".8" opacity=".45"/><path d="M20 18h8l-4 12z" fill="#9fe3ff" opacity=".9"/>'),
    ring: s => svg(s, '<circle cx="24" cy="27" r="11" fill="none" stroke="#c99a3c" stroke-width="5"/><circle cx="24" cy="27" r="11" fill="none" stroke="#ffe3a0" stroke-width="1.4" opacity=".7"/><path d="M24 9l6 6-6 6-6-6z" fill="#e0453a" stroke="#ffd2c8"/>'),
    amulet: s => svg(s, '<path d="M10 8c2 12 8 16 14 16s12-4 14-16" fill="none" stroke="#c99a3c" stroke-width="2" stroke-dasharray="2 2"/><circle cx="24" cy="31" r="8" fill="#2a7ab8" stroke="#ffd98a" stroke-width="2.4"/><circle cx="21.5" cy="28.5" r="2.4" fill="#fff" opacity=".6"/>'),
    gem: s => svg(s, '<path d="M24 6 38 20 24 40 10 20z" fill="#2fbf71"/><path d="M24 6 31 20 24 40 17 20z" fill="#5fe39a"/><path d="M10 20h28" stroke="#0f5a33" stroke-width="1.2"/><path d="M24 6 38 20 24 40 10 20z" fill="none" stroke="#c8ffe0" stroke-width="1.2"/>'),
    gloves: s => svg(s, '<path d="M15 38V20c0-2 3-2 3 0v-6c0-2 3-2 3 0v-2c0-2 3-2 3 0v2c0-2 3-2 3 0v8l3-3c1.5-1.5 4 0 2.5 2L27 30v8z" fill="#7d8796" stroke="#d7dde6" stroke-width="1.2"/><rect x="14" y="34" width="14" height="5" rx="1.5" fill="#5a4330"/>'),
    boots: s => svg(s, '<path d="M16 8h11v20l9 5c2 1 2 6-1 6H13V28z" fill="#6b4a2f" stroke="#d1a676" stroke-width="1.2"/><path d="M16 14h11M16 20h11" stroke="#d1a676"/>'),
    helmet: s => svg(s, '<path d="M10 30c0-11 6-20 14-20s14 9 14 20v6H10z" fill="#7d8796" stroke="#d7dde6" stroke-width="1.2"/><path d="M16 26h16v6H16z" fill="#2a2d35"/>'),
    armour: s => svg(s, '<path d="M14 8l5 3h10l5-3 6 6-4 6v18H12V20l-4-6z" fill="#6f7a8a" stroke="#d7dde6" stroke-width="1.2"/><path d="M24 11v27" stroke="#3a404c"/>'),
    weapon: s => svg(s, '<path d="M34 6l8 0 0 8-20 20-8-8z" fill="#c9d2de" stroke="#eef2f7"/><path d="M12 28l8 8M10 38l6-6" stroke="#8a6a3a" stroke-width="4" stroke-linecap="round"/>'),
    shield: s => svg(s, '<path d="M24 6 38 11v12c0 9-6 15-14 19-8-4-14-10-14-19V11z" fill="#5e6b80" stroke="#d7dde6" stroke-width="1.2"/><path d="M24 12v24M15 20h18" stroke="#c99a3c" stroke-width="2"/>'),
    belt: s => svg(s, '<rect x="6" y="20" width="36" height="9" rx="3" fill="#6b4a2f" stroke="#d1a676"/><rect x="20" y="18" width="9" height="13" rx="2" fill="none" stroke="#e8c77a" stroke-width="2"/>'),
    jewel: s => svg(s, '<path d="M24 8 36 18 31 36H17L12 18z" fill="#b04ad8" stroke="#f0c8ff" stroke-width="1.2"/><path d="M24 8 28 18 24 36 20 18z" fill="#d68cff" opacity=".7"/>'),
    flask: s => svg(s, '<path d="M20 6h8v8l7 10v12a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V24l7-10z" fill="#2a1a12" stroke="#d9c79a" stroke-width="1.2"/><path d="M14 26h20v10a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="#d23a30"/><rect x="19" y="3" width="10" height="4" rx="1" fill="#8a6a3a"/>'),
    tablet: s => svg(s, '<rect x="12" y="9" width="24" height="30" rx="3" fill="#5c6b5a" stroke="#cfe3c8" stroke-width="1.2"/><circle cx="24" cy="24" r="6" fill="none" stroke="#bff0a8" stroke-width="2"/>'),
    card: s => svg(s, '<rect x="13" y="7" width="22" height="32" rx="2" fill="#2a2d35" stroke="#c9ccd4" stroke-width="1.2"/><rect x="16" y="11" width="16" height="13" fill="#4a6a8a"/><path d="M17 29h14M17 33h10" stroke="#9ca0ab"/>'),
    fragment: s => svg(s, '<path d="M14 10l20 4-4 24-18-6z" fill="#8a7d9a" stroke="#e0d6f0" stroke-width="1.2"/><circle cx="23" cy="22" r="4" fill="#d6b8ff"/>'),
    quest: s => svg(s, '<rect x="14" y="10" width="20" height="28" rx="3" fill="#3c8a5a" stroke="#c8f0d8" stroke-width="1.2"/><path d="M20 18h8M20 23h8M20 28h5" stroke="#e8fff0"/>'),
    rune: s => svg(s, '<circle cx="24" cy="24" r="12" fill="#3a4a5a" stroke="#9fd3ff" stroke-width="1.4"/><path d="M20 17l8 14M28 17l-8 14" stroke="#9fd3ff" stroke-width="2"/>'),
    misc: s => svg(s, '<rect x="14" y="14" width="20" height="20" rx="4" fill="#4a4d56" stroke="#c9ccd4" stroke-width="1.2"/>')
  };
  function kindFor(cls, base) {
    const c = String(cls || '').toLowerCase(), b = String(base || '').toLowerCase();
    if (/gold/.test(c) || /^gold$/.test(b)) return 'gold';
    if (/divine/.test(b)) return 'divine';
    if (/exalt/.test(b)) return 'exalted';
    if (/chaos|vaal orb|regal/.test(b)) return 'chaos';
    if (/mirror/.test(b)) return 'mirror';
    if (/scroll|wisdom|portal/.test(b)) return 'scroll';
    if (/waystone|map/.test(c + ' ' + b) && !/fragment/.test(c)) return 'waystone';
    if (/ring/.test(c)) return 'ring';
    if (/amulet|talisman/.test(c)) return 'amulet';
    if (/gem/.test(c)) return 'gem';
    if (/talisman|amulet|choker|pendant/.test(b)) return 'amulet';
    if (/\bring\b/.test(b)) return 'ring';
    if (/glove|gauntlet|mitt|wraps|bracers/.test(c + ' ' + b)) return 'gloves';
    if (/boot|greave|sandal|shoe/.test(c + ' ' + b)) return 'boots';
    if (/helmet|mask|hood|crown|cap|circlet|tiara|helm|visage|cowl/.test(c + ' ' + b)) return 'helmet';
    if (/body|armour|vest|robe|plate|garb|jacket|cuirass|coat|mail|raiment|regalia|tunic/.test(c + ' ' + b)) return 'armour';
    if (/shield|buckler|targe|foci|focus/.test(c + ' ' + b)) return 'shield';
    if (/sword|axe|mace|bow|sta(ff|ves)|wand|dagger|knife|kris|claw|sceptre|spear|flail|quarterstaff|crossbow|quiver|blade|hammer|maul|club|sledge|rapier|sabre|cleaver|hook/.test(b)) return 'weapon';
    if (/belt/.test(c)) return 'belt';
    if (/jewel/.test(c)) return 'jewel';
    if (/flask|charm|tincture/.test(c)) return 'flask';
    if (/tablet/.test(c)) return 'tablet';
    if (/divination|card/.test(c)) return 'card';
    if (/fragment|key|splinter|omen|relic/.test(c + ' ' + b)) return 'fragment';
    if (/quest/.test(c)) return 'quest';
    if (/socketable|rune|soul core|augment/.test(c + ' ' + b)) return 'rune';
    if (/sword|axe|mace|bow|staff|staves|wand|dagger|claw|sceptre|spear|flail|quarterstave|crossbow|quiver|trap/.test(c)) return 'weapon';
    if (/currency|orb|shard|coin|essence|catalyst|oil|fossil|resonator/.test(c + ' ' + b)) return 'orb';
    return 'misc';
  }
  const art = (kind, size = 40) => (ART[kind] || ART.misc)(size);

  // ---------- the label the game draws ----------
  const DEFAULT_TEXT = [200, 200, 200, 255];
  function labelCSS(st, scale) {
    st = st || {};
    const font = st.font || 32;
    return `font-size:${Math.max(10, Math.round(font * scale))}px;color:${rgba(st.text || DEFAULT_TEXT)};background:${rgba(st.bg) || 'rgba(0,0,0,.94)'};border-color:${rgba(st.border) || 'transparent'}`;
  }
  function label(st, text, scale = 0.55, extra = '') {
    const hidden = st && st.visibility === 'Hide';
    return `<span class="glabel${hidden ? ' hid' : ''}" style="${labelCSS(st, scale)}${extra}">${esc(text)}</span>`;
  }
  const SHAPES = {
    Circle: 'M10 3a7 7 0 1 1 0 14a7 7 0 1 1 0-14Z', Diamond: 'M10 2 18 10 10 18 2 10Z', Hexagon: 'M10 2 17 6v8l-7 4-7-4V6Z',
    Square: 'M3.5 3.5h13v13h-13Z', Star: 'm10 2 2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L10 14.4 5 17.2l1.2-5.6L2 7.8l5.6-.6Z',
    Triangle: 'M10 2.5 18 17H2Z', Cross: 'M7.5 2h5v5.5H18v5h-5.5V18h-5v-5.5H2v-5h5.5Z', Moon: 'M13 2.5a7.5 7.5 0 1 0 4.5 12.8A6.5 6.5 0 0 1 13 2.5Z',
    Raindrop: 'M10 2c3 4.5 6 7.6 6 10.4a6 6 0 0 1-12 0C4 9.6 7 6.5 10 2Z', Kite: 'M10 2 16 8 10 18 4 8Z', Pentagon: 'M10 2 18 8l-3 9.5H5L2 8Z',
    UpsideDownHouse: 'M3 3h14v8l-7 7-7-7Z'
  };
  function mapIcon(ic, px = 16) {
    if (!ic || ic === 'off') return '';
    const sz = Math.round([px * 1.3, px, px * 0.75][ic.size] || px);
    return `<svg class="mmi" width="${sz}" height="${sz}" viewBox="0 0 20 20" aria-label="${esc(ic.color + ' ' + ic.shape)}"><path d="${SHAPES[ic.shape] || SHAPES.Circle}" fill="${NAMED[ic.color] || '#fff'}" stroke="#000" stroke-width="1.2"/></svg>`;
  }
  function shape(shapeName, color, px = 16) { return mapIcon({ size: 1, color, shape: shapeName }, px); }
  function beam(effect, h = 180) {
    if (!effect || effect === 'off') return '';
    const c = NAMED[effect.color] || '#fff';
    return `<span class="beam${effect.temp ? ' temp' : ''}" style="--c:${c};height:${h}px" aria-hidden="true"></span>`;
  }

  // One item on the ground: beam behind, label, item art under it.
  function drop(d) {
    const st = d.style || {};
    const hidden = st.visibility === 'Hide';
    return `<div class="drop${hidden ? ' dim' : ''}${d.dim ? ' dim' : ''}" style="left:${d.x}%;top:${d.y}%">${beam(st.effect, d.beamH || 170)}<span class="lwrap">${label(st, d.text, d.scale || 0.55)}${d.noIcon ? '' : `<span class="licon">${mapIcon(st.icon, 14)}</span>`}</span>${d.art === 0 ? '' : art(d.kind || 'misc', d.art || 30)}</div>`;
  }
  function scene(drops, opts = {}) {
    return `<div class="scene${opts.cls ? ' ' + opts.cls : ''}" style="height:${opts.h || 300}px">${drops.map(drop).join('')}${opts.extra || ''}</div>`;
  }
  // A small stage with one drop in the middle, used on cards.
  function stage(st, text, kind, h = 104, scale = 0.42) {
    return scene([{ x: 50, y: 88, style: st, text, kind, scale, art: 22, beamH: h }], { h, cls: 'mini' });
  }

  // WCAG contrast ratio between label text and background.
  function contrast(a, b) {
    const L = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const l1 = L(a || DEFAULT_TEXT), l2 = L(b || [0, 0, 0]);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  Object.assign(root, { esc, NAMED, rgba, hex, fromHex, icon, logo, art, kindFor, label, labelCSS, mapIcon, shape, beam, drop, scene, stage, contrast, SHAPES });
})(window.UI = {});
