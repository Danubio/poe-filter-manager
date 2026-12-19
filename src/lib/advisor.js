// Personalization: what the player uses, and tips that turn it into filter rules.
// A profile never changes a filter by itself. A tip is applied only when the user picks
// one of its actions; the rules it writes are tagged "!personal:<tip>:<action>" so they
// can be found, undone, or refreshed later.
(function (exportTo, FilterLib, PobData) {
  const DEFS = [ // A to Z by name
    { id: 'ar', name: 'Armour', kw: 'BaseArmour', prop: 'baseArmour', look: 'Plate, the Strength look' },
    { id: 'es', name: 'Energy shield', kw: 'BaseEnergyShield', prop: 'baseEnergyShield', look: 'Robes and crowns, the Intelligence look' },
    { id: 'ev', name: 'Evasion', kw: 'BaseEvasion', prop: 'baseEvasion', look: 'Leather, the Dexterity look' }
  ];
  // Item classes exactly as the game spells them, A to Z.
  const GAME = {
    2: {
      main: ['Bows', 'Crossbows', 'Daggers', 'One Hand Maces', 'One Hand Swords', 'Quarterstaves', 'Sceptres', 'Spears', 'Staves', 'Talismans', 'Traps', 'Two Hand Maces', 'Two Hand Swords', 'Wands'],
      off: ['Bucklers', 'Crest Shields', 'Foci', 'Quivers', 'Targes', 'Tower Shields'],
      armour: ['Body Armours', 'Boots', 'Gloves', 'Helmets'],
      classes: [ // name, attributes, ascendancies A to Z, main hand, off hand, armour
        ['Druid', 'Str / Int', ['Oracle', 'Shaman'], ['Staves', 'Talismans'], [], ['ar', 'es']],
        ['Duelist', 'Str / Dex', ['Knight', 'Master at Arms'], ['One Hand Swords', 'Two Hand Swords'], ['Targes'], ['ar', 'ev']],
        ['Huntress', 'Dex', ['Amazon', 'Ritualist', 'Spirit Walker'], ['Spears'], ['Bucklers'], ['ev']],
        ['Mercenary', 'Str / Dex', ['Gemling Legionnaire', 'Tactician', 'Witchhunter'], ['Crossbows'], [], ['ar', 'ev']],
        ['Monk', 'Dex / Int', ['Acolyte of Chayula', 'Invoker', 'Martial Artist'], ['Quarterstaves'], [], ['es', 'ev']],
        ['Ranger', 'Dex', ['Deadeye', 'Pathfinder'], ['Bows'], ['Quivers'], ['ev']],
        ['Shadow', 'Dex / Int', ['Assassin', 'Infiltrator'], ['Daggers', 'Traps'], [], ['es', 'ev']],
        ['Sorceress', 'Int', ['Chronomancer', 'Disciple of Varashta', 'Stormweaver'], ['Staves', 'Wands'], ['Foci'], ['es']],
        ['Warrior', 'Str', ['Smith of Kitava', 'Titan', 'Warbringer'], ['One Hand Maces', 'Two Hand Maces'], ['Tower Shields'], ['ar']],
        ['Witch', 'Int', ['Blood Mage', 'Infernalist', 'Lich'], ['Sceptres', 'Wands'], ['Foci'], ['es']]
      ]
    },
    1: {
      main: ['Bows', 'Claws', 'Daggers', 'One Hand Axes', 'One Hand Maces', 'One Hand Swords', 'Rune Daggers', 'Sceptres', 'Staves', 'Thrusting One Hand Swords',
        'Two Hand Axes', 'Two Hand Maces', 'Two Hand Swords', 'Wands', 'Warstaves'],
      off: ['Quivers', 'Shields'],
      armour: ['Body Armours', 'Boots', 'Gloves', 'Helmets'],
      classes: [
        ['Duelist', 'Str / Dex', ['Champion', 'Gladiator', 'Slayer'], ['One Hand Swords', 'Two Hand Swords'], ['Shields'], ['ar', 'ev']],
        ['Marauder', 'Str', ['Berserker', 'Chieftain', 'Juggernaut'], ['Two Hand Axes', 'Two Hand Maces'], [], ['ar']],
        ['Ranger', 'Dex', ['Deadeye', 'Pathfinder', 'Warden'], ['Bows'], ['Quivers'], ['ev']],
        ['Scion', 'All', ['Ascendant'], [], [], []],
        ['Shadow', 'Dex / Int', ['Assassin', 'Saboteur', 'Trickster'], ['Claws', 'Daggers'], [], ['es', 'ev']],
        ['Templar', 'Str / Int', ['Guardian', 'Hierophant', 'Inquisitor'], ['Sceptres', 'Staves'], ['Shields'], ['ar', 'es']],
        ['Witch', 'Int', ['Elementalist', 'Necromancer', 'Occultist'], ['Wands'], ['Shields'], ['es']]
      ]
    }
  };
  const nice = c => c.replace(/^One Hand /, 'One-hand ').replace(/^Two Hand /, 'Two-hand ').replace(/^Thrusting One Hand /, 'Thrusting one-hand ')
    .replace(/(^\S+-hand |^Thrusting one-hand )(\w)/, (m, a, b) => a + b.toLowerCase());
  const lower = c => nice(c).toLowerCase();
  const listText = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  function data(game) { return GAME[game === 1 ? 1 : 2]; }
  function classOf(game, name) { return data(game).classes.find(c => c[0] === name) || null; }
  function defaults(game, name, asc) {
    const c = classOf(game, name);
    if (!c) return blank();
    return { cls: c[0], asc: asc && c[2].includes(asc) ? asc : '', main: c[3].slice(), off: c[4].slice(), defs: c[5].slice(), hunt: [], uniques: [] };
  }
  function blank() { return { cls: '', asc: '', main: [], off: [], defs: [], hunt: [], uniques: [] }; }
  function clean(game, p) {
    const d = data(game), out = Object.assign(blank(), p || {});
    out.main = d.main.filter(x => (out.main || []).includes(x));
    out.off = d.off.filter(x => (out.off || []).includes(x));
    out.defs = DEFS.map(x => x.id).filter(x => (out.defs || []).includes(x));
    // Older versions kept hunted bases as one text with a base per line: split it.
    out.hunt = [...new Set([].concat(out.hunt || []).flatMap(x => String(x).split(/\r?\n|,/)).map(s => s.trim()).filter(Boolean))].sort();
    out.uniques = [...new Set((out.uniques || []).map(String).filter(Boolean))].sort();
    if (!classOf(game, out.cls)) { out.cls = ''; out.asc = ''; }
    return out;
  }
  function isSet(p) { return !!(p && (p.cls || p.main.length || p.off.length || p.defs.length)); }
  // The groups still empty that tips need. Off hand is left out: none is right for two-hand weapons and dual wielding.
  function missing(game, p) {
    const c = classOf(game, p.cls), out = [];
    if (!p.cls) out.push({ id: 'cls', name: 'Class' });
    if (c && c[2].length && !p.asc) out.push({ id: 'asc', name: 'Ascendancy' });
    if (!p.main.length) out.push({ id: 'main', name: 'Main hand' });
    if (!p.defs.length) out.push({ id: 'defs', name: 'Armour you wear' });
    return out;
  }
  // Every weapon and armour base the game has, A to Z, for the "bases you're hunting" picker.
  function baseNames(game) {
    const d = PobData && PobData[game];
    return d ? [...new Set(Object.keys(d.weapons).concat(Object.keys(d.armour)))].sort() : [];
  }
  function who(p) { return p && p.cls ? p.cls + (p.asc ? ' · ' + p.asc : '') : 'your build'; }
  function short(p) { return p && (p.asc || p.cls) || 'build'; }

  // ---------- where a rule goes ----------
  const TAG = /!personal:([a-z-]+):([a-z]+)/;
  function tagOf(b) { const m = (b.header || '').match(TAG); return m ? { tip: m[1], action: m[2] } : null; }
  function probe(o) {
    return Object.assign({ baseType: 'Personal Probe', itemLevel: 75, areaLevel: 75, quality: 0, sockets: 0, corrupted: false, mirrored: false, identified: false,
      baseArmour: 0, baseEvasion: 0, baseEnergyShield: 0 }, o);
  }
  // The block that decides a plain item like this one, ignoring our own rules.
  function decider1(model, item, game, K) {
    const view = { blocks: model.blocks.filter(b => !tagOf(b)), lines: model.lines };
    const r = FilterLib.match(view, item, game, K);
    if (r.fallthrough) return { index: model.blocks.length, style: null };
    return { index: r.trail[r.trail.length - 1].block, style: r.style };
  }
  // PoE 2 sorts gear by unidentified tier, so try every tier the guard allows and take the earliest.
  function decider(model, item, game, K) {
    const tries = game === 2 && item.rarity !== 'Unique' ? [1, 2, 3, 4].map(t => Object.assign({}, item, { unidentifiedItemTier: t })).concat([item]) : [item];
    return tries.map(it => decider1(model, it, game, K)).reduce((a, b) => (b.index < a.index ? b : a));
  }

  // ---------- the tips ----------
  // Each tip: { id, title, why, actions: [{id, label, done}], probes: [items], rules(action, ctx) -> [{kind, conds, style}] }
  function build(profile, game) {
    const d = data(game), p = profile, tips = [];
    if (!isSet(p)) return tips;
    const mine = p.main.concat(p.off), other = d.main.concat(d.off).filter(c => !mine.includes(c));
    const notDefs = DEFS.filter(x => !p.defs.includes(x.id)), myDefs = DEFS.filter(x => p.defs.includes(x.id));
    const guard = game === 2 ? [['Quality', '0'], ['Sockets', '0'], ['UnidentifiedItemTier', '<=', '4']] : [['Quality', '0'], ['Sockets', '0']];
    const zero = myDefs.map(x => [x.kw, '0']);
    const armourProbe = r => probe({ class: d.armour[0], rarity: r, [(notDefs[0] || DEFS[0]).prop]: 100 });
    const otherProbe = r => probe({ class: other[0], rarity: r });
    const myName = short(p);

    if (myDefs.length && notDefs.length) {
      const mineTxt = listText(myDefs.map(x => x.name.toLowerCase()));
      tips.push({ id: 'armour-plain', title: 'Plain armour that isn\'t ' + mineTxt,
        why: `You wear ${mineTxt}, so white and blue ${listText(notDefs.map(x => x.name.toLowerCase()))} bases are just noise. Bases at item level 82+ stay, for crafting.`,
        actions: [{ id: 'hide', label: 'Hide them', done: 'hidden' }, { id: 'small', label: 'Make them small', done: 'small and silent' }],
        probes: [armourProbe('Normal'), armourProbe('Magic')],
        conds: [['Rarity', 'Normal', 'Magic'], ['Class', '==', ...d.armour], ...zero, ['ItemLevel', '<', '82'], ...guard] });
      tips.push({ id: 'armour-rare', title: 'Rare armour that isn\'t ' + mineTxt,
        why: 'You won\'t wear it. Small keeps it there in case you sell it.',
        actions: [{ id: 'small', label: 'Make it small', done: 'small and silent' }, { id: 'hide', label: 'Hide it', done: 'hidden' }],
        probes: [armourProbe('Rare')],
        conds: [['Rarity', 'Rare'], ['Class', '==', ...d.armour], ...zero, ...guard] });
    }
    if (mine.length && other.length) {
      const n = other.length;
      tips.push({ id: 'weapons-plain', title: 'Plain weapons you don\'t use',
        why: `You use ${listText(mine.map(lower))}. ${n} other weapon and off-hand kinds drop too. Bases at item level 82+ stay, for crafting.`,
        actions: [{ id: 'hide', label: `Hide the other ${n}`, done: 'hidden' }, { id: 'small', label: 'Make them small', done: 'small and silent' }],
        probes: [otherProbe('Normal'), otherProbe('Magic')],
        conds: [['Rarity', 'Normal', 'Magic'], ['Class', '==', ...other], ['ItemLevel', '<', '82'], ...guard] });
      tips.push({ id: 'weapons-rare', title: 'Rare weapons you don\'t use',
        why: `The same ${n} kinds, rare. Small keeps them there in case you sell them.`,
        actions: [{ id: 'small', label: 'Make them small', done: 'small and silent' }, { id: 'hide', label: 'Hide them', done: 'hidden' }],
        probes: [otherProbe('Rare')],
        conds: [['Rarity', 'Rare'], ['Class', '==', ...other], ...guard] });
    }
    if (mine.length || myDefs.length) {
      const parts = [];
      if (mine.length) parts.push(listText(mine.map(lower)));
      if (myDefs.length) parts.push(listText(myDefs.map(x => x.name.toLowerCase())) + ' armour');
      const sets = [];
      if (mine.length) sets.push({ probe: probe({ class: mine[0], rarity: 'Rare' }), conds: [['Rarity', 'Rare'], ['Class', '==', ...mine]] });
      for (const x of myDefs) sets.push({ probe: probe({ class: d.armour[0], rarity: 'Rare', [x.prop]: 100 }), conds: [['Rarity', 'Rare'], ['Class', '==', ...d.armour], [x.kw, '>', '0']] });
      tips.push({ id: 'yours-rare', title: 'Rares you can use',
        why: `Rare ${listText(parts)} get a teal border and bigger text, so they catch your eye.`,
        actions: [{ id: 'highlight', label: 'Make them stand out', done: 'marked with a teal border' }],
        sets });
    }
    if (p.hunt.length) {
      tips.push({ id: 'hunt', title: 'Bases you\'re hunting',
        why: `${listText(p.hunt)}: always shown big, with a teal border and a minimap icon.`,
        actions: [{ id: 'big', label: 'Show them big', done: 'shown big' }],
        probes: [probe({ class: d.armour[0], rarity: 'Normal' }), probe({ class: d.main[0], rarity: 'Normal' })],
        conds: [['Rarity', 'Normal', 'Magic', 'Rare'], ['BaseType', '==', ...p.hunt]],
        fixed: { kind: 'Show', style: { font: 42, text: [255, 255, 255, 255], border: [124, 199, 201, 255], bg: [10, 26, 28, 240], icon: { size: 2, color: 'Cyan', shape: 'Diamond' }, effect: { color: 'Cyan', temp: true } } } });
    }
    if (p.uniques.length) {
      tips.push({ id: 'uniques', title: 'Uniques in your build',
        why: `A louder sound when a unique on ${listText(p.uniques)} drops. A filter only sees the base, so other uniques on it sound too.`,
        actions: [{ id: 'loud', label: 'Make them louder', done: 'louder' }],
        sets: p.uniques.map(b => ({ probe: probe({ class: '', baseType: b, rarity: 'Unique' }), conds: [['Rarity', 'Unique'], ['BaseType', '==', b]], loud: true })) });
    }
    tips.forEach(t => { t.who = myName; });
    return tips;
  }

  function condText(c) {
    const [kw, ...rest] = c;
    const OPS = ['==', '!=', '<=', '>=', '<', '>', '=', '!'];
    let op = '', args = rest;
    if (OPS.includes(rest[0])) { op = rest[0]; args = rest.slice(1); }
    const quote = kw === 'Class' || kw === 'BaseType';
    return '\t' + kw + (op ? ' ' + op : '') + ' ' + args.map(a => quote ? '"' + String(a).replace(/"/g, '') + '"' : a).join(' ');
  }
  const ORDER = ['SetFontSize', 'SetTextColor', 'SetBorderColor', 'SetBackgroundColor', 'PlayAlertSound', 'PlayAlertSoundPositional', 'CustomAlertSound', 'CustomAlertSoundOptional',
    'DisableDropSound', 'EnableDropSound', 'PlayEffect', 'MinimapIcon'];
  function styleText(style) {
    const s = Object.assign({}, style); delete s.visibility; delete s.continue;
    const l = FilterLib.styleLines(s);
    return ORDER.filter(k => l[k]).map(k => '\t' + l[k]);
  }
  function blockText(kind, title, tip, action, conds, style) {
    return [`${kind} # Personal: ${title} !personal:${tip}:${action}`, ...conds.map(condText), ...styleText(style)].join('\n');
  }

  // The rules one action of one tip writes, each with where it goes.
  function rulesFor(model, tip, action, game, K) {
    const out = [];
    if (tip.sets) {
      for (const s of tip.sets) {
        const dc = decider(model, s.probe, game, K);
        const base = Object.assign({}, dc.style || {});
        let style;
        if (s.loud) style = Object.assign(base, { sound: { id: 6, volume: 300, positional: false }, custom: null });
        else style = Object.assign(base, { border: [124, 199, 201, 255], font: Math.max(40, base.font || 32) });
        if (!style.text) style.text = [255, 255, 119, 255];
        out.push({ at: dc.index, text: blockText('Show', tip.title, tip.id, action, s.conds, style) });
      }
      return out;
    }
    const dcs = tip.probes.map(pr => decider(model, pr, game, K));
    const at = Math.min(...dcs.map(x => x.index));
    const first = dcs.find(x => x.style) || {};
    let rule;
    if (tip.fixed) rule = tip.fixed;
    else if (action === 'hide') rule = { kind: 'Hide', style: { font: 18, sound: 'None', dropSound: 'disable', icon: 'off', effect: 'off' } };
    else rule = { kind: 'Show', style: Object.assign({}, first.style || {}, { font: 18, sound: 'None', custom: null, dropSound: 'disable', icon: 'off', effect: 'off' }) };
    out.push({ at, text: blockText(rule.kind, tip.title, tip.id, action, tip.conds, rule.style) });
    return out;
  }

  // Current state of every tip in this filter.
  function tips(model, profile, game, K) {
    const list = build(profile, game);
    const applied = {};
    for (const b of model.blocks) { const t = tagOf(b); if (t) applied[t.tip] = t.action; }
    for (const t of list) {
      t.applied = applied[t.id] || null;
      // Which block it would sit in front of, so screens can show it next to the right tier.
      try {
        const pr = t.probes ? t.probes[0] : t.sets[0].probe;
        t.near = decider(model, pr, game, K).index;
      } catch { t.near = null; }
    }
    return list;
  }
  // Removes every rule a tip wrote. Returns the new text.
  function remove(model, tipId) {
    const drop = new Set();
    for (const b of model.blocks) {
      const t = tagOf(b);
      if (!t || t.tip !== tipId) continue;
      for (let i = b.start; i < b.end; i++) drop.add(i);
      if (b.end < model.lines.length && model.lines[b.end].trim() === '') drop.add(b.end);
    }
    return model.lines.filter((_, i) => !drop.has(i)).join(model.eol);
  }
  // Applies one action of one tip (replacing any earlier action of it). Returns the new text.
  function apply(text, profile, game, K, tipId, action) {
    const F = FilterLib;
    let model = F.parse(text);
    model = F.parse(remove(model, tipId));
    const tip = build(profile, game).find(t => t.id === tipId);
    if (!tip) throw new Error('That tip no longer fits your profile.');
    if (!tip.actions.some(a => a.id === action)) throw new Error('Unknown action.');
    const rules = rulesFor(model, tip, action, game, K);
    // insert from the bottom up so line numbers stay right
    const lines = model.lines.slice();
    const byAt = rules.slice().sort((a, b) => b.at - a.at);
    for (const r of byAt) {
      const line = r.at >= model.blocks.length ? lines.length : model.blocks[r.at].start;
      lines.splice(line, 0, ...r.text.split('\n'), '');
    }
    return lines.join(model.eol);
  }
  // Which tip speaks about this item, if any (for Item check).
  function tipForItem(list, item, game) {
    if (!item || !item.class) return null;
    const d = data(game), r = item.rarity, plain = r === 'Normal' || r === 'Magic';
    const isArmour = d.armour.includes(item.class);
    const isWeapon = d.main.concat(d.off).includes(item.class);
    const pick = id => list.find(t => t.id === id) || null;
    if (r === 'Unique') return null;
    if (isArmour) {
      const t = pick(plain ? 'armour-plain' : r === 'Rare' ? 'armour-rare' : '');
      if (!t) return null;
      const has = DEFS.filter(x => Number(item[x.prop]) > 0).map(x => x.id);
      if (!has.length) return null;                       // can't tell what it is
      const mineDefs = DEFS.filter(x => t.conds.some(c => c[0] === x.kw && c[1] === '0')).map(x => x.id);
      return has.some(x => mineDefs.includes(x)) ? null : t;
    }
    if (isWeapon) {
      const t = pick(plain ? 'weapons-plain' : r === 'Rare' ? 'weapons-rare' : '');
      if (t && t.conds.find(c => c[0] === 'Class').includes(item.class)) return t;
    }
    return null;
  }

  // ---------- Path of Building ----------
  // Bases and skills come from Path of Building's own data (pob-data.js, made by
  // scripts/gen-pob-data.js). Nothing is filled in from the class: only from what the build shows.
  const ARMOUR_SLOTS = ['Helmet', 'Body Armour', 'Gloves', 'Boots'];
  const WEAPON_SLOTS = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap'];
  const baseKeys = {};
  function pob(game) {
    const g = game === 1 ? 1 : 2, t = (PobData && PobData[g]) || { weapons: {}, armour: {}, skills: {} };
    if (!baseKeys[g]) baseKeys[g] = Object.keys(t.weapons).concat(Object.keys(t.armour)).sort((a, b) => b.length - a.length);
    return { t, keys: baseKeys[g] };
  }
  // For new bases Path of Building's data doesn't have yet.
  function guessClass(base, list) {
    const b = base.toLowerCase();
    const map = [['quarterstaff', 'Quarterstaves'], ['warstaff', 'Warstaves'], ['crossbow', 'Crossbows'], ['bow', 'Bows'], ['wand', 'Wands'], ['sceptre', 'Sceptres'], ['staff', 'Staves'],
      ['focus', 'Foci'], ['quiver', 'Quivers'], ['buckler', 'Bucklers'], ['targe', 'Targes'], ['tower shield', 'Tower Shields'], ['crest shield', 'Crest Shields'], ['shield', 'Shields'],
      ['spear', 'Spears'], ['talisman', 'Talismans'], ['trap', 'Traps'], ['claw', 'Claws'], ['rune dagger', 'Rune Daggers'], ['dagger', 'Daggers'], ['kris', 'Daggers'],
      ['rapier', 'Thrusting One Hand Swords'], ['foil', 'Thrusting One Hand Swords'], ['greatsword', 'Two Hand Swords'], ['sword', 'One Hand Swords'], ['blade', 'One Hand Swords'],
      ['greathammer', 'Two Hand Maces'], ['maul', 'Two Hand Maces'], ['greatclub', 'Two Hand Maces'], ['mace', 'One Hand Maces'], ['club', 'One Hand Maces'], ['hammer', 'One Hand Maces']];
    const hit = map.find(([k]) => b.includes(k));
    return hit && list.includes(hit[1]) ? hit[1] : null;
  }
  // One <Item>: its rarity, base, item class (weapons and off hands) and defences (armour).
  function readItem(text, game) {
    const { t, keys } = pob(game), d = data(game);
    const lines = (text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const rl = lines.findIndex(l => /^Rarity:/i.test(l));
    const rarity = rl >= 0 ? lines[rl].replace(/^Rarity:\s*/i, '').toLowerCase() : '';
    const names = lines.slice(rl + 1).filter(l => !/:/.test(l) && !/^\{/.test(l)).slice(0, 3);
    let base = names.find(n => t.weapons[n] || t.armour[n]) || '';
    if (!base) { // a magic name: "Vicious Recurve Bow of Skill"
      for (const n of names) { const k = keys.find(k => (' ' + n + ' ').includes(' ' + k + ' ')); if (k) { base = k; break; } }
    }
    if (!base) base = (rarity === 'rare' || rarity === 'unique' ? names[1] || names[0] : names[0]) || '';
    const classLine = lines.find(l => /^Item Class:/i.test(l));
    const all = d.main.concat(d.off);
    let cls = classLine ? classLine.replace(/^Item Class:\s*/i, '') : t.weapons[base] || null;
    if (!cls && !t.armour[base]) cls = guessClass(base, all);
    if (cls && !all.includes(cls)) cls = null;
    const defs = new Set((t.armour[base] || '').split(',').filter(Boolean));
    if (lines.some(l => /^Armour:\s*[1-9]/i.test(l))) defs.add('ar');
    if (lines.some(l => /^Evasion( Rating)?:\s*[1-9]/i.test(l))) defs.add('ev');
    if (lines.some(l => /^Energy Shield:\s*[1-9]/i.test(l))) defs.add('es');
    return { rarity, base, name: names[0] || '', cls, defs: [...defs] };
  }
  // Active skills and the weapons they need. The main skill counts most.
  function readSkills(doc, game, mainGroup) {
    const { t } = pob(game);
    const look = (id, name) => t.skills[id] || t.skills[name.toLowerCase()] || null;
    const isSupport = (id, name) => /^Support/i.test(id) || / Support$/i.test(name);
    const skillsEl = doc.getElementsByTagName('Skills')[0];
    const setsEl = skillsEl ? Array.from(skillsEl.getElementsByTagName('SkillSet')) : [];
    const activeSet = skillsEl && skillsEl.getAttribute('activeSkillSet');
    const set = setsEl.find(s => s.getAttribute('id') === activeSet) || setsEl[0] || skillsEl || doc;
    const groups = Array.from(set.getElementsByTagName('Skill'));
    const out = [];
    groups.forEach((grp, i) => {
      if (grp.getAttribute('removed') === 'true' || grp.getAttribute('enabled') === 'false') return;
      const isMain = i + 1 === mainGroup;
      const mainGem = Number(grp.getAttribute('mainActiveSkill')) || 1;
      let active = 0;
      for (const g of Array.from(grp.getElementsByTagName('Gem'))) {
        const id = g.getAttribute('skillId') || '', name = g.getAttribute('nameSpec') || '';
        if (g.getAttribute('enabled') === 'false' || isSupport(id, name)) continue;
        active++;
        const main = isMain && active === mainGem;
        out.push({ name: name || id, classes: look(id, name), main, weight: main ? 3 : isMain ? 2 : 1 });
      }
    });
    // Older exports and simple tests put <Gem> straight under <Skills>.
    if (!groups.length && skillsEl) {
      for (const g of Array.from(skillsEl.getElementsByTagName('Gem'))) {
        const id = g.getAttribute('skillId') || '', name = g.getAttribute('nameSpec') || '';
        if (isSupport(id, name)) continue;
        out.push({ name: name || id, classes: look(id, name), main: !out.length, weight: out.length ? 1 : 3 });
      }
    }
    return out;
  }

  // xml: the decoded build. Returns a profile, what was read, and why each choice was made.
  function fromPoB(xml, game, parseXml) {
    const doc = parseXml(xml);
    const build = doc.getElementsByTagName('Build')[0];
    if (!build) throw new Error('That isn\'t a Path of Building export.');
    const d = data(game);
    const cls = build.getAttribute('className') || '', asc = build.getAttribute('ascendClassName') || '';
    const level = Number(build.getAttribute('level')) || null;
    const mainGroup = Number(build.getAttribute('mainSocketGroup') || build.getAttribute('mainSkillIndex')) || 1;

    // items, and the item set in use first (the other sets count for weapons only)
    const items = {};
    for (const it of Array.from(doc.getElementsByTagName('Item'))) items[it.getAttribute('id')] = readItem(it.textContent, game);
    const itemsEl = doc.getElementsByTagName('Items')[0];
    const activeId = (itemsEl && itemsEl.getAttribute('activeItemSet')) || null;
    let sets = Array.from(doc.getElementsByTagName('ItemSet'));
    const active = sets.find(s => s.getAttribute('id') === activeId) || sets[0];
    if (active) sets = [active].concat(sets.filter(s => s !== active));
    const slotsOf = el => {
      const out = {};
      for (const s of Array.from(el.getElementsByTagName('Slot'))) { const id = s.getAttribute('itemId'); if (id && id !== '0' && items[id]) out[s.getAttribute('name')] = items[id]; }
      return out;
    };
    const slotSets = sets.length ? sets.map(slotsOf) : [slotsOf(doc)];
    const slots = slotSets[0];
    // the weapons in hand; the swap set only when nothing is in hand
    const weaponsIn = s => { const w = n => n.map(k => s[k]).filter(x => x && x.cls); return w(WEAPON_SLOTS.slice(0, 2)).length ? w(WEAPON_SLOTS.slice(0, 2)) : w(WEAPON_SLOTS.slice(2)); };
    const weapons = weaponsIn(slots).length ? weaponsIn(slots) : slotSets.slice(1).map(weaponsIn).find(w => w.length) || [];

    // skills, scored: a skill that works with fewer kinds of weapon says more
    const skills = readSkills(doc, game, mainGroup);
    const bound = skills.map(s => Object.assign({}, s, { classes: (s.classes || []).filter(c => d.main.includes(c)) })).filter(s => s.classes.length);
    const score = {};
    for (const s of bound) for (const c of s.classes) score[c] = (score[c] || 0) + s.weight / s.classes.length;
    const top = Math.max(0, ...Object.values(score));
    const fromSkills = d.main.filter(c => score[c] && score[c] >= top * 0.5);
    const skillsFor = c => {
      const seenName = new Set();
      return bound.filter(s => s.classes.includes(c)).sort((a, b) => b.weight - a.weight)
        .filter(s => !seenName.has(s.name) && seenName.add(s.name)).map(s => s.name + (s.main ? ' (main skill)' : ''));
    };

    const prof = blank(), why = {}, notes = [];
    if (classOf(game, cls)) { prof.cls = cls; prof.asc = classOf(game, cls)[2].includes(asc) ? asc : ''; }

    // main hand: equipped weapons the skills agree with, else the skills, else the weapons
    const held = [...new Set(weapons.map(w => w.cls).filter(c => d.main.includes(c)))];
    // a weapon counts as agreeing when the skills back it at least a quarter as much as their favourite
    const agree = held.filter(c => !bound.length || (score[c] || 0) >= top * 0.25);
    const heldTxt = c => weapons.filter(w => w.cls === c).map(w => 'equipped ' + w.base);
    const reason = c => nice(c) + ': ' + [...new Set(skillsFor(c).slice(0, 3).concat(heldTxt(c).slice(0, 1)))].join(', ');
    if (agree.length) {
      prof.main = agree;
    } else if (fromSkills.length && fromSkills.length <= 3) {
      prof.main = fromSkills;
      if (held.length) notes.push(`Your skills want ${listText(fromSkills.map(lower))}, but you have ${listText(held.map(lower))} equipped. I went with the skills.`);
    } else if (held.length) {
      prof.main = held;
    } else if (fromSkills.length) {
      notes.push(`Your skills work with ${fromSkills.length} kinds of weapon and none is equipped, so pick yours below.`);
    }
    if (prof.main.length) why.main = prof.main.map(reason).join('. ');
    else if (!notes.length) notes.push('Couldn\'t tell your weapon from this build. Pick it below.');

    // off hand: what is equipped; a quiver for a bow
    const offHeld = [...new Set(weapons.map(w => w.cls).filter(c => d.off.includes(c)))];
    if (offHeld.length) { prof.off = offHeld; why.off = offHeld.map(c => nice(c) + ': equipped ' + weapons.find(w => w.cls === c).base).join('. '); }
    else if (prof.main.includes('Bows') && d.off.includes('Quivers')) { prof.off = ['Quivers']; why.off = 'Quivers: bows use them'; }

    // armour: what most of your armour is, the body armour counting double. One odd piece
    // (Hydrascale Boots on an energy shield build) doesn't make its defence yours.
    const gearSlots = ARMOUR_SLOTS.filter(n => slots[n]), gear = gearSlots.map(n => slots[n]);
    const weightOf = n => (n === 'Body Armour' ? 2 : 1);
    const total = gearSlots.reduce((s, n) => s + (slots[n].defs.length ? weightOf(n) : 0), 0);
    const tally = {};
    for (const n of gearSlots) for (const x of slots[n].defs) tally[x] = (tally[x] || 0) + weightOf(n);
    const seen = new Set(Object.keys(tally).filter(x => tally[x] * 2 >= total));
    prof.defs = DEFS.map(x => x.id).filter(x => seen.has(x));
    if (prof.defs.length) why.defs = DEFS.filter(x => seen.has(x.id)).map(x => x.name + ': ' + gear.filter(g => g.defs.includes(x.id)).map(g => g.base).slice(0, 3).join(', ')).join('. ');
    else notes.push(gear.length ? 'Couldn\'t tell what armour your gear is. Pick it below.' : 'No armour in this build yet. Pick what you wear below.');

    // uniques you wear or wield (not flasks or jewels)
    prof.uniques = [...new Set(Object.entries(slots).filter(([n, x]) => !/Flask|Jewel|Socket/i.test(n) && x.rarity === 'unique' && x.base).map(([, x]) => x.base))];
    const skillNames = [...new Set(skills.map(s => s.name))].slice(0, 6);
    return { profile: clean(game, prof), read: { cls, asc, level, skills: skillNames, why, notes, slots: Object.entries(slots).map(([slot, x]) => ({ slot, base: x.base, rarity: x.rarity, name: x.name })) } };
  }
  // Decides what kind of PoB input this is. Returns { url } or { code }.
  function pobInput(s) {
    s = String(s || '').trim();
    let m;
    if ((m = s.match(/^https?:\/\/(?:www\.)?pobb\.in\/(?:u\/[^/]+\/)?([A-Za-z0-9_-]+)/))) return { url: `https://pobb.in/${m[1]}/raw` };
    if ((m = s.match(/^https?:\/\/(?:www\.)?pastebin\.com\/(?:raw\/)?([A-Za-z0-9]+)/))) return { url: `https://pastebin.com/raw/${m[1]}` };
    if ((m = s.match(/^https?:\/\/(?:www\.)?poe\.ninja\/(poe2\/)?pob\/(?:raw\/)?([A-Za-z0-9_-]+)/))) return { url: `https://poe.ninja/${m[1] || ''}pob/raw/${m[2]}` };
    if (/^https?:\/\//.test(s)) throw new Error('Only pobb.in, poe.ninja and pastebin links can be read. Or paste the code itself.');
    if (!/^[A-Za-z0-9_\-+/=\s]{20,}$/.test(s)) throw new Error('That doesn\'t look like a Path of Building code.');
    return { code: s.replace(/\s+/g, '') };
  }

  exportTo({ DEFS, GAME, data, classOf, defaults, blank, clean, isSet, missing, baseNames, who, short, nice, tips, apply, remove, tipForItem, fromPoB, pobInput, tagOf, readItem });
})(typeof module !== 'undefined' && module.exports ? (api => { module.exports = api; }) : (api => { window.Advisor = api; }),
  typeof module !== 'undefined' && module.exports ? require('./filter') : window.FilterLib,
  typeof module !== 'undefined' && module.exports ? require('./pob-data') : window.PobData);
