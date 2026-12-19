const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const F = require('../src/lib/filter');
const K = require('../src/lib/keywords');
const A = require('../src/lib/advisor');

const SMALL = [
  'Show # $type->currency $tier->t1', '\tClass == "Stackable Currency"', '\tSetFontSize 45', '',
  'Show # $type->rare $tier->any', '\tRarity Rare', '\tSetFontSize 38', '\tSetBorderColor 200 200 200 255', '',
  'Show # $type->normalmagic $tier->any', '\tRarity Normal Magic', '\tSetFontSize 32', '',
  'Show', '\tSetFontSize 30', ''
].join('\n');
const witch = g => A.clean(g, A.defaults(g, 'Witch', g === 2 ? 'Infernalist' : 'Necromancer'));
const item = o => Object.assign({ class: 'Body Armours', baseType: 'Conqueror Plate', itemLevel: 75, areaLevel: 75, quality: 0, sockets: 0, unidentifiedItemTier: 1, baseArmour: 300, baseEvasion: 0, baseEnergyShield: 0 }, o);
const decide = (text, it, g) => { const m = F.parse(text); const r = F.match(m, it, g, K); return { kind: r.kind, block: m.blocks[r.trail[r.trail.length - 1].block], style: r.style }; };

test('profile defaults are A to Z and per game', () => {
  const p = witch(2);
  assert.deepStrictEqual(p.main, ['Sceptres', 'Wands']);
  assert.deepStrictEqual(p.defs, ['es']);
  for (const g of [1, 2]) { const d = A.data(g); for (const k of ['main', 'off']) assert.deepStrictEqual(d[k], d[k].slice().sort()); }
  assert.strictEqual(A.isSet(A.blank()), false);
});

test('a profile alone changes nothing; tips list what could be done', () => {
  const m = F.parse(SMALL);
  const tips = A.tips(m, witch(2), 2, K);
  assert.ok(tips.some(t => t.id === 'armour-plain'));
  assert.ok(tips.every(t => !t.applied));
});

test('applying a tip writes tagged rules before the deciding block, and undo restores the text', () => {
  for (const g of [1, 2]) {
    const p = witch(g);
    let text = A.apply(SMALL, p, g, K, 'armour-plain', 'hide');
    assert.notStrictEqual(text, SMALL);
    assert.strictEqual(F.validate(F.parse(text), g, K).length, 0);
    assert.strictEqual(decide(text, item({ rarity: 'Normal' }), g).kind, 'Hide');
    assert.strictEqual(decide(text, item({ rarity: 'Normal', itemLevel: 84 }), g).kind, 'Show', 'crafting bases stay');
    assert.strictEqual(decide(text, item({ rarity: 'Normal', baseArmour: 0, baseEnergyShield: 90 }), g).kind, 'Show', 'own armour stays');
    assert.ok(A.tips(F.parse(text), p, g, K).find(t => t.id === 'armour-plain').applied === 'hide');
    // switching the action replaces the rules instead of adding more
    text = A.apply(text, p, g, K, 'armour-plain', 'small');
    assert.strictEqual(F.parse(text).blocks.filter(b => (A.tagOf(b) || {}).tip === 'armour-plain').length, 1);
    assert.strictEqual(decide(text, item({ rarity: 'Normal' }), g).style.font, 18);
    assert.strictEqual(A.remove(F.parse(text), 'armour-plain'), SMALL);
  }
});

test('highlight keeps the deciding look and adds a teal border', () => {
  const text = A.apply(SMALL, witch(2), 2, K, 'yours-rare', 'highlight');
  const r = decide(text, item({ class: 'Wands', baseType: 'Siphoning Wand', rarity: 'Rare', baseArmour: 0 }), 2);
  assert.strictEqual(r.kind, 'Show');
  assert.deepStrictEqual(r.style.border.slice(0, 3), [124, 199, 201]);
  assert.ok(r.style.font >= 40);
});

