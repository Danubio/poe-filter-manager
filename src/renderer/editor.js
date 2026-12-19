/* global App, UI, Themes, Keywords */
// The editor screens: Looks, Style studio, Which items, Tiers, Item check, Sounds, Themes, Rules, History.
(() => {
const { S, SCREENS, ACT, ON, F, K, api, esc, icon, toast, run, ask, plural, setText, render, go } = App;
const G = () => S.file.game;

// ---------- the selected look ----------
function ensureSel() {
  if (S.selBlocks && S.selBlocks.length) return;
  const best = S.groups.filter(g => g.kind !== 'Hide').sort((a, b) => Themes.importance(b.style) - Themes.importance(a.style))[0] || S.groups[0];
  S.selBlocks = best ? best.blocks.slice() : null;
}
function cur() { ensureSel(); return S.selBlocks ? App.lookOf(S.selBlocks) : null; }
function lookName(l) { return l.group ? `${l.group.section} · ${l.group.label}` : 'Rule ' + (l.blocks[0] + 1); }
function patch(p, what) {
  const l = cur(); if (!l) return;
  setText(F.applyStyle(S.model, l.blocks, p), `${lookName(l)}: ${what}`);
}
function selectGroupOf(bi) { const g = S.groups.find(x => x.blocks.includes(bi)); S.selBlocks = g ? g.blocks.slice() : [bi]; }
const colourName = c => c ? `${c[0]} ${c[1]} ${c[2]}${c[3] != null ? ' ' + c[3] : ''}` : 'game default';
function iconText(ic) { if (!ic) return 'None'; if (ic === 'off') return 'Turned off'; return `${['Large', 'Medium', 'Small'][ic.size] || ''} ${ic.color.toLowerCase()} ${ic.shape.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}`; }
function soundText(st) {
  if (st.custom) return `${st.custom.file} · volume ${st.custom.volume ?? 100}`;
  if (st.sound === 'None') return 'Silenced';
  if (st.sound) return `Sound ${st.sound.id}${st.sound.volume != null ? ' · volume ' + st.sound.volume : ''}${st.sound.positional ? ' · from the item' : ''}`;
  return 'None';
}

// ---------- Looks ----------
SCREENS.looks = {
  fixed: true,
  title: () => 'Looks',
  sub: () => `${plural(S.groups.length, 'look')} shared by ${plural(S.model.blocks.length, 'rule')}. Change one and every rule using it follows.`,
  actions: () => `<button class="btn" data-act="go" data-view="themes">${icon('themes', 16)}Apply a theme</button>`,
  render() {
    const q = (S.ui.lookQ || '').toLowerCase(), sec = S.ui.lookSec || 'All', showHidden = !!S.ui.lookHidden;
    const sections = [...new Set(S.groups.filter(g => showHidden || g.kind !== 'Hide').map(g => g.section))];
    const list = S.groups.filter(g => (showHidden || g.kind !== 'Hide') && (sec === 'All' || g.section === sec) &&
      (!q || (g.section + ' ' + g.label + ' ' + g.examples.join(' ')).toLowerCase().includes(q)));
    const by = new Map(); for (const g of list) { if (!by.has(g.section)) by.set(g.section, []); by.get(g.section).push(g); }
    const l = cur(), selFirst = l && l.blocks[0];
    const card = g => { const s = App.sampleOf(g.blocks); return `<div class="card lcard${g.blocks.includes(selFirst) ? ' on' : ''}" role="button" tabindex="0" data-act="lookSel" data-dbl="lookStudio" data-b="${g.blocks[0]}">${UI.stage(Object.assign({}, g.style, { visibility: g.kind }), s.text, s.kind, 92, 0.4)}<div class="meta"><b title="${esc(g.label)}">${esc(g.label)}</b><span class="faint">${plural(g.blocks.length, 'rule')}${g.kind === 'Hide' ? ' · hidden' : ''}</span></div></div>`; };
    const main = `<div class="mainc" data-scroll="looks">
      <div class="row wrap" style="margin-bottom:10px"><input class="input" id="lookQ" data-live="lookQ" placeholder="Search looks or items, e.g. divine" value="${esc(S.ui.lookQ || '')}" style="width:280px">
        ${['All'].concat(sections).map(s => `<button class="chip${sec === s ? ' on' : ''}" data-act="lookSec" data-sec="${esc(s)}">${esc(s)}</button>`).join('')}
        <button class="chip${showHidden ? ' on' : ''}" data-act="lookHidden">${icon('eye', 14)}Hidden rules</button></div>
      ${list.length ? [...by].map(([s, arr]) => `<h2 style="margin-top:10px">${esc(s)} <span class="faint small">${arr.length}</span></h2><div class="lgrid">${arr.map(card).join('')}</div>`).join('') : '<div class="empty">No look matches.</div>'}</div>`;
    return `<div class="split">${main}<aside class="side" data-scroll="lookside">${l ? quick(l) : '<p class="mute">Pick a look.</p>'}</aside></div>`;
  }
};
function quick(l) {
  const st = l.style, s = App.sampleOf(l.blocks);
  const ex = l.blocks.slice(0, 8).map(bi => `<button data-act="toRule" data-b="${bi}" title="Open in Which items">Rule ${bi + 1} · ${esc(F.groups && summaryOf(S.model.blocks[bi]) || 'any item')}</button>`).join('');
  const sw = (k, c) => `<input type="color" title="${k}" value="${UI.hex(c || (k === 'bg' ? [0, 0, 0] : [200, 200, 200]))}" data-on="quickColour" data-k="${k}" style="width:34px;height:26px;border:0;padding:0;background:none">`;
  return `<span class="faint small">${esc(l.group ? l.group.section : '')}</span><h2 style="margin:2px 0 10px">${esc(l.group ? l.group.label : 'Rule ' + (l.blocks[0] + 1))}</h2>
    ${UI.scene([{ x: 50, y: 82, style: st, text: s.text, kind: s.kind, scale: 0.55, art: 28, beamH: 200 }], { h: 190 })}
    <div class="kv" style="margin:14px 0">
      <span>Text size</span><div class="row"><input type="range" class="grow" min="1" max="45" value="${st.font || 32}" data-on="quickFont" data-live="fontLive"><b id="fontOut" style="width:24px;text-align:right">${st.font || 32}</b></div>
      <span>Colours</span><div class="row">${sw('text', st.text)}${sw('border', st.border)}${sw('bg', st.bg)}<span class="faint small">text · border · back</span></div>
      <span>Show</span><div><select class="input" data-on="quickVis">${['Show', 'Hide', 'Minimal'].map(v => `<option${st.visibility === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <span>Sound</span><span>${esc(soundText(st))}</span>
      <span>Minimap</span><span>${esc(iconText(st.icon))}</span>
      <span>Beam</span><span>${st.effect && st.effect !== 'off' ? esc(st.effect.color + (st.effect.temp ? ' · only while dropping' : '')) : 'None'}</span>
    </div>
    <button class="btn pri" style="width:100%;justify-content:center" data-act="go" data-view="studio">${icon('studio', 16)}Open every option in Style studio</button>
    <p class="faint small" style="margin:16px 0 6px">Used by ${plural(l.blocks.length, 'rule')}${l.blocks.length > 8 ? ', for example' : ''}</p><div class="examples">${ex}</div>`;
}
function summaryOf(b) {
  const bits = [];
  for (const it of b.items) {
    if (F.isAction(it.keyword)) continue;
    bits.push((K.NAMES[it.keyword] || it.keyword) + ' ' + (it.op ? it.op + ' ' : '') + it.args.slice(0, 2).map(a => a.v).join(', ') + (it.args.length > 2 ? ` +${it.args.length - 2}` : ''));
  }
  return bits.join(' · ');
}
Object.assign(ACT, {
  lookSel: el => { selectGroupOf(Number(el.dataset.b)); render(); },
  lookStudio: el => { selectGroupOf(Number(el.dataset.b)); go('studio'); },
  lookSec: el => { S.ui.lookSec = el.dataset.sec; render(); },
  lookHidden: () => { S.ui.lookHidden = !S.ui.lookHidden; render(); },
  toRule: el => { S.ruleBi = Number(el.dataset.b); go('items'); }
});
Object.assign(ON, {
  lookQ: el => { S.ui.lookQ = el.value; render(); },
  fontLive: el => { const o = document.getElementById('fontOut'); if (o) o.textContent = el.value; },
  quickFont: el => patch({ font: Number(el.value) }, `text size ${el.value}`),
  quickColour: el => { const l = cur(); const old = l.style[el.dataset.k]; patch({ [el.dataset.k]: UI.fromHex(el.value, old && old[3] != null ? old[3] : 255) }, `${{ text: 'text', border: 'border', bg: 'background' }[el.dataset.k]} colour`); },
  quickVis: el => patch({ visibility: el.value }, el.value === 'Hide' ? 'hidden' : el.value === 'Minimal' ? 'minimal' : 'shown')
});

// ---------- Style studio ----------
const SWATCH = [[255, 255, 255], [0, 0, 0], [255, 0, 0], [255, 207, 0], [213, 92, 39], [175, 96, 37], [74, 144, 226], [63, 224, 224], [85, 214, 85], [180, 107, 255], [255, 122, 209], [150, 150, 150]];
SCREENS.studio = {
  fixed: true,
  title: () => 'Style studio',
  sub: () => { const l = cur(); return l ? `Every option the game allows for one look. "${esc(lookName(l))}", used by ${plural(l.blocks.length, 'rule')}.` : ''; },
  actions: () => '<button class="btn" data-act="go" data-view="looks">Back to Looks</button>',
  render() {
    const l = cur(); if (!l) return '<div class="empty">This filter has no rules yet.</div>';
    const st = l.style, s = App.sampleOf(l.blocks), ro = S.file.online;
    const others = S.groups.filter(g => g.kind !== 'Hide' && !g.blocks.includes(l.blocks[0])).slice(0, 2).map((g, i) => {
      const o = App.sampleOf(g.blocks);
      return { x: i ? 78 : 22, y: i ? 40 : 30, style: Object.assign({}, g.style, { visibility: g.kind }), text: o.text, kind: o.kind, scale: 0.32, art: 18, dim: true, beamH: 80 };
    });
    const chips = [];
    if (st.sound && st.sound !== 'None') chips.push(`<span class="pill acc">${icon('sounds', 13)} Sound ${st.sound.id} at ${st.sound.volume ?? 100}</span>`);
    if (st.custom) chips.push(`<span class="pill acc">${icon('sounds', 13)} ${esc(st.custom.file)}</span>`);
    chips.push(`<span class="pill">${st.dropSound === 'disable' ? 'Drop sound muted' : st.dropSound === 'enable' ? 'Drop sound on' : 'Normal drop sound: game default'}</span>`);
    const sceneH = 230;
    const preview = UI.scene([{ x: 50, y: 74, style: st, text: s.text, kind: s.kind, scale: 0.4, art: 26, beamH: 150 }], {
      h: sceneH, extra: `<div class="tag">${chips.join('')}</div><div class="minimap" title="Minimap">${UI.mapIcon(st.icon, 18) || '<span class="faint small">no icon</span>'}</div><div class="faint small" style="position:absolute;left:14px;bottom:12px">Live preview · item art drawn for this app</div>`
    });
    const b = l.first;
    const lines = S.model.lines.slice(b.start, b.end);
    const open = !!S.ui.stLines;
    const left = `<aside class="spv"><div class="card spcard"><div class="sphd"><b>Preview</b><span class="faint small">live</span></div>${preview}
      <button class="spl" data-act="stLines">${icon('rules', 14)}<span class="grow">${open ? 'Hide' : 'Show'} the lines written to the file</span><span class="faint small">${lines.length}</span></button>
      ${open ? `<div class="spcode"><div class="code">${lines.map((x, k) => hl(x, k + 1)).join('\n')}</div><div class="row" style="margin-top:8px"><span class="faint small grow">${l.blocks.length > 1 ? `Goes into all ${l.blocks.length} rules with this look.` : 'Only the style lines change.'}</span><button class="btn sm" data-act="copyRule">${icon('copy', 14)}Copy</button></div></div>` : ''}</div></aside>`;
    const vis = st.visibility;
    const colour = (k, name, kw, def) => {
      const c = st[k]; const v = c || def;
      return `<div class="colorrow"><div class="row"><span class="sw" style="background:${UI.rgba(v)}"></span><div class="grow"><b>${name}</b><div class="kw">${kw}${k === 'bg' ? ' · game default alpha 240' : ''}</div></div>
        <span class="mono small faint">${c ? colourName(c) : 'not set'}</span><input type="color" value="${UI.hex(v)}" data-on="stColour" data-k="${k}" title="Pick any colour">${c ? `<button class="btn sm ghost" data-act="stUnset" data-k="${k}" title="Use the game's default">${icon('x', 14)}</button>` : ''}</div>
        <div class="swatches">${SWATCH.map(c2 => `<button class="swbtn" style="background:rgb(${c2})" title="${c2.join(' ')}" data-act="stSwatch" data-k="${k}" data-c="${c2.join(',')}"></button>`).join('')}</div>
        <div class="row"><span class="lbl" style="width:76px">See-through</span><input type="range" class="grow" min="0" max="255" value="${v[3] == null ? (k === 'bg' ? 240 : 255) : v[3]}" data-on="stAlpha" data-k="${k}"><span class="mono small" style="width:30px;text-align:right">${v[3] == null ? (k === 'bg' ? 240 : 255) : v[3]}</span></div></div>`;
    };
    const sndOn = st.sound && st.sound !== 'None';
    const sounds = (S.lists[G()] && S.lists[G()].sounds) || [];
    const icOn = st.icon && st.icon !== 'off', ef = st.effect && st.effect !== 'off' ? st.effect : null;
    const right = `<div class="sctl" data-scroll="studioR"><fieldset ${ro ? 'disabled' : ''} class="ctlcols">
      <div class="card sec"><div class="hd"><h2>On the ground</h2><span class="kw">Show · Hide · Minimal · Continue</span></div>
        <p class="mute small" style="margin-bottom:10px">What happens when an item matches this look.</p>
        <div class="row">${['Show', 'Hide', 'Minimal'].map(v => `<button class="btn sm${vis === v ? ' pri' : ''}" data-act="stVis" data-v="${v}">${v === 'Minimal' ? 'Minimal (Ruthless only)' : v}</button>`).join('')}</div>
        <label class="row small" style="margin-top:12px"><input type="checkbox" data-on="stContinue"${st.continue ? ' checked' : ''}> Keep checking later rules too <span class="faint">(so a later rule can add a sound or icon on top)</span></label></div>
      <div class="card sec"><div class="hd"><h2>Text size</h2><span class="kw">SetFontSize</span></div>
        <p class="mute small">The game allows 1 to 45. Most filters use 18 to 45.</p>
        <div class="row" style="margin:8px 0"><input type="range" class="grow" min="1" max="45" value="${st.font || 32}" data-on="stFont" data-live="fontLive"><b id="fontOut" style="font-size:20px;width:30px;text-align:right">${st.font || 32}</b></div>
        <div class="row wrap">${[['Small', 26], ['Normal', 32], ['Big', 40], ['Huge', 45]].map(([n, v]) => `<button class="btn sm${st.font === v ? ' pri' : ''}" data-act="stFontSet" data-v="${v}">${n} ${v}</button>`).join('')}${st.font ? '<button class="btn sm ghost" data-act="stFontSet" data-v="">Game default</button>' : ''}</div></div>
      <div class="card sec"><div class="hd"><h2>Colours</h2><span class="kw">R G B A</span></div>
        <p class="mute small" style="margin-bottom:8px">Each colour also has a see-through level (0 to 255).</p>
        <div class="stack" style="gap:10px">${colour('text', 'Text', 'SetTextColor', [200, 200, 200, 255])}${colour('border', 'Border', 'SetBorderColor', [200, 200, 200, 255])}${colour('bg', 'Background', 'SetBackgroundColor', [0, 0, 0, 240])}</div>
        ${contrastLine(st)}</div>
      <div class="card sec"><div class="hd"><h2>Alert sound</h2><span class="kw">PlayAlertSound · CustomAlertSound</span></div>
        <p class="mute small" style="margin-bottom:8px">Sounds 1 to 16 live inside the game, so they only play there.</p>
        <div class="sgrid">${Array.from({ length: 16 }, (_, i) => `<button class="${sndOn && st.sound.id === i + 1 ? 'on' : ''}" data-act="stSound" data-v="${i + 1}">${i + 1}</button>`).join('')}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm${!st.sound && !st.custom ? ' pri' : ''}" data-act="stSound" data-v="">No alert</button><button class="btn sm${st.sound === 'None' ? ' pri' : ''}" data-act="stSound" data-v="None" title="Silences sounds from earlier rules">Silence</button></div>
        <div class="row" style="margin-top:10px"><span class="lbl" style="width:60px">Volume</span><input type="range" class="grow" min="0" max="300" value="${sndOn && st.sound.volume != null ? st.sound.volume : 100}" data-on="stVol"${sndOn ? '' : ' disabled'}><span class="mono small" style="width:30px">${sndOn ? st.sound.volume ?? 100 : '—'}</span></div>
        <label class="row small" style="margin-top:8px"><input type="checkbox" data-on="stPos"${sndOn && st.sound.positional ? ' checked' : ''}${sndOn ? '' : ' disabled'}> Play it from where the item dropped</label>
        <div class="lbl" style="margin:14px 0 6px">Your own sound file (plays instead, from the filter folder)</div>
        <div class="row"><select class="input grow" data-on="stCustom"><option value="">None</option>${sounds.map(x => `<option${st.custom && st.custom.file === x.name ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}${st.custom && !sounds.some(x => x.name === st.custom.file) ? `<option selected>${esc(st.custom.file)}</option>` : ''}</select>
          <button class="btn sm" data-act="stPickSound">${icon('upload', 14)}Add file</button><button class="btn sm icon" data-act="playCustom" data-name="${esc(st.custom ? st.custom.file : '')}" title="Play"${st.custom ? '' : ' disabled'}>${icon('play', 14)}</button></div>
        ${st.custom ? `<label class="row small" style="margin-top:8px"><input type="checkbox" data-on="stOptional"${st.custom.optional ? ' checked' : ''}> Don't complain if the file is missing</label>` : ''}</div>
      <div class="card sec"><div class="hd"><h2>Normal drop sound</h2><span class="kw">DisableDropSound · EnableDropSound</span></div>
        <div class="row">${[['', 'Game default'], ['disable', 'Muted'], ['enable', 'On']].map(([v, n]) => `<button class="btn sm${(st.dropSound || '') === v ? ' pri' : ''}" data-act="stDrop" data-v="${v}">${n}</button>`).join('')}</div></div>
      <div class="card sec"><div class="hd"><h2>Minimap icon</h2><span class="kw">MinimapIcon</span></div>
        <div class="row" style="margin-bottom:10px">${[['', 'None'], ['off', 'Turn off'], ['0', 'Large'], ['1', 'Medium'], ['2', 'Small']].map(([v, n]) => `<button class="btn sm${(v === '' && !st.icon) || (v === 'off' && st.icon === 'off') || (icOn && String(st.icon.size) === v) ? ' pri' : ''}" data-act="stIconSize" data-v="${v}">${n}</button>`).join('')}</div>
        <div class="swatches">${K.COLORS.map(c => `<button class="swbtn${icOn && st.icon.color === c ? ' on' : ''}" style="background:${UI.NAMED[c]}" title="${c}" data-act="stIconColor" data-v="${c}"></button>`).join('')}</div>
        <div class="shapes">${K.SHAPES.map(sh => `<button class="${icOn && st.icon.shape === sh ? 'on' : ''}" title="${sh}" data-act="stIconShape" data-v="${sh}">${UI.shape(sh, icOn ? st.icon.color : 'White', 18)}</button>`).join('')}</div></div>
      <div class="card sec"><div class="hd"><h2>Light beam</h2><span class="kw">PlayEffect</span></div>
        <div class="row" style="margin-bottom:10px"><button class="btn sm${!st.effect ? ' pri' : ''}" data-act="stBeam" data-v="">None</button><button class="btn sm${st.effect === 'off' ? ' pri' : ''}" data-act="stBeam" data-v="off">Turn off</button></div>
        <div class="swatches">${K.COLORS.map(c => `<button class="swbtn${ef && ef.color === c ? ' on' : ''}" style="background:${UI.NAMED[c]}" title="${c}" data-act="stBeam" data-v="${c}"></button>`).join('')}</div>
        <label class="row small"><input type="checkbox" data-on="stTemp"${ef && ef.temp ? ' checked' : ''}${ef ? '' : ' disabled'}> Only while it drops (the beam fades after)</label></div>
      </fieldset><p class="faint small" style="text-align:center;padding:6px">That's every option the game has.</p></div>`;
    return `<div class="studio">${right}${left}</div>`;
  }
};
function contrastLine(st) {
  const r = UI.contrast(st.text, st.bg || [0, 0, 0]);
  const ok = r >= 4.5, fair = r >= 3;
  return `<div class="contrast" style="margin-top:10px"><span class="pill ${ok ? 'ok' : fair ? 'acc' : 'bad'}">${r.toFixed(1)} : 1</span><span class="mute small">${ok ? 'Easy to read.' : fair ? 'Readable on big text, hard on small.' : 'Hard to read: text and background are too close.'}</span></div>`;
}
// Colours the filter syntax for display.
function hl(line, k) {
  const e = esc(line);
  const [code, comment] = (() => { const i = e.indexOf('#'); return i < 0 ? [e, ''] : [e.slice(0, i), e.slice(i)]; })();
  const c = code.replace(/^(\s*)(Show|Hide|Minimal)\b/, '$1<span class="b">$2</span>').replace(/^(\s*)([A-Z][A-Za-z]+)/, (m, s, w) => /^(Show|Hide|Minimal)$/.test(w) ? m : `${s}<span class="k">${w}</span>`)
    .replace(/(&quot;[^&]*?&quot;)/g, '<span class="s">$1</span>').replace(/(\s)(-?\d+)(?=\s|$)/g, '$1<span class="n">$2</span>');
  return (k != null ? `<span class="ln">${k}</span>` : '') + c + (comment ? `<span class="c">${comment}</span>` : '');
}
const stVal = () => cur().style;
function soundPatch(over) {
  const st = stVal(); const s = st.sound && st.sound !== 'None' ? st.sound : { id: 1, volume: 100, positional: false };
  return Object.assign({}, s, over);
}
Object.assign(ACT, {
  stVis: el => patch({ visibility: el.dataset.v }, el.dataset.v === 'Hide' ? 'hidden' : el.dataset.v === 'Minimal' ? 'minimal' : 'shown'),
  stFontSet: el => patch({ font: el.dataset.v ? Number(el.dataset.v) : null }, el.dataset.v ? `text size ${el.dataset.v}` : 'default text size'),
  stSwatch: el => { const k = el.dataset.k, old = stVal()[k]; patch({ [k]: el.dataset.c.split(',').map(Number).concat([old && old[3] != null ? old[3] : (k === 'bg' ? 240 : 255)]) }, `${k === 'bg' ? 'background' : k} colour`); },
  stUnset: el => patch({ [el.dataset.k]: null }, `default ${el.dataset.k === 'bg' ? 'background' : el.dataset.k} colour`),
  stSound: el => { const v = el.dataset.v; patch(v === '' ? { sound: null, custom: null } : v === 'None' ? { sound: 'None', custom: null } : { sound: soundPatch({ id: Number(v) }) }, v === '' ? 'no alert' : v === 'None' ? 'silenced' : `sound ${v}`); },
  stDrop: el => patch({ dropSound: el.dataset.v || null }, el.dataset.v === 'disable' ? 'drop sound muted' : el.dataset.v ? 'drop sound on' : 'default drop sound'),
  stIconSize: el => { const v = el.dataset.v, st = stVal(), ic = st.icon && st.icon !== 'off' ? st.icon : { color: 'White', shape: 'Circle' }; patch({ icon: v === '' ? null : v === 'off' ? 'off' : Object.assign({}, ic, { size: Number(v) }) }, 'minimap icon'); },
  stIconColor: el => { const st = stVal(), ic = st.icon && st.icon !== 'off' ? st.icon : { size: 1, shape: 'Circle' }; patch({ icon: Object.assign({}, ic, { color: el.dataset.v }) }, `minimap icon ${el.dataset.v.toLowerCase()}`); },
  stIconShape: el => { const st = stVal(), ic = st.icon && st.icon !== 'off' ? st.icon : { size: 1, color: 'White' }; patch({ icon: Object.assign({}, ic, { shape: el.dataset.v }) }, `minimap icon ${el.dataset.v.toLowerCase()}`); },
  stBeam: el => { const v = el.dataset.v, st = stVal(); patch({ effect: v === '' ? null : v === 'off' ? 'off' : { color: v, temp: !!(st.effect && st.effect.temp) } }, v ? `beam ${v.toLowerCase()}` : 'no beam'); },
  stPickSound: async () => { const n = await run(() => api.pickSound(G())); if (!n) return; await App.loadList(G()); patch({ custom: { file: n, volume: 100, optional: true } }, `sound file ${n}`); },
  playCustom: async el => { const n = el.dataset.name; if (!n) return; const src = await run(() => api.readSound(G(), n)); if (!src) return toast('That sound file is not in the filter folder.', true); new Audio(src).play().catch(() => toast('Could not play that file.', true)); },
  stLines: () => { S.ui.stLines = !S.ui.stLines; render(); },
  copyRule: () => { const l = cur(); navigator.clipboard.writeText(F.blockText(S.model, l.first)).then(() => toast('Copied.')); }
});
Object.assign(ON, {
  stColour: el => { const k = el.dataset.k, old = stVal()[k]; patch({ [k]: UI.fromHex(el.value, old && old[3] != null ? old[3] : (k === 'bg' ? 240 : 255)) }, `${k === 'bg' ? 'background' : k} colour`); },
  stAlpha: el => { const k = el.dataset.k, old = stVal()[k] || (k === 'bg' ? [0, 0, 0] : [200, 200, 200]); patch({ [k]: old.slice(0, 3).concat([Number(el.value)]) }, `${k === 'bg' ? 'background' : k} see-through`); },
  stContinue: el => patch({ continue: el.checked }, el.checked ? 'keeps checking later rules' : 'stops at this rule'),
  stFont: el => patch({ font: Number(el.value) }, `text size ${el.value}`),
  stVol: el => patch({ sound: soundPatch({ volume: Number(el.value) }) }, `volume ${el.value}`),
  stPos: el => patch({ sound: soundPatch({ positional: el.checked }) }, 'sound position'),
  stCustom: el => patch({ custom: el.value ? { file: el.value, volume: 100, optional: true } : null }, el.value ? `sound file ${el.value}` : 'no sound file'),
  stOptional: el => { const c = stVal().custom; patch({ custom: Object.assign({}, c, { optional: el.checked }) }, 'sound file check'); },
  stTemp: el => { const e = stVal().effect; patch({ effect: Object.assign({}, e, { temp: el.checked }) }, el.checked ? 'beam only while dropping' : 'beam stays'); }
});

// ---------- Which items ----------
const OPS = {
  str: [['==', 'is one of'], ['', 'contains'], ['!=', 'is none of']],
  num: [['>=', 'at least'], ['<=', 'at most'], ['==', 'exactly'], ['>', 'more than'], ['<', 'less than'], ['!=', 'not']],
  rarity: [['', 'is one of'], ['<=', 'at most'], ['>=', 'at least'], ['!=', 'is none of']],
  'count-str': [['>=', 'at least'], ['<=', 'at most'], ['==', 'exactly']]
};
OPS.sockets = OPS.num;
function curRule() {
  if (S.ruleBi == null || !S.model.blocks[S.ruleBi]) S.ruleBi = S.selBlocks ? S.selBlocks[0] : 0;
  return S.model.blocks[S.ruleBi];
}
const condNote = b => `Rule ${b.index + 1}: changed which items`;
SCREENS.items = {
  fixed: true,
  title: () => 'Which items',
  sub: () => { const b = curRule(); if (!b) return ''; const l = App.lookOf([b.index]); return `What a rule catches. Rule ${b.index + 1} of ${S.model.blocks.length}${l.group ? ' · ' + esc(lookName(l)) : ''}`; },
  actions: () => `<button class="btn icon" title="Previous rule" data-act="ruleStep" data-d="-1">${icon('up', 16)}</button><button class="btn icon" title="Next rule" data-act="ruleStep" data-d="1">${icon('down', 16)}</button><button class="btn" data-act="go" data-view="rules">${icon('rules', 16)}See as text</button>`,
  render() {
    const b = curRule(); if (!b) return '<div class="empty">This filter has no rules yet.</div>';
    const types = K.conditions(G()), conds = F.conditionsOf(b);
    const rows = conds.map((c, i) => condRow(c, i, types)).join('');
    const bt = b.items.find(i => i.keyword === 'BaseType'), cls = b.items.find(i => i.keyword === 'Class');
    const names = bt ? bt.args.map(a => a.v) : cls ? cls.args.map(a => a.v) : [];
    const firstCls = cls && cls.args[0] ? cls.args[0].v : '';
    const l = App.lookOf([b.index]), s = App.sampleOfBlock(b);
    const used = new Set(conds.map(c => c.keyword));
    const right = `<aside class="card pad" style="overflow:auto" data-scroll="klist"><h2>Every condition PoE ${G()} knows</h2>
      <p class="mute small" style="margin:6px 0 4px">The ${Object.keys(types).length} conditions PoE ${G()} understands. Click one to add it. A PoE ${G() === 2 ? 1 : 2} filter shows the PoE ${G() === 2 ? 1 : 2} list instead.</p>
      <div class="klist">${K.conditionGroups(G()).map(gr => `<h4>${gr.group}</h4>${gr.keywords.map(k => `<button data-act="condNew" data-k="${k}"${used.has(k) ? ' disabled style="opacity:.45"' : ''}><span><b>${esc(K.nameOf(k))}</b><small>${k} · ${typeWord(types[k])}</small></span><span class="plus">+</span></button>`).join('')}`).join('')}</div></aside>`;
    const main = `<div class="col" data-scroll="itemsL" style="overflow:auto;display:flex;flex-direction:column;gap:14px;padding-bottom:30px">
      <div class="card pad"><h2 style="margin-bottom:6px">Catch an item when all of these are true</h2>
        ${rows || '<p class="mute" style="padding:12px 0">No conditions: this rule catches every item that gets this far.</p>'}
        <p class="faint small" style="margin-top:10px">Tip: pick one from the list on the right. It only has what this game understands, so you can't break the file.</p></div>
      ${names.length ? `<div class="card pad"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h2>Caught right now</h2><span class="faint small">${plural(names.length, bt ? 'base type' : 'class')}${names.length > 24 ? ' · first 24' : ''}</span></div>
        <div class="caught">${names.slice(0, 24).map(n => `<div>${UI.art(UI.kindFor(bt ? firstCls : n, bt ? n : ''), 30)}<span>${esc(n)}</span></div>`).join('')}</div></div>` : ''}
      <div class="card pad row" style="gap:16px"><div class="grow"><h2>Then</h2><p class="mute small" style="margin-top:4px">${b.kind === 'Hide' ? 'Hide it' : b.kind === 'Minimal' ? 'Show it small (Ruthless)' : 'Show it'} with the look "${esc(l.group ? lookName(l) : 'this rule')}". ${b.continues ? 'Later rules are still checked and can add to it.' : 'Later rules are skipped.'}</p></div>
        <div style="width:260px">${UI.stage(l.style, s.text, s.kind, 90, 0.45)}</div><button class="btn" data-act="condLook">${icon('studio', 16)}Change look</button></div></div>`;
    return `<div class="rules" style="grid-template-columns:1fr 360px">${main}${right}</div>`;
  }
};
const typeWord = t => ({ num: 'number', str: 'list', bool: 'yes or no', rarity: 'Normal to Unique', sockets: 'count', 'count-str': 'count and names' }[t] || 'text');
function condRow(c, i, types) {
  const t = types[c.keyword];
  const nm = `<div class="nm"><b>${esc(K.nameOf(c.keyword))}</b><span>${c.keyword}</span></div>`;
  const del = `<button class="btn icon sm" title="Remove this condition" data-act="condDel" data-i="${i}">${icon('trash', 14)}</button>`;
  if (!t) return `<div class="cond">${nm}<span class="pill bad">${K.knownAnywhere(c.keyword) ? `PoE ${G() === 2 ? 1 : 2} only` : 'Unknown'}</span><span class="mono small">${esc(c.op + ' ' + c.args.join(' '))}</span>${del}</div>`;
  const opSel = OPS[t] ? `<select class="input" data-on="condOp" data-i="${i}">${OPS[t].map(([v, n]) => `<option value="${v}"${(c.op || '') === v || (v === '' && c.op === '=') ? ' selected' : ''}>${n}</option>`).join('')}</select>` : '<span></span>';
  let vals;
  const ed = S.ui.pillEdit && S.ui.pillEdit.cond === pillKey(i) ? S.ui.pillEdit.k : -1;
  const pills = (arr, from, list) => App.pills({ vals: arr, from, act: 'cond', attrs: ` data-i="${i}"`, edit: ed, list });
  if (t === 'num' || t === 'sockets') vals = `<input class="input" style="width:110px" value="${esc(c.args[0] || '')}" data-on="condNum" data-i="${i}" data-k="0">${c.keyword === 'AreaLevel' ? '<span class="faint small">area level of the zone</span>' : ''}`;
  else if (t === 'bool') vals = `<select class="input" data-on="condNum" data-i="${i}" data-k="0">${['True', 'False'].map(v => `<option${String(c.args[0]).toLowerCase() === v.toLowerCase() ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
  else if (t === 'rarity') {
    if (/[<>]/.test(c.op)) vals = `<select class="input" data-on="condNum" data-i="${i}" data-k="0">${K.RARITIES.map(v => `<option${c.args[0] === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
    else vals = K.RARITIES.map(v => `<button class="chip${c.args.includes(v) ? ' on' : ''}" data-act="condRar" data-i="${i}" data-v="${v}">${v}</button>`).join('');
  } else if (t === 'count-str') {
    const hasN = /^\d+$/.test(c.args[0] || '');
    vals = `<input class="input" style="width:60px" title="How many of them" value="${esc(hasN ? c.args[0] : '1')}" data-on="condCount" data-i="${i}">${pills(hasN ? c.args.slice(1) : c.args, hasN ? 1 : 0)}`;
  } else vals = pills(c.args, 0, c.keyword === 'Class' ? 'classlist' : '');
  return `<div class="cond">${nm}${opSel}<div class="vals">${vals}</div>${del}</div>`;
}
// Which pill is being edited: the rule and condition it belongs to, so it doesn't follow you to another rule.
const pillKey = i => curRule().index + ':' + i;
const splitNames = v => v.split(/\s*,\s*/).filter(Boolean);
function editConds(fn) {
  const b = curRule(); const conds = F.conditionsOf(b).map(c => ({ keyword: c.keyword, op: c.op, args: c.args.slice() }));
  if (fn(conds) === false) return false;
  setText(F.setConditions(S.model, b.index, conds), condNote(b));
}
Object.assign(ACT, {
  ruleStep: el => { const b = curRule(); S.ruleBi = Math.max(0, Math.min(S.model.blocks.length - 1, b.index + Number(el.dataset.d))); render(); },
  condDel: el => editConds(c => { c.splice(Number(el.dataset.i), 1); }),
  condRm: el => editConds(c => { c[Number(el.dataset.i)].args.splice(Number(el.dataset.k), 1); }),
  condAdd: el => {
    const i = Number(el.dataset.i), v = el.value.trim(); if (!v) return;
    editConds(c => { c[i].args.push(...splitNames(v)); });
    App.pillFocus(`.vadd[data-enter="condAdd"][data-i="${i}"]`);
  },
  condEdit: el => { S.ui.pillEdit = { cond: pillKey(Number(el.dataset.i)), k: Number(el.dataset.k) }; render(); App.pillFocus(); },
  condCancel: () => { S.ui.pillEdit = null; render(); },
  condSet: el => {
    const i = Number(el.dataset.i), k = Number(el.dataset.k), e = S.ui.pillEdit;
    if (!e || e.cond !== pillKey(i) || e.k !== k) return;
    S.ui.pillEdit = null;
    const names = splitNames(el.value.trim());
    if (editConds(c => { const a = c[i].args; if (names.length === 1 && a[k] === names[0]) return false; a.splice(k, 1, ...names); }) === false) render();
  },
  condRar: el => editConds(c => { const x = c[Number(el.dataset.i)]; const k = x.args.indexOf(el.dataset.v); if (k >= 0) x.args.splice(k, 1); else x.args.push(el.dataset.v); x.args.sort((a, b) => K.RARITIES.indexOf(a) - K.RARITIES.indexOf(b)); if (!x.args.length) return false; }),
  condNew: async el => {
    const k = el.dataset.k, t = K.conditions(G())[k];
    let cond = { keyword: k, op: '', args: [] };
    if (t === 'num' || t === 'sockets') cond = { keyword: k, op: '>=', args: ['1'] };
    else if (t === 'bool') cond = { keyword: k, op: '', args: ['True'] };
    else if (t === 'rarity') cond = { keyword: k, op: '<=', args: ['Rare'] };
    else {
      const r = await ask(`Add "${K.nameOf(k)}"`, [{ id: 'v', label: t === 'count-str' ? 'Mod names, separated by commas' : 'Names, separated by commas', value: '' }], 'Add');
      if (!r || !r.v.trim()) return;
      const names = r.v.split(/\s*,\s*/).filter(Boolean);
      cond = t === 'count-str' ? { keyword: k, op: '>=', args: ['1'].concat(names) } : { keyword: k, op: '==', args: names };
    }
    editConds(c => { c.push(cond); });
  },
  condLook: () => { selectGroupOf(curRule().index); go('studio'); }
});
Object.assign(ON, {
  condOp: el => editConds(c => { const x = c[Number(el.dataset.i)]; x.op = el.value; if (K.conditions(G())[x.keyword] === 'rarity' && /[<>]/.test(el.value)) x.args = [x.args[x.args.length - 1] || 'Rare']; }),
  condNum: el => editConds(c => { c[Number(el.dataset.i)].args[Number(el.dataset.k)] = el.value.trim(); }),
  condCount: el => editConds(c => { const x = c[Number(el.dataset.i)]; if (/^\d+$/.test(x.args[0] || '')) x.args[0] = el.value.trim(); else x.args.unshift(el.value.trim()); })
});

// ---------- Tiers ----------
function tierSections() {
  const tg = F.groups(S.model, 'tier').filter(g => g.tagged);
  const by = new Map();
  for (const g of tg) { const k = g.type.split('->')[0]; if (!by.has(k)) by.set(k, []); by.get(k).push(g); }
  const FIRST = ['currency', 'uniques', 'gems', 'waystones', 'maps', 'jewels', 'divination', 'fragments', 'gold', 'flasks', 'rare', 'exotic'];
  const rank = k => { const i = FIRST.indexOf(k); return i < 0 ? 99 : i; };
  return [...by].map(([k, list]) => ({ key: k, name: list[0].section, list })).sort((a, b) => rank(a.key) - rank(b.key));
}
// Which Tiers section a tip shows in: the one holding the rule it sits in front of,
// else the nearest tier below it, else the first section.
function tipSections(secs, list) {
  const at = new Map();
  for (const t of list) {
    let sec = null;
    if (t.near != null) {
      sec = secs.find(s => s.list.some(g => g.blocks.includes(t.near)));
      if (!sec) { let best = Infinity; for (const s of secs) for (const g of s.list) { const d = g.blocks[0] - t.near; if (d >= 0 && d < best) { best = d; sec = s; } } }
    }
    sec = sec || secs[0];
    if (sec) at.set(t.id, sec.key);
  }
  return at;
}
const SECTION_ICON = { currency: 'orb', uniques: 'ring', gems: 'gem', waystones: 'waystone', maps: 'waystone', jewels: 'jewel', flasks: 'flask', gold: 'gold', fragments: 'fragment', divination: 'card', relics: 'fragment', rare: 'armour', exotic: 'gloves' };
SCREENS.tiers = {
  title: () => 'Tiers',
  sub: () => 'Turn whole groups of items on or off.',
  render() {
    const secs = tierSections();
    if (!secs.length) return `<div class="card pad" style="max-width:640px"><h2>No tiers in this filter</h2><p class="mute" style="margin-top:8px">This filter has no tier tags ($type and $tier, as NeverSink and FilterBlade write them). Use Looks to show or hide groups instead.</p><button class="btn" style="margin-top:12px" data-act="go" data-view="looks">Open Looks</button></div>${tierTipsOnly()}`;
    const P = window.Personal, tl = P ? P.tips() : [], on = P && P.tipsOn(), where = tipSections(secs, tl);
    const openIn = k => on ? tl.filter(t => t.open && where.get(t.id) === k).length : 0;
    const cur2 = secs.find(s => s.key === S.ui.tierSec) || (on && secs.find(s => openIn(s.key))) || secs.find(s => s.key === 'currency') || secs[0];
    S.ui.tierSec = cur2.key;
    const h = App.headInfo(S.text.slice(0, 4096));
    const shown = cur2.list.filter(g => S.model.blocks[g.blocks[0]].kind !== 'Hide').length;
    const rows = cur2.list.map(g => {
      const b0 = S.model.blocks[g.blocks[0]], on = b0.kind !== 'Hide', s = App.sampleOfBlock(b0);
      const ex = g.blocks.map(bi => { const bt = S.model.blocks[bi].items.find(i => i.keyword === 'BaseType'); return bt ? bt.args.map(a => a.v).slice(0, 4).join(', ') : summaryOf(S.model.blocks[bi]); }).filter(Boolean)[0] || 'Any item that gets this far';
      return `<div class="card trow${on ? '' : ' off'}"><button class="toggle${on ? ' on' : ''}" role="switch" aria-checked="${on}" title="${on ? 'Shown: click to hide' : 'Hidden: click to show'}" data-act="tierToggle" data-b="${g.blocks[0]}"></button>
        ${UI.art(s.kind, 30)}<div class="txt"><b title="${esc(ex)}">${esc(ex)}</b><span>${esc(g.label)} · ${plural(g.blocks.length, 'rule')} · ${on ? 'shown' : 'hidden'}</span></div>
        <div class="prev">${UI.label(Object.assign({}, g.style, { visibility: 'Show' }), s.text, 0.42)}</div><button class="btn sm ghost" data-act="tierLook" data-b="${g.blocks[0]}">Change look</button></div>`;
    }).join('');
    return `<div class="tiers"><div class="card typelist">${secs.map(s => `<button class="${s === cur2 ? 'on' : ''}" data-act="tierSec" data-k="${esc(s.key)}">${UI.art(SECTION_ICON[s.key] || UI.kindFor(s.name, ''), 20)}<span>${esc(s.name)}${openIn(s.key) ? `<span class="tipcount">${plural(openIn(s.key), 'tip')}</span>` : ''}</span><span>${s.list.length}</span></button>`).join('')}</div>
      <div><div class="card pad row" style="margin-bottom:14px"><div class="grow"><h2>${h.strict ? 'Strictness: ' + esc(App.strictName(h.type) || h.strict) : 'Your own tiers'}</h2><p class="mute small" style="margin-top:4px">${h.who === 'NeverSink' ? 'Strictness was chosen when this filter was made. For another one, make a new filter from NeverSink. Switches here hide or show single tiers on top of it.' : 'Switch a tier off to hide it, whatever else the filter says.'}</p></div>
        <button class="btn sm" data-act="tierAll" data-v="Show">Show all</button><button class="btn sm" data-act="tierAll" data-v="Hide">Hide all</button></div>
        <div class="row" style="margin-bottom:10px"><h2>${esc(cur2.name)}</h2><span class="faint small">${plural(cur2.list.length, 'tier')} · ${shown} shown · switch one off to hide it</span></div>${P ? P.bar(tl) : ''}${on ? tl.filter(t => (t.open || t.applied) && where.get(t.id) === cur2.key).map(t => P.card(t)).join('') : ''}${rows}</div></div>`;
  }
};
function tierTipsOnly() {
  const P = window.Personal; if (!P) return '';
  const tl = P.tips();
  return `<div style="max-width:760px;margin-top:16px">${P.bar(tl)}${P.tipsOn() ? tl.filter(t => t.open || t.applied).map(t => P.card(t)).join('') : ''}</div>`;
}
const tierOf = bi => { for (const s of tierSections()) for (const g of s.list) if (g.blocks.includes(bi)) return g; return null; };
Object.assign(ACT, {
  tierSec: el => { S.ui.tierSec = el.dataset.k; render(); },
  tierToggle: el => { const g = tierOf(Number(el.dataset.b)); if (!g) return; const on = S.model.blocks[g.blocks[0]].kind !== 'Hide'; setText(F.applyStyle(S.model, g.blocks, { visibility: on ? 'Hide' : 'Show' }), `${g.section} · ${g.label}: ${on ? 'hidden' : 'shown'}`); },
  tierAll: el => { const s = tierSections().find(x => x.key === S.ui.tierSec); if (!s) return; setText(F.applyStyle(S.model, s.list.flatMap(g => g.blocks), { visibility: el.dataset.v }), `${s.name}: all ${el.dataset.v === 'Hide' ? 'hidden' : 'shown'}`); },
  tierLook: el => { S.selBlocks = (tierOf(Number(el.dataset.b)) || { blocks: [Number(el.dataset.b)] }).blocks.slice(); go('studio'); }
});

// ---------- Item check ----------
const EXAMPLES = {
  2: [['Divine Orb', { class: 'Stackable Currency', baseType: 'Divine Orb', rarity: 'Normal', stackSize: 1 }], ['Orb of Transmutation', { class: 'Stackable Currency', baseType: 'Orb of Transmutation', rarity: 'Normal', stackSize: 1 }],
    ['Waystone T16', { class: 'Waystones', baseType: 'Waystone (Tier 16)', rarity: 'Normal', waystoneTier: 16, itemLevel: 80 }], ['Magic gloves', { class: 'Gloves', baseType: 'Vaal Mitts', rarity: 'Magic', itemLevel: 78 }],
    ['Rare boots', { class: 'Boots', baseType: 'Sandsworn Sandals', rarity: 'Rare', itemLevel: 82, baseEvasion: 120 }], ['Uncut gem', { class: 'Uncut Skill Gems', baseType: 'Uncut Skill Gem', rarity: 'Normal', itemLevel: 19 }]],
  1: [['Divine Orb', { class: 'Stackable Currency', baseType: 'Divine Orb', rarity: 'Normal', stackSize: 1 }], ['Scroll of Wisdom', { class: 'Stackable Currency', baseType: 'Scroll of Wisdom', rarity: 'Normal', stackSize: 1 }],
    ['Map T16', { class: 'Maps', baseType: 'Crimson Temple Map', rarity: 'Rare', mapTier: 16, itemLevel: 83 }], ['Rare chest', { class: 'Body Armours', baseType: 'Vaal Regalia', rarity: 'Rare', itemLevel: 86, baseEnergyShield: 175 }],
    ['Tabula Rasa', { class: 'Body Armours', baseType: 'Simple Robe', rarity: 'Unique', itemLevel: 70 }], ['Gem', { class: 'Skill Gems', baseType: 'Fireball', rarity: 'Normal', gemLevel: 20, quality: 20 }]]
};
const FIELDS = [['class', 'Class', 'text'], ['baseType', 'Base type', 'text'], ['rarity', 'Rarity', 'rarity'], ['itemLevel', 'Item level', 'num'], ['areaLevel', 'Area level', 'num'],
  ['baseArmour', 'Armour', 'num'], ['baseEvasion', 'Evasion', 'num'], ['baseEnergyShield', 'Energy shield', 'num'],
  ['stackSize', 'Stack size', 'num'], ['quality', 'Quality', 'num'], ['sockets', 'Sockets', 'num'], ['tier', 'Waystone / map tier', 'num'], ['unidentifiedItemTier', 'Unidentified tier (PoE 2)', 'num'], ['gemLevel', 'Gem level', 'num'],
  ['corrupted', 'Corrupted', 'bool'], ['identified', 'Identified', 'bool'], ['mirrored', 'Mirrored', 'bool']];
function item() {
  if (!S.ui.item) S.ui.item = Object.assign({ areaLevel: 65 }, EXAMPLES[G()][0][1]);
  const it = Object.assign({ mods: [] }, S.ui.item);
  const tier = it.waystoneTier || it.mapTier || it.tier;
  if (tier) { it.waystoneTier = tier; it.mapTier = tier; }
  return it;
}
SCREENS.check = {
  title: () => 'Item check',
  sub: () => 'Will I see this drop? Pick an item or paste one from the game.',
  render() {
    const it = item(), r = F.match(S.model, it, G(), K), last = r.trail[r.trail.length - 1];
    const name = it.baseType || it.class || 'Item';
    const st = Object.assign({}, r.style || {}, { visibility: r.kind });
    const scene = UI.scene([{ x: 50, y: 74, style: st, text: name, kind: UI.kindFor(it.class, it.baseType), scale: 0.4, art: 26, beamH: 150 }], { h: 230, extra: `<div class="minimap">${UI.mapIcon(st.icon, 18) || '<span class="faint small">no icon</span>'}</div>` });
    const verdict = r.fallthrough ? `<div class="verdict none"><h2>No rule catches it</h2><p class="mute small" style="margin-top:4px">The game shows it with its plain default look.</p></div>`
      : `<div class="verdict${r.visible ? '' : ' hidden'}"><h2>${r.visible ? 'Shown' : 'Hidden'}, decided by rule ${last.block + 1}</h2>
        <p class="mute small" style="margin:4px 0 10px">${esc(lookName(App.lookOf([last.block])))}. ${soundText(st) !== 'None' ? esc(soundText(st)) + '. ' : ''}${st.icon && st.icon !== 'off' ? esc(iconText(st.icon)) + ' on the minimap. ' : ''}${r.visible ? '' : 'Holding Alt in game still shows it.'}</p>
        <div class="row"><button class="btn pri sm" data-act="chkLook" data-b="${last.block}">${icon('studio', 14)}Change this look</button><button class="btn sm" data-act="chkVis" data-b="${last.block}">${r.visible ? 'Hide' : 'Show'} items like this</button><button class="btn sm" data-act="chkWhy" data-b="${last.block}">Why this rule?</button></div></div>`;
    const P = window.Personal;
    let tipHtml = '';
    if (P && P.tipsOn()) {
      const t = Advisor.tipForItem(P.tips(), it, G());
      if (t && (t.open || t.applied)) tipHtml = P.card(t, { here: 'items like this one' });
    }
    const trail = r.trail.map((t, k) => { const b = S.model.blocks[t.block]; const decides = k === r.trail.length - 1; return `<div><span class="mono small faint">#${t.block + 1}</span><span>${esc(summaryOf(b) || 'Any item')}${t.continues ? ' <span class="faint">(keeps checking)</span>' : ''}</span><span class="small" style="color:${decides ? 'var(--green)' : 'var(--faint)'}">${decides ? 'decides: ' + b.kind.toLowerCase() : 'adds to the look'}</span></div>`; }).join('');
    const field = ([k, n, t]) => {
      const v = k === 'tier' ? (it.waystoneTier || '') : it[k];
      if (t === 'bool') return `<span>${n}</span><span><input type="checkbox" data-on="itemField" data-k="${k}"${v ? ' checked' : ''}></span>`;
      if (t === 'rarity') return `<span>${n}</span><select class="input" data-on="itemField" data-k="${k}"><option value="">—</option>${K.RARITIES.map(x => `<option${v === x ? ' selected' : ''}>${x}</option>`).join('')}</select>`;
      return `<span>${n}</span><input class="input" ${t === 'num' ? 'type="number"' : `list="${k === 'class' ? 'classlist' : ''}"`} value="${esc(v ?? '')}" data-on="itemField" data-k="${k}">`;
    };
    const fields = FIELDS.filter(f => G() === 2 || f[0] !== 'unidentifiedItemTier');
    return `<div class="icheck"><div class="icmain" data-scroll="checkM">
      <div class="card pad"><div class="ichd"><h2>The item</h2><span class="faint small">Paste it from the game, pick an example, or fill in what you know. Empty fields are unknown.</span></div>
        <div class="icpaste"><div class="paste">${icon('clip', 18)}<div class="grow"><b>Paste an item</b><span class="faint small">In game: hover it, Ctrl+C. Here: Ctrl+V.</span></div><textarea class="input" id="pasteBox" data-live="paste" placeholder="Item Class: …"></textarea></div>
          <div><p class="lbl" style="margin-bottom:6px">Examples</p><div class="row wrap">${EXAMPLES[G()].map(([n], i) => `<button class="chip" data-act="chkEx" data-i="${i}">${esc(n)}</button>`).join('')}</div></div></div>
        <div class="kv kv3">${fields.map(field).join('')}</div></div>
      ${verdict}${tipHtml}${r.trail.length ? `<div class="card pad"><h2 style="margin-bottom:10px">How the filter got there, top to bottom</h2><div class="trail">${trail}</div></div>` : ''}</div>
      <aside class="spv"><div class="card spcard"><div class="sphd"><b>Preview</b><span class="faint small">on the ground</span></div>${scene}</div></aside></div>`;
  }
};
Object.assign(ACT, {
  chkEx: el => { S.ui.item = Object.assign({ areaLevel: 65 }, EXAMPLES[G()][Number(el.dataset.i)][1]); render(); },
  chkLook: el => { selectGroupOf(Number(el.dataset.b)); go('studio'); },
  chkWhy: el => { S.ruleBi = Number(el.dataset.b); go('rules'); },
  chkVis: el => { const bi = Number(el.dataset.b), b = S.model.blocks[bi]; const v = b.kind === 'Hide' ? 'Show' : 'Hide'; setText(F.applyStyle(S.model, [bi], { visibility: v }), `Rule ${bi + 1}: ${v === 'Hide' ? 'hidden' : 'shown'}`); }
});
Object.assign(ON, {
  paste: el => { const it = F.parseItemText(el.value); if (it && (it.baseType || it.class)) { S.ui.item = Object.assign({ areaLevel: (S.ui.item || {}).areaLevel || 65 }, it); el.value = ''; render(); toast('Item read from the game text.'); } },
  itemField: el => {
    const k = el.dataset.k, t = (FIELDS.find(f => f[0] === k) || [])[2];
    const v = t === 'bool' ? el.checked : t === 'num' ? (el.value === '' ? undefined : Number(el.value)) : (el.value || undefined);
    if (k === 'tier') { S.ui.item.waystoneTier = v; S.ui.item.mapTier = v; } else S.ui.item[k] = v;
    render();
  }
});

// ---------- Sounds ----------
SCREENS.sounds = {
  title: () => 'Sounds',
  sub: () => 'Everything this filter plays, in one mixer.',
  render() {
    const g = G(), files = (S.lists[g] && S.lists[g].sounds) || [];
    const withSound = S.groups.filter(x => x.kind !== 'Hide' && ((x.style.sound && x.style.sound !== 'None') || x.style.custom));
    const vol = x => x.style.custom ? (x.style.custom.volume ?? 100) : (x.style.sound.volume ?? 100);
    let rows = withSound.slice().sort((a, b) => vol(b) - vol(a));
    const f = S.ui.sndFilter;
    if (f) rows = rows.filter(x => f.startsWith('c:') ? x.style.custom && x.style.custom.file === f.slice(2) : x.style.sound && x.style.sound.id === Number(f));
    const opts = x => `<option value="">No alert</option>${Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}"${!x.style.custom && x.style.sound && x.style.sound.id === i + 1 ? ' selected' : ''}>Sound ${i + 1}</option>`).join('')}${files.map(s => `<option value="c:${esc(s.name)}"${x.style.custom && x.style.custom.file === s.name ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}${x.style.custom && !files.some(s => s.name === x.style.custom.file) ? `<option selected value="c:${esc(x.style.custom.file)}">${esc(x.style.custom.file)} (missing)</option>` : ''}`;
    const mixer = rows.map(x => { const s = App.sampleOf(x.blocks); const v = vol(x); return `<div class="mix">${UI.art(s.kind, 26)}<b title="${esc(x.section + ' · ' + x.label)}">${esc(x.section)} · ${esc(x.label)}</b>
      <select class="input" data-on="mixSound" data-b="${x.blocks[0]}">${opts(x)}</select><input type="range" min="0" max="300" value="${v}" data-on="mixVol" data-b="${x.blocks[0]}"><span class="mono small">${v}</span>
      <label class="row small"><input type="checkbox" data-on="mixPos" data-b="${x.blocks[0]}"${x.style.sound && x.style.sound.positional ? ' checked' : ''}${x.style.custom ? ' disabled' : ''}> From the item</label></div>`; }).join('');
    const used = id => withSound.filter(x => !x.style.custom && x.style.sound.id === id).length;
    const wave = (seed, n = 22) => Array.from({ length: n }, (_, i) => `<i style="height:${4 + Math.round(16 * Math.abs(Math.sin(seed * 7.3 + i * 1.7) * Math.cos(i * 0.6 + seed)))}px"></i>`).join('');
    const customUse = n => withSound.filter(x => x.style.custom && x.style.custom.file === n).length;
    const missing = [...new Set(withSound.filter(x => x.style.custom && !files.some(s => s.name === x.style.custom.file)).map(x => x.style.custom.file))];
    const clink = clinkState();
    return `<div class="sounds"><div class="stack">
      <div class="card pad"><div class="row" style="justify-content:space-between;margin-bottom:6px"><h2>Mixer</h2><span class="faint small">Volume goes 0 to 300. 100 is the game's normal level.${f ? ` · showing ${f.startsWith('c:') ? esc(f.slice(2)) : 'sound ' + f} <button class="btn sm ghost" data-act="sndFilter" data-v="">show all</button>` : ''}</span></div>
        ${mixer || '<p class="mute" style="padding:10px 0">No look plays a sound yet. Pick one in Style studio.</p>'}
        <div class="row" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)"><b style="width:150px">All alerts at once</b><input type="range" class="grow" min="10" max="200" step="5" value="${S.ui.master || 100}" data-live="masterLive" id="master"><b id="masterOut" class="mono" style="width:48px;text-align:right">${S.ui.master || 100}%</b><button class="btn sm" data-act="masterApply">Apply</button></div>
        <p class="faint small" style="margin-top:6px">Scales every alert in the filter, keeping their order from loud to quiet.</p></div>
      <div class="card pad"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h2>The game's 16 built-in alerts</h2><span class="faint small">They live inside the game, so they only play there. Click one to see who uses it.</span></div>
        <div class="alerts">${Array.from({ length: 16 }, (_, i) => { const n = used(i + 1); return `<button class="alert${n ? ' on' : ''}" data-act="sndFilter" data-v="${i + 1}"><div class="row" style="justify-content:space-between"><b>${i + 1}</b><span class="faint small">${n ? `used by ${plural(n, 'look')}` : 'unused'}</span></div><div class="wave">${wave(i + 1)}</div></button>`; }).join('')}</div></div></div>
      <div class="stack"><div class="card pad"><h2>Your own sound files</h2><p class="mute small" style="margin:4px 0 10px">Kept in the filter folder, where the game looks for them.</p>
        ${files.map(s => `<div class="row" style="padding:8px 0;border-top:1px solid var(--line)"><button class="btn icon sm" data-act="playCustom" data-name="${esc(s.name)}" title="Play">${icon('play', 14)}</button><div class="grow"><b class="small">${esc(s.name)}</b><div class="faint small">${Math.round(s.size / 1024)} KB · ${customUse(s.name) ? `used by ${plural(customUse(s.name), 'look')}` : 'not used yet'}</div></div><button class="btn sm ghost" data-act="sndFilter" data-v="c:${esc(s.name)}">Who uses it</button></div>`).join('') || '<p class="faint small">No sound files in the folder yet.</p>'}
        ${missing.map(m => `<div class="banner bad" style="margin:8px 0 0">${icon('warn', 16)}<span>${esc(m)} is used but missing from the folder.</span></div>`).join('')}
        <button class="btn" style="margin-top:12px" data-act="sndAdd">${icon('upload', 16)}Add a sound file</button></div>
      <div class="card pad"><h2>The normal drop clink</h2>
        ${[['default', 'Game default', 'Every shown item clinks, as usual.'], ['quiet', 'Quiet floor', 'No clinks at all. Only alerts make noise.'], ['alerts', 'Clink only with an alert', 'Valuable drops make both sounds, the rest stay silent.']].map(([v, n, d]) => `<label class="radio"><input type="radio" name="clink" value="${v}" data-on="clink"${clink === v ? ' checked' : ''}><span><b>${n}</b><br><span class="mute small">${d}</span></span></label>`).join('')}
        ${clink === 'mixed' ? '<p class="faint small">Right now some rules mute it and some don\'t.</p>' : ''}</div></div></div>`;
  }
};
function clinkState() {
  const shown = S.model.blocks.filter(b => b.kind !== 'Hide');
  if (!shown.length) return 'default';
  const st = shown.map(b => ({ s: F.getStyle(b) }));
  const dis = st.filter(x => x.s.dropSound === 'disable').length;
  if (!dis && !st.some(x => x.s.dropSound === 'enable')) return 'default';
  if (dis === st.length) return 'quiet';
  const hasAlert = x => (x.s.sound && x.s.sound !== 'None') || x.s.custom;
  if (st.every(x => hasAlert(x) ? x.s.dropSound !== 'disable' : x.s.dropSound === 'disable')) return 'alerts';
  return 'mixed';
}
const groupAt = bi => S.groups.find(x => x.blocks.includes(bi));
function patchGroup(bi, p, what) { const g = groupAt(bi); if (!g) return; setText(F.applyStyle(S.model, g.blocks, p), `${g.section} · ${g.label}: ${what}`); }
Object.assign(ACT, {
  sndFilter: el => { S.ui.sndFilter = el.dataset.v || null; render(); },
  sndAdd: async () => { const n = await run(() => api.pickSound(G())); if (n) { await App.loadList(G()); toast(`${n} is in the filter folder now. Pick it for a look in the mixer or Style studio.`); render(); } },
  masterApply: () => {
    const f = (S.ui.master || 100) / 100; if (f === 1) return;
    const list = S.groups.filter(x => (x.style.sound && x.style.sound !== 'None') || x.style.custom).map(x => {
      const p = {};
      if (x.style.sound && x.style.sound !== 'None') p.sound = Object.assign({}, x.style.sound, { volume: Math.max(0, Math.min(300, Math.round((x.style.sound.volume ?? 100) * f))) });
      if (x.style.custom) p.custom = Object.assign({}, x.style.custom, { volume: Math.max(0, Math.min(300, Math.round((x.style.custom.volume ?? 100) * f))) });
      return { blocks: x.blocks, patch: p };
    });
    S.ui.master = 100;
    setText(F.applyStyles(S.model, list), `All alerts at ${Math.round(f * 100)}%`);
  }
});
Object.assign(ON, {
  masterLive: el => { S.ui.master = Number(el.value); document.getElementById('masterOut').textContent = el.value + '%'; },
  mixSound: el => { const v = el.value, bi = Number(el.dataset.b), g = groupAt(bi); if (!g) return; const old = g.style.sound && g.style.sound !== 'None' ? g.style.sound : null, vol = (old && old.volume) ?? (g.style.custom && g.style.custom.volume) ?? 100;
    patchGroup(bi, v === '' ? { sound: null, custom: null } : v.startsWith('c:') ? { custom: { file: v.slice(2), volume: vol, optional: true }, sound: null } : { sound: { id: Number(v), volume: vol, positional: !!(old && old.positional) }, custom: null }, v === '' ? 'no alert' : v.startsWith('c:') ? 'sound file ' + v.slice(2) : 'sound ' + v); },
  mixVol: el => { const bi = Number(el.dataset.b), g = groupAt(bi); if (!g) return; const v = Number(el.value);
    patchGroup(bi, g.style.custom ? { custom: Object.assign({}, g.style.custom, { volume: v }) } : { sound: Object.assign({}, g.style.sound, { volume: v }) }, `volume ${v}`); },
  mixPos: el => { const bi = Number(el.dataset.b), g = groupAt(bi); if (!g || !g.style.sound || g.style.sound === 'None') return; patchGroup(bi, { sound: Object.assign({}, g.style.sound, { positional: el.checked }) }, 'sound position'); },
  clink: el => {
    const v = el.value, list = [];
    for (const b of S.model.blocks) {
      const s = F.getStyle(b), alert = (s.sound && s.sound !== 'None') || s.custom;
      const want = v === 'default' ? null : v === 'quiet' ? (b.kind === 'Hide' ? s.dropSound : 'disable') : (b.kind === 'Hide' ? s.dropSound : alert ? null : 'disable');
      if ((want || null) !== (s.dropSound || null)) list.push({ blocks: [b.index], patch: { dropSound: want } });
    }
    setText(F.applyStyles(S.model, list), { default: 'Drop clink: game default', quiet: 'Drop clink: quiet floor', alerts: 'Drop clink: only with an alert' }[v]);
  }
});

// ---------- Themes ----------
SCREENS.themes = {
  title: () => 'Themes',
  sub: () => 'A theme is every look of a filter, saved so you can put it on another one.',
  actions: () => '<button class="btn" data-act="themeSave">' + icon('save', 16) + 'Save current as theme</button>',
  render() {
    App.loadThemes().then(t => { if (!S.ui.themesLoaded) { S.ui.themesLoaded = true; render(); } });
    const choices = App.themeChoices().filter(t => t.id !== 'none');
    const sel = choices.find(t => t.id === S.ui.theme) || choices[0];
    S.ui.theme = sel.id;
    const opts = S.ui.themeOpts || (S.ui.themeOpts = { colours: true, sizes: true, sounds: false, icons: true, beams: true });
    // preview: this filter's own top looks with the theme put on
    const top = App.topLooks(S.model, S.groups, 4);
    const tops = S.groups.filter(g => g.kind !== 'Hide').sort((a, b) => Themes.importance(b.style) - Themes.importance(a.style)).slice(0, 4);
    let styles = tops.map(g => g.style);
    if (sel.id.startsWith('saved:')) { const t = S.themes[Number(sel.id.slice(6))]; styles = tops.map((g, i) => (t.looks && t.looks[g.key]) ? Object.assign({}, g.style, t.looks[g.key]) : g.style); }
    else { const t = Themes.BUILT_IN.find(x => x.id === sel.id); styles = tops.map(g => Object.assign({}, g.style, Themes.pick(t.apply(g.style), opts))); }
    const pos = [[50, 50], [24, 70], [76, 72], [46, 90]];
    const scene = UI.scene(top.map((t, i) => ({ x: pos[i][0], y: pos[i][1], style: Object.assign({}, styles[i], { visibility: 'Show' }), text: t.text, kind: t.kind, scale: 0.5, art: 28, beamH: 200 })), { h: 330, extra: `<div class="card" style="position:absolute;left:14px;top:14px;padding:10px 14px;background:rgba(23,24,28,.9)"><b>${esc(sel.name)}</b><div class="faint small">${esc(sel.by)} · shown on this filter's own top looks</div></div>` });
    const changes = Themes.plan(S.groups, sel.id.startsWith('saved:') ? S.themes[Number(sel.id.slice(6))] : sel.id, opts).length;
    return `<div class="themes"><div>${scene}
      <div class="tgrid">${choices.map(t => `<div class="tcard${t.id === sel.id ? ' on' : ''}" role="button" tabindex="0" data-act="themeSel" data-id="${esc(t.id)}">${App.themePreview(t.id, 86)}<div class="row"><div class="grow"><b>${esc(t.name)}</b><br><span>${esc(t.by)}</span></div>${t.id.startsWith('saved:') ? `<button class="btn icon sm ghost" title="Delete this theme" data-act="themeDel" data-id="${esc(t.id)}">${icon('trash', 14)}</button>` : ''}</div></div>`).join('')}</div></div>
      <div class="card pad"><h2>Put it on this filter</h2><p class="mute small" style="margin:4px 0 10px">${esc(S.file.name)}</p>
        <p class="lbl">Take from the theme</p><div class="checks">${[['colours', 'Colours'], ['sizes', 'Text sizes'], ['sounds', 'Sounds'], ['icons', 'Minimap icons'], ['beams', 'Light beams']].map(([k, n]) => `<label><input type="checkbox" data-on="themeOpt" data-k="${k}"${opts[k] ? ' checked' : ''}> ${n}</label>`).join('')}</div>
        <p class="mute small" style="margin:8px 0 12px">Changes ${plural(changes, 'look')}. Which items show or hide stays the same.</p>
        <button class="btn pri" style="width:100%;justify-content:center" data-act="themeApply"${changes ? '' : ' disabled'}>Apply theme</button>
        <p class="faint small" style="margin-top:8px">Undo takes it back. Saving keeps a backup in History.</p></div></div>`;
  }
};
Object.assign(ACT, {
  themeSel: el => { S.ui.theme = el.dataset.id; render(); },
  themeApply: async () => {
    const id = S.ui.theme, name = (App.themeChoices().find(t => t.id === id) || {}).name;
    const text = await App.applyThemeTo(S.text, id, S.ui.themeOpts);
    setText(text, `Applied theme "${name}"`); toast(`Applied "${name}".`);
  },
  themeSave: async () => {
    const r = await ask('Save current looks as a theme', [{ id: 'name', label: 'Theme name', value: S.file.name + ' look' }], 'Save'); if (!r) return;
    const top = S.groups.filter(g => g.kind !== 'Hide').sort((a, b) => Themes.importance(b.style) - Themes.importance(a.style)).slice(0, 3).map(g => g.style);
    await App.loadThemes();
    S.themes.push({ name: r.name.trim() || 'My theme', time: Date.now(), looks: Themes.snapshotLooks(S.groups), sample: top });
    await run(() => api.saveThemes(S.themes)); S.ui.theme = 'saved:' + (S.themes.length - 1); render(); toast('Theme saved.');
  },
  themeDel: async (el, e) => {
    e.stopPropagation();
    const i = Number(el.dataset.id.slice(6)), t = S.themes[i];
    const r = await ask('Delete theme', [{ type: 'text', label: `Delete the theme "${t.name}"? Filters that used it keep their looks.` }], 'Delete'); if (!r) return;
    S.themes.splice(i, 1); await run(() => api.saveThemes(S.themes)); S.ui.theme = null; render();
  }
});
Object.assign(ON, { themeOpt: el => { S.ui.themeOpts[el.dataset.k] = el.checked; render(); } });

// ---------- Rules ----------
function rulePreview(b) {
  const st = Object.assign({}, F.getStyle(b), { visibility: b.kind }), s = App.sampleOfBlock(b);
  const sc = UI.scene([{ x: 50, y: 74, style: st, text: s.text, kind: s.kind, scale: 0.4, art: 26, beamH: 150 }], { h: 200, extra: `<div class="minimap" title="Minimap">${UI.mapIcon(st.icon, 18) || '<span class="faint small">no icon</span>'}</div>` });
  return `<div class="card spcard"><div class="sphd"><b>Preview</b><span class="faint small">${b.kind === 'Hide' ? 'hidden (shows with Alt)' : 'on the ground'}</span></div>${sc}</div>`;
}
SCREENS.rules = {
  fixed: true,
  title: () => 'Rules',
  sub: () => 'The file as the game reads it, top to bottom. For when you want full control.',
  render() {
    const probs = F.validate(S.model, G(), K);
    const bad = new Map(); for (const p of probs) { if (!bad.has(p.block)) bad.set(p.block, []); bad.get(p.block).push(p); }
    const q = (S.ui.ruleQ || '').toLowerCase(), f = S.ui.ruleF || 'All';
    let list = S.model.blocks;
    if (f === 'Shown') list = list.filter(b => b.kind !== 'Hide'); else if (f === 'Hidden') list = list.filter(b => b.kind === 'Hide'); else if (f === 'Problems') list = list.filter(b => bad.has(b.index));
    if (q) list = list.filter(b => F.blockText(S.model, b).toLowerCase().includes(q));
    const lim = S.ui.ruleLim || 200;
    const b = S.ruleBi != null && S.model.blocks[S.ruleBi] && (list.includes(S.model.blocks[S.ruleBi]) || !list.length) ? S.model.blocks[S.ruleBi] : list[0];
    if (b) S.ruleBi = b.index;
    const row = x => { const st = F.getStyle(x); const l = App.lookOf([x.index]); return `<button class="rrow${b && x.index === b.index ? ' on' : ''}" data-act="ruleSel" data-b="${x.index}"><span class="no">#${x.index + 1}</span><span class="kd ${x.kind}">${x.kind}</span><span class="sum">${esc(l.group ? l.group.section + ' · ' + l.group.label : summaryOf(x) || 'any item')}${l.group ? `<small>${esc(summaryOf(x) || 'any item')}</small>` : ''}</span><span class="row">${bad.has(x.index) ? `<span style="color:var(--red)">${icon('warn', 14)}</span>` : ''}<span class="aa" style="${UI.labelCSS(st, 0.3).replace(/font-size:[^;]+;/, '')}">Aa</span></span></button>`; };
    const left = `<div class="col" data-scroll="rulesL"><div class="row wrap"><input class="input grow" id="ruleQ" data-live="ruleQ" placeholder="Search, e.g. Waystone or SetFontSize" value="${esc(S.ui.ruleQ || '')}"></div>
      <div class="row wrap">${['All', 'Shown', 'Hidden', 'Problems'].map(x => `<button class="chip${f === x ? ' on' : ''}" data-act="ruleF" data-v="${x}">${x}${x === 'Problems' && probs.length ? ' · ' + probs.length : ''}</button>`).join('')}</div>
      ${probs.length ? `<div class="banner bad">${icon('warn', 16)}<span>${plural(probs.length, 'problem')}: ${esc(probs[0].msg)} in rule ${probs[0].block + 1}. The game will refuse the whole file until it's fixed.</span></div>` : ''}
      ${list.slice(0, lim).map(row).join('') || '<p class="mute">No rule matches.</p>'}
      ${list.length > lim ? `<button class="btn" data-act="ruleMore">Show ${Math.min(200, list.length - lim)} more (${list.length - lim} left)</button>` : ''}
      <p class="faint small">Showing ${Math.min(lim, list.length)} of ${plural(S.model.blocks.length, 'rule')}</p></div>`;
    let right = '<div class="col"></div>';
    if (b) {
      const lines = S.model.lines.slice(b.start, b.end), pr = bad.get(b.index) || [];
      const l = App.lookOf([b.index]);
      const code = S.ui.ruleEdit === b.index
        ? `<div class="editor"><textarea id="ruleText" spellcheck="false">${esc(F.blockText(S.model, b))}</textarea></div><div class="row"><button class="btn pri" data-act="ruleApply">Apply</button><button class="btn" data-act="ruleCancel">Cancel</button><span class="faint small">Applying checks that it is still one rule.</span></div>`
        : `<div class="code">${lines.map((x, k) => { const p = pr.find(y => y.line === b.start + k); return `<div class="${p ? 'bad' : ''}">${hl(x, k + 1)}</div>${p ? `<div style="padding:4px 10px 6px 34px;white-space:normal" class="small"><span style="color:var(--red)">${esc(p.msg)}.</span> <span class="mute">The game won't load this filter until it's removed.</span></div>` : ''}`; }).join('')}</div>`;
      right = `<div class="col" data-scroll="rulesR"><div class="card pad stack"><div class="row"><h2 class="grow">Rule ${b.index + 1} <span class="faint small" style="font-family:Inter;font-weight:400">${esc(l.group ? l.group.section + ' · ' + l.group.label : '')}</span></h2></div>
        <div class="row wrap"><button class="btn sm" data-act="ruleMove" data-d="-1"${b.index ? '' : ' disabled'}>${icon('up', 14)}Move up</button><button class="btn sm" data-act="ruleMove" data-d="1"${b.index < S.model.blocks.length - 1 ? '' : ' disabled'}>${icon('down', 14)}Move down</button>
          <button class="btn sm" data-act="ruleDup">${icon('copy', 14)}Duplicate</button><button class="btn sm" data-act="ruleForm">${icon('items', 14)}Edit as form</button><button class="btn sm" data-act="ruleEdit">${icon('edit', 14)}Edit text</button></div>
        <div class="rbody">${rulePreview(b)}<div>${code}</div></div>
        <div class="row">${pr.length ? `<button class="btn pri" data-act="ruleFix">Remove the ${pr.length > 1 ? plural(pr.length, 'bad line') : 'bad line'}</button>` : ''}<button class="btn danger" data-act="ruleDel">${icon('trash', 14)}Delete this rule</button></div></div>
        <p class="faint small">Rules are read top to bottom. The first one that matches an item decides its look, unless it says to keep checking.</p></div>`;
    }
    return `<div class="rules">${left}${right}</div>`;
  }
};
Object.assign(ACT, {
  ruleSel: el => { S.ruleBi = Number(el.dataset.b); S.ui.ruleEdit = null; render(); },
  ruleF: el => { S.ui.ruleF = el.dataset.v; S.ui.ruleLim = 200; render(); },
  ruleMore: () => { S.ui.ruleLim = (S.ui.ruleLim || 200) + 200; render(); },
  ruleMove: el => { const d = Number(el.dataset.d), bi = S.ruleBi; S.ruleBi = bi + d; S.selBlocks = null; setText(F.moveBlock(S.model, bi, d), `Rule ${bi + 1}: moved ${d < 0 ? 'up' : 'down'}`); },
  ruleDup: () => { const bi = S.ruleBi; S.ruleBi = bi + 1; S.selBlocks = null; setText(F.duplicateBlock(S.model, bi), `Rule ${bi + 1}: duplicated`); },
  ruleForm: () => go('items'),
  ruleEdit: () => { S.ui.ruleEdit = S.ruleBi; render(); },
  ruleCancel: () => { S.ui.ruleEdit = null; render(); },
  ruleApply: () => {
    const bi = S.ruleBi, t = document.getElementById('ruleText').value;
    const parsed = F.parse(t);
    if (parsed.blocks.length !== 1) return toast(parsed.blocks.length ? 'That text has more than one rule. Use Duplicate to add rules.' : 'A rule must start with Show, Hide or Minimal.', true);
    S.ui.ruleEdit = null; S.selBlocks = null;
    setText(F.replaceBlock(S.model, S.model.blocks[bi], t.replace(/\s+$/, '')), `Rule ${bi + 1}: edited by hand`);
  },
  ruleFix: () => {
    const probs = F.validate(S.model, G(), K).filter(p => p.block === S.ruleBi).map(p => p.line).sort((a, b) => b - a);
    let m = S.model, text = S.text;
    for (const ln of probs) { text = F.removeLine(m, ln); m = F.parse(text); }
    setText(text, `Rule ${S.ruleBi + 1}: removed ${plural(probs.length, 'line')} the game refuses`);
  },
  ruleDel: async () => {
    const bi = S.ruleBi;
    const r = await ask('Delete rule', [{ type: 'text', label: `Delete rule ${bi + 1}? Undo brings it back until you leave.` }], 'Delete'); if (!r) return;
    S.selBlocks = null; S.ruleBi = Math.max(0, bi - 1);
    setText(F.deleteBlock(S.model, bi), `Rule ${bi + 1}: deleted`);
  }
});
Object.assign(ON, { ruleQ: el => { S.ui.ruleQ = el.value; S.ui.ruleLim = 200; render(); } });

// ---------- History ----------
async function loadHistory() {
  const p = S.file.path;
  const list = await run(() => api.history(p)) || [];
  S.ui.hist = { path: p, list: list.slice().reverse(), texts: {} };
  render();
}
async function histText(id) {
  const h = S.ui.hist;
  if (id === 'now') return S.text;
  if (!(id in h.texts)) h.texts[id] = await run(() => api.historyRead(h.path, id));
  return h.texts[id];
}
SCREENS.history = {
  title: () => 'History',
  sub: () => 'Every save keeps a copy. The last 20 are kept for each filter.',
  render() {
    const h = S.ui.hist;
    if (!h || h.path !== S.file.path) { loadHistory(); return '<div class="empty">Loading…</div>'; }
    const entries = (S.text !== S.saved ? [{ id: 'now', time: Date.now(), note: App.ago ? [...new Set(S.notes)].slice(0, 3).join('; ') || 'Edited' : '', kind: 'now' }] : []).concat(h.list);
    if (!entries.length) return `<div class="card pad" style="max-width:640px"><h2>Nothing saved here yet</h2><p class="mute" style="margin-top:6px">Each time you save, a copy goes here with a note of what changed. You can go back to any of them.</p></div>`;
    const sel = entries.find(e => e.id === S.ui.histSel) || entries[0];
    S.ui.histSel = sel.id;
    const idx = entries.indexOf(sel), prev = entries[idx + 1];
    const tl = entries.map(e => `<button class="${e === sel ? 'on' : ''}" data-act="histSel" data-id="${esc(e.id)}"><span class="o"></span><span><small>${e.id === 'now' ? 'Now · not saved yet' : esc(App.when(e.time)) + (e.kind === 'start' ? ' · Start' : ' · Saved')}</small><b>${esc(e.note || 'Saved')}</b></span></button>`).join('');
    const d = S.ui.histDiff && S.ui.histDiff.key === sel.id + '|' + (prev ? prev.id : '') ? S.ui.histDiff : null;
    if (!d) computeDiff(sel, prev);
    let detail = '<div class="empty">Comparing…</div>';
    if (d) {
      const rows = d.diff ? d.diff.rows.slice(0, 400).map(r => r.t === '~' ? `<div class="gap">  ${esc(r.s)}</div>` : `<div class="${r.t === '+' ? 'add' : r.t === '-' ? 'del' : ''}">${r.t === ' ' ? ' ' : r.t} ${esc(r.s)}</div>`).join('') : '';
      detail = `<div class="card pad stack"><div><span class="faint small">${sel.id === 'now' ? 'Not saved yet' : esc(App.when(sel.time))}</span><h2 style="font-size:19px;margin-top:2px">${esc(sel.note || 'Saved')}</h2></div>
        ${d.ba ? `<div class="ba"><div><p class="lbl" style="margin-bottom:6px">Before</p>${UI.stage(d.ba[0], d.ba[2], d.ba[3], 110, 0.5)}</div><div><p class="lbl" style="margin-bottom:6px">After</p>${UI.stage(d.ba[1], d.ba[2], d.ba[3], 110, 0.5)}</div></div>` : ''}
        ${d.diff ? `<p class="faint small">${d.diff.added} lines added, ${d.diff.removed} removed${prev ? '' : ''}</p><div class="diff">${rows || '<div class="gap">  No changes</div>'}</div>` : `<p class="mute small">This is the first copy kept for this filter.</p>`}
        ${sel.id !== 'now' ? `<div class="row"><button class="btn pri" data-act="histBack">${icon('restore', 16)}Go back to this version</button><button class="btn" data-act="histNew">Save it as a new filter</button></div><p class="faint small">Going back is a save too, so you can undo it here.</p>` : ''}</div>`;
    }
    return `<div class="history"><div class="tl">${tl}</div>${detail}</div>`;
  }
};
async function computeDiff(sel, prev) {
  const key = sel.id + '|' + (prev ? prev.id : '');
  if (S.ui.histBusy === key) return;
  S.ui.histBusy = key;
  const a = prev ? await histText(prev.id) : null, b = await histText(sel.id);
  if (b == null) return;
  const out = { key, diff: a != null ? F.lineDiff(a, b, 2) : null, ba: null };
  if (a != null && out.diff.rows.some(r => r.t !== ' ' && r.t !== '~')) {
    const ma = F.parse(a), mb = F.parse(b), line = out.diff.firstLine;
    const bb = mb.blocks.find(x => line >= x.start && line < Math.max(x.end, x.start + 1)) || mb.blocks.find(x => x.start >= line);
    const ba = bb && ma.blocks[bb.index];
    if (bb && ba) { const s = App.sampleOfBlock(bb); out.ba = [Object.assign(F.getStyle(ba), { visibility: ba.kind }), Object.assign(F.getStyle(bb), { visibility: bb.kind }), s.text, s.kind]; }
  }
  S.ui.histDiff = out; S.ui.histBusy = null;
  if (S.view === 'history') render();
}
Object.assign(ACT, {
  histSel: el => { S.ui.histSel = el.dataset.id; render(); },
  histBack: async () => {
    const sel = S.ui.hist.list.find(e => e.id === S.ui.histSel); if (!sel) return;
    const t = await histText(sel.id); if (t == null) return;
    setText(t, `Went back to the version from ${App.when(sel.time)}`);
    await App.save(); S.ui.hist = null; S.ui.histSel = null; render();
  },
  histNew: async () => {
    const sel = S.ui.hist.list.find(e => e.id === S.ui.histSel); if (!sel) return;
    const r = await ask('Save as a new filter', [{ id: 'name', label: 'Name', value: `${S.file.name} (${new Date(sel.time).toLocaleDateString()})` }], 'Save'); if (!r) return;
    const t = await histText(sel.id); if (t == null) return;
    const p = await run(() => api.create(G(), r.name, t, `Copied from ${S.file.name}, version of ${App.when(sel.time)}`)); if (!p) return;
    await App.loadList(G()); toast('Saved as a new filter. It is in your Library.');
  }
});

// a class list for inputs that take item classes
document.addEventListener('DOMContentLoaded', () => {
  const dl = document.createElement('datalist'); dl.id = 'classlist'; document.body.appendChild(dl);
  const fill = () => { const g = S.file ? S.file.game : S.game; dl.innerHTML = K.CLASSES[g].map(c => `<option value="${esc(c)}">`).join(''); };
  fill(); setInterval(fill, 4000);
});
})();
