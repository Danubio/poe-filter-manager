// Builds src/lib/pob-data.js from Path of Building's own data files, so the app can read a
// PoB export exactly: which item class every weapon base is, which defences every armour
// base has, and which weapons every active skill needs.
//
//   node scripts/gen-pob-data.js <PathOfBuilding (PoE 1) folder> <PathOfBuilding-PoE2 folder>
//
// Both folders are clones of the PathOfBuildingCommunity repositories. Run it again after
// a league launch to pick up new bases and skills.
const fs = require('fs');
const path = require('path');

const [poe1Dir, poe2Dir] = process.argv.slice(2);
if (!poe1Dir || !poe2Dir) {
  console.error('Usage: node scripts/gen-pob-data.js <PathOfBuilding folder> <PathOfBuilding-PoE2 folder>');
  process.exit(1);
}

// Splits a generated Lua data file into its entries: table["Key"] = { ... }
function entries(file, table) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const re = new RegExp('^' + table + '\\["([^"]+)"\\] = \\{', 'gm');
  const starts = [];
  let m;
  while ((m = re.exec(text))) starts.push({ key: m[1], at: m.index });
  return starts.map((s, i) => ({ key: s.key, body: text.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : text.length) }));
}
const field = (body, name) => { const m = body.match(new RegExp('^\\t' + name + ' = "((?:[^"\\\\]|\\\\.)*)"', 'm')); return m ? m[1].replace(/\\(.)/g, '$1') : null; };
const flag = (body, name) => new RegExp('^\\t' + name + ' = true', 'm').test(body);
const tags = body => { const m = body.match(/^\ttags = \{([^}]*)\}/m); return m ? m[1].match(/[a-z_]+(?= = true)/g) || [] : []; };
const weaponTypes = body => { const m = body.match(/^\tweaponTypes = \{\n([\s\S]*?)\n\t\}/m); return m ? [...m[1].matchAll(/\["([^"]+)"\] = true/g)].map(x => x[1]) : []; };
const luaFiles = dir => fs.readdirSync(dir).filter(f => f.endsWith('.lua')).map(f => path.join(dir, f));

const DEFS = { Armour: 'ar', Evasion: 'ev', 'Energy Shield': 'es' };
const ARMOUR = ['Body Armour', 'Boots', 'Gloves', 'Helmet'];

// Base type (and subType or tags) -> the item class the game and the filter use.
const BASE = {
  1: (type, sub) => ({
    Bow: 'Bows', Claw: 'Claws', Dagger: sub === 'Rune Dagger' ? 'Rune Daggers' : 'Daggers',
    'One Handed Axe': 'One Hand Axes', 'One Handed Mace': 'One Hand Maces',
    'One Handed Sword': sub === 'Thrusting' ? 'Thrusting One Hand Swords' : 'One Hand Swords',
    Sceptre: 'Sceptres', Staff: sub === 'Warstaff' ? 'Warstaves' : 'Staves',
    'Two Handed Axe': 'Two Hand Axes', 'Two Handed Mace': 'Two Hand Maces', 'Two Handed Sword': 'Two Hand Swords',
    Wand: 'Wands', Quiver: 'Quivers', Shield: 'Shields'
  })[type] || null,
  2: (type, sub, tg) => ({
    Bow: 'Bows', Crossbow: 'Crossbows', Dagger: 'Daggers', Focus: 'Foci',
    'One Hand Mace': 'One Hand Maces', 'One Hand Sword': 'One Hand Swords', Quiver: 'Quivers', Sceptre: 'Sceptres',
    Shield: tg.includes('buckler') ? 'Bucklers' : tg.includes('str_int_shield') ? 'Crest Shields' : tg.includes('str_dex_shield') ? 'Targes' : 'Tower Shields',
    Spear: 'Spears', Staff: sub === 'Warstaff' ? 'Quarterstaves' : 'Staves', Talisman: 'Talismans', TrapTool: 'Traps',
    'Two Hand Mace': 'Two Hand Maces', 'Two Hand Sword': 'Two Hand Swords', Wand: 'Wands'
  })[type] || null
};
// A skill's weapon type -> the item classes it can be used with.
const SKILL = {
  1: {
    Bow: ['Bows'], Claw: ['Claws'], Dagger: ['Daggers', 'Rune Daggers'], 'One Handed Axe': ['One Hand Axes'], 'One Handed Mace': ['One Hand Maces'],
    'One Handed Sword': ['One Hand Swords'], 'Thrusting One Handed Sword': ['Thrusting One Hand Swords'], Sceptre: ['Sceptres'], Staff: ['Staves', 'Warstaves'],
    'Two Handed Axe': ['Two Hand Axes'], 'Two Handed Mace': ['Two Hand Maces'], 'Two Handed Sword': ['Two Hand Swords'], Wand: ['Wands']
  },
  // In PoE 2 only quarterstaff attacks ask for "Staff"; staff spells need no weapon type.
  2: {
    Bow: ['Bows'], Crossbow: ['Crossbows'], Dagger: ['Daggers'], 'One Hand Mace': ['One Hand Maces'], 'One Hand Sword': ['One Hand Swords'],
    Spear: ['Spears'], Staff: ['Quarterstaves'], Talisman: ['Talismans'], 'Two Hand Mace': ['Two Hand Maces'], 'Two Hand Sword': ['Two Hand Swords']
  }
};

function game(g, dir) {
  const data = path.join(dir, 'src', 'Data');
  const weapons = {}, armour = {}, skills = {};
  for (const file of luaFiles(path.join(data, 'Bases'))) {
    for (const e of entries(file, 'itemBases')) {
      // PoE 2 keys bases by metadata path and names them in a field; PoE 1 keys them by name.
      const name = field(e.body, 'name') || (e.key.includes('/') ? null : e.key), type = field(e.body, 'type'), sub = field(e.body, 'subType');
      if (!name || !type) continue;
      if (ARMOUR.includes(type)) {
        const defs = (sub || '').split('/').map(x => DEFS[x]).filter(Boolean);
        if (defs.length) armour[name] = defs.join(',');
        continue;
      }
      const cls = BASE[g](type, sub, tags(e.body));
      if (cls) weapons[name] = cls;
    }
  }
  // Keyed by skill id and by lower-case name. A hidden entry (crossbow ammo, for one) gives its
  // name only when no visible skill has that name.
  const hiddenNames = {};
  for (const file of luaFiles(path.join(data, 'Skills')).filter(f => /[\\/]act_[a-z]+\.lua$/.test(f))) {
    for (const e of entries(file, 'skills')) {
      if (flag(e.body, 'support')) continue;
      const name = field(e.body, 'name');
      const classes = [...new Set(weaponTypes(e.body).flatMap(t => SKILL[g][t] || []))];
      if (!name || !classes.length) continue;
      skills[e.key] = classes;
      if (flag(e.body, 'hidden')) hiddenNames[name.toLowerCase()] = classes;
      else skills[name.toLowerCase()] = classes;
    }
  }
  for (const [n, c] of Object.entries(hiddenNames)) if (!skills[n]) skills[n] = c;
  const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  return { weapons: sorted(weapons), armour: sorted(armour), skills: sorted(skills) };
}

const out = { 1: game(1, poe1Dir), 2: game(2, poe2Dir) };
const rev = d => { try { return require('child_process').execSync('git rev-parse --short HEAD', { cwd: d }).toString().trim(); } catch { return 'unknown'; } };
const header = `// Generated by scripts/gen-pob-data.js from Path of Building's data files. Do not edit by hand.
// PoE 1: PathOfBuilding ${rev(poe1Dir)}. PoE 2: PathOfBuilding-PoE2 ${rev(poe2Dir)}. Item and skill data (c) Grinding Gear Games.
`;
const js = header + `(function (exportTo) {
  exportTo(${JSON.stringify(out)});
})(typeof module !== 'undefined' && module.exports ? (d => { module.exports = d; }) : (d => { window.PobData = d; }));
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'lib', 'pob-data.js'), js);
for (const g of [1, 2]) console.log(`PoE ${g}: ${Object.keys(out[g].weapons).length} weapon bases, ${Object.keys(out[g].armour).length} armour bases, ${Object.keys(out[g].skills).length} skill keys`);