test('Item check picks the tip that speaks about an item', () => {
  const tips = A.tips(F.parse(SMALL), witch(2), 2, K);
  assert.strictEqual(A.tipForItem(tips, item({ rarity: 'Magic' }), 2).id, 'armour-plain');
  assert.strictEqual(A.tipForItem(tips, item({ rarity: 'Magic', baseArmour: 0, baseEnergyShield: 50 }), 2), null);
  assert.strictEqual(A.tipForItem(tips, item({ class: 'Bows', rarity: 'Rare', baseArmour: 0 }), 2).id, 'weapons-rare');
  assert.strictEqual(A.tipForItem(tips, item({ class: 'Wands', rarity: 'Rare', baseArmour: 0 }), 2), null);
});

test('item text reads defences', () => {
  const it = F.parseItemText('Item Class: Body Armours\nRarity: Rare\nDoom Shell\nVile Robe\n--------\nEnergy Shield: 210\n--------\nItem Level: 80');
  assert.strictEqual(it.baseEnergyShield, 210);
  assert.strictEqual(it.baseArmour, 0);
});

test('Path of Building: links and codes are recognised, XML becomes a profile', () => {
  assert.deepStrictEqual(A.pobInput('https://pobb.in/abc_123'), { url: 'https://pobb.in/abc_123/raw' });
  assert.deepStrictEqual(A.pobInput('https://pastebin.com/XyZ12'), { url: 'https://pastebin.com/raw/XyZ12' });
  assert.throws(() => A.pobInput('https://example.com/x'));
  const xml = `<PathOfBuilding><Build className="Witch" ascendClassName="Infernalist" level="90"/><Items>
<Item id="1">Rarity: RARE
Grim Song
Attuned Wand
</Item><Item id="2">Rarity: UNIQUE
Atziri's Disdain
Gold Circlet
Energy Shield: 80
</Item><Item id="3">Rarity: RARE
Rune Shroud
Vile Robe
Energy Shield: 300
</Item></Items><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/><Slot name="Helmet" itemId="2"/><Slot name="Body Armour" itemId="3"/></ItemSet>
<Skills><Gem nameSpec="Fireball" skillId="Fireball"/></Skills></PathOfBuilding>`;
  // round trip as a real PoB code, so main's decoder sees the same shape
  const code = zlib.deflateSync(Buffer.from(xml)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  assert.deepStrictEqual(A.pobInput(code), { code });
  const parseXml = s => require('./tiny-xml')(s);
  const r = A.fromPoB(xml, 2, parseXml);
  assert.strictEqual(r.profile.cls, 'Witch');
  assert.strictEqual(r.profile.asc, 'Infernalist');
  assert.deepStrictEqual(r.profile.main, ['Wands']);
  assert.deepStrictEqual(r.profile.defs, ['es']);
  assert.deepStrictEqual(r.profile.uniques, ['Gold Circlet']);
  assert.deepStrictEqual(r.profile.hunt, [], 'hunting is never filled in from what you wear');
});

// A Path of Building export in the shape PoB writes it: skill sets, socket groups, item sets.
function pobXml({ cls, asc, main = 1, groups, items = [], slots = {} }) {
  const gems = g => g.map(([name, id]) => `<Gem nameSpec="${name}" skillId="${id || ''}" enabled="true" level="20"/>`).join('');
  const skillEls = groups.map(g => `<Skill enabled="true" mainActiveSkill="1" slot="">${gems(g)}</Skill>`).join('');
  const itemEls = items.map((t, i) => `<Item id="${i + 1}">\n${t}\n</Item>`).join('');
  const slotEls = Object.entries(slots).map(([n, id]) => `<Slot name="${n}" itemId="${id}"/>`).join('');
  return `<PathOfBuilding><Build className="${cls}" ascendClassName="${asc}" level="62" mainSocketGroup="${main}"/>
<Skills activeSkillSet="1"><SkillSet id="1">${skillEls}</SkillSet></Skills>
<Items activeItemSet="1">${itemEls}<ItemSet id="1">${slotEls}</ItemSet></Items></PathOfBuilding>`;
}
const readPoB = (xml, g) => A.fromPoB(xml, g, s => require('./tiny-xml')(s));
const gasArrow = [[['Gas Arrow', 'GasArrowPlayer'], ['Fork', 'SupportForkPlayer']], [['Poisonburst Arrow', 'PoisonburstArrowPlayer']], [['Detonate Dead', 'DetonateDeadPlayer']]];

test('Path of Building: a Gas Arrow Shadow with no weapon reads as bows, not the Shadow\'s daggers', () => {
  const r = readPoB(pobXml({ cls: 'Shadow', asc: 'Infiltrator', groups: gasArrow }), 2);
  assert.strictEqual(r.profile.cls, 'Shadow');
  assert.strictEqual(r.profile.asc, 'Infiltrator');
  assert.deepStrictEqual(r.profile.main, ['Bows']);
  assert.deepStrictEqual(r.profile.off, ['Quivers']);
  assert.deepStrictEqual(r.profile.defs, [], 'no armour equipped, so none is assumed');
  assert.match(r.read.why.main, /Gas Arrow \(main skill\)/);
  assert.ok(r.read.notes.some(n => /armour/i.test(n)));
});

test('Path of Building: bow and armour equipped are read from their bases', () => {
  const r = readPoB(pobXml({ cls: 'Shadow', asc: 'Infiltrator', groups: gasArrow,
    items: ['Rarity: RARE\nStorm Song\nRecurve Bow\nItem Level: 60', 'Rarity: MAGIC\nVicious Shortbow of Skill', 'Rarity: RARE\nGale Hide\nQuilted Vest\nItem Level: 55', 'Rarity: NORMAL\nBroadhead Quiver'],
    slots: { 'Weapon 1': 1, 'Weapon 2': 4, 'Weapon 1 Swap': 2, 'Body Armour': 3 } }), 2);
  assert.deepStrictEqual(r.profile.main, ['Bows']);
  assert.deepStrictEqual(r.profile.off, ['Quivers']);
  assert.deepStrictEqual(r.profile.defs, ['ev']);
  assert.match(r.read.why.main, /equipped Recurve Bow/);
});

test('Path of Building: skills win over a weapon they can\'t use', () => {
  const r = readPoB(pobXml({ cls: 'Shadow', asc: 'Infiltrator', groups: gasArrow,
    items: ['Rarity: NORMAL\nGlass Shank'], slots: { 'Weapon 1': 1 } }), 2);
  assert.deepStrictEqual(r.profile.main, ['Bows']);
  assert.ok(r.read.notes.some(n => /went with the skills/.test(n)));
});

test('Path of Building: a grenade Mercenary reads as crossbows', () => {
  const r = readPoB(pobXml({ cls: 'Mercenary', asc: 'Tactician', groups: [[['Explosive Grenade', 'ExplosiveGrenadePlayer']], [['Galvanic Shards', 'GalvanicShardsPlayer']], [['Herald of Ash', 'HeraldOfAshPlayer']]] }), 2);
  assert.deepStrictEqual(r.profile.main, ['Crossbows']);
  assert.deepStrictEqual(r.profile.off, []);
});

test('Path of Building: a PoE 1 two-hand axe build reads as two-hand axes, not one-hand', () => {
  const r = readPoB(pobXml({ cls: 'Marauder', asc: 'Berserker', groups: [[['Cyclone', 'Cyclone']], [['Blood Rage', 'BloodRage']]],
    items: ['Rarity: RARE\nRapture Edge\nDespot Axe', 'Rarity: RARE\nCorpse Shell\nGlorious Plate\nArmour: 900'], slots: { 'Weapon 1': 1, 'Body Armour': 2 } }), 1);
  assert.deepStrictEqual(r.profile.main, ['Two Hand Axes']);
  assert.deepStrictEqual(r.profile.defs, ['ar']);
});

test('Path of Building: a PoE 1 Cyclone build with nothing equipped asks instead of guessing', () => {
  const r = readPoB(pobXml({ cls: 'Duelist', asc: 'Slayer', groups: [[['Cyclone', 'Cyclone']]] }), 1);
  assert.deepStrictEqual(r.profile.main, []);
  assert.ok(r.read.notes.length);
});

test('Path of Building: PoE 1 rapiers and swords and PoE 2 staves come from the base table', () => {
  assert.strictEqual(A.readItem('Rarity: RARE\nHate Spike\nJewelled Foil', 1).cls, 'Thrusting One Hand Swords');
  assert.strictEqual(A.readItem('Rarity: RARE\nDoom Song\nReaver Sword', 1).cls, 'Two Hand Swords');
  assert.strictEqual(A.readItem('Rarity: NORMAL\nAshen Staff', 2).cls, 'Staves');
  assert.strictEqual(A.readItem('Rarity: NORMAL\nWrapped Quarterstaff', 2).cls, 'Quarterstaves');
});

const dir = process.env.NEVERSINK_DIR;
test('NeverSink filters: every tip applies cleanly and undoes byte for byte', { skip: !dir && 'set NEVERSINK_DIR' }, () => {
  for (const g of [1, 2]) {
    const orig = fs.readFileSync(path.join(dir, `p${g}.filter`), 'utf8');
    const p = witch(g); p.hunt = ['Vaal Regalia']; p.uniques = ['Simple Robe'];
    let text = orig;
    const tips = A.tips(F.parse(text), p, g, K);
    assert.ok(tips.length >= 5);
    for (const t of tips) text = A.apply(text, p, g, K, t.id, t.actions[0].id);
    assert.strictEqual(F.validate(F.parse(text), g, K).length, 0);
    assert.strictEqual(decide(text, item({ rarity: 'Rare', baseArmour: 0, baseEnergyShield: 100 }), g).style.border.slice(0, 3).join(), '124,199,201');
    assert.strictEqual(decide(text, { class: 'Stackable Currency', baseType: 'Divine Orb', rarity: 'Normal', stackSize: 1, areaLevel: 75 }, g).kind, 'Show');
    for (const t of tips) text = A.remove(F.parse(text), t.id);
    assert.strictEqual(text, orig);
  }
});

test('missing lists the groups tips need that are still empty', () => {
  const names = p => A.missing(2, A.clean(2, p)).map(x => x.id);
  assert.deepStrictEqual(names({}), ['cls', 'main', 'defs']);
  assert.deepStrictEqual(names({ cls: 'Shadow' }), ['asc', 'main', 'defs']);
  assert.deepStrictEqual(names({ cls: 'Shadow', asc: 'Infiltrator', main: ['Bows'], defs: ['ev'] }), []);
  // Off hand can rightly be empty (two-hand weapons, dual wielding), so it is never flagged.
  assert.ok(!names({ cls: 'Shadow', asc: 'Infiltrator', main: ['Daggers'], defs: ['ev'] }).includes('off'));
});

test('hunted bases: old one-per-line text is split into a list, and the picker knows real bases', () => {
  assert.deepStrictEqual(A.clean(2, { hunt: 'Sacrificial Regalia\r\nRecurve Bow\n\n' }).hunt, ['Recurve Bow', 'Sacrificial Regalia']);
  assert.deepStrictEqual(A.clean(2, { hunt: ['Recurve Bow\nQuilted Vest', 'Recurve Bow'] }).hunt, ['Quilted Vest', 'Recurve Bow']);
  const b2 = A.baseNames(2), b1 = A.baseNames(1);
  assert.ok(b2.includes('Recurve Bow') && b2.includes('Quilted Vest'));
  assert.ok(b1.includes('Despot Axe') && b1.includes('Glorious Plate'));
  assert.deepStrictEqual(b2, b2.slice().sort());
});
