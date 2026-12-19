const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const F = require('../src/lib/filter');
const K = require('../src/lib/keywords');

const SAMPLE = [
  '# My filter',
  '',
  'Show # $type->currency $tier->t1',
  '\tClass == "Stackable Currency"',
  '\tBaseType == "Divine Orb" "Mirror of Kalandra"',
  '\tSetFontSize 45',
  '\tSetTextColor 255 0 0 255',
  '\tPlayEffect Red',
  '\tMinimapIcon 0 Red Star',
  '',
  'Show # $type->currency $tier->t2',
  '\tClass == "Stackable Currency"',
  '\tBaseType "Orb"',
  '\tSetFontSize 40 # keep',
  '',
  'Show',
  '\tRarity <= Magic',
  '\tItemLevel >= 80',
  '\tContinue',
  '\tMinimapIcon 2 White Circle',
  '',
  'Hide',
  '\tRarity Normal Magic',
  '\tAreaLevel >= 65',
  '',
  'Show',
  '\tHasExplicitMod >=2 "of Haast" "of Ephij"',
  '\tSetBackgroundColor 0 0 0 255',
  ''
].join('\r\n');

test('round-trips text unchanged', () => {
  const m = F.parse(SAMPLE);
  assert.strictEqual(F.serialize(m), SAMPLE);
  assert.strictEqual(m.blocks.length, 5);
  assert.strictEqual(m.eol, '\r\n');
});

test('reads tags and style', () => {
  const m = F.parse(SAMPLE);
  assert.deepStrictEqual(m.blocks[0].tags, { type: 'currency', tier: 't1' });
  const s = F.getStyle(m.blocks[0]);
  assert.strictEqual(s.font, 45);
  assert.deepStrictEqual(s.text, [255, 0, 0, 255]);
  assert.deepStrictEqual(s.icon, { size: 0, color: 'Red', shape: 'Star' });
  assert.deepStrictEqual(s.effect, { color: 'Red', temp: false });
  assert.ok(m.blocks[2].continues);
  assert.strictEqual(m.blocks[4].items[0].op, '>=');
});

test('applyStyle edits, inserts and removes only what changed', () => {
  const m = F.parse(SAMPLE);
  const out = F.applyStyle(m, [1], { font: 42, bg: [10, 20, 30, 240], effect: { color: 'Blue', temp: true } });
  const lines = out.split('\r\n');
  assert.ok(lines.includes('\tSetFontSize 42 # keep'), 'keeps trailing comment');
  assert.ok(lines.includes('\tSetBackgroundColor 10 20 30 240'));
  assert.ok(lines.includes('\tPlayEffect Blue Temp'));
  const m2 = F.parse(out);
  assert.strictEqual(m2.blocks.length, 5);
  assert.strictEqual(F.getStyle(m2.blocks[1]).font, 42);
  // untouched block identical
  assert.strictEqual(F.blockText(m2, m2.blocks[0]), F.blockText(m, m.blocks[0]));
  const out2 = F.applyStyle(m2, [1], { effect: null, visibility: 'Hide' });
  const m3 = F.parse(out2);
  assert.strictEqual(m3.blocks[1].kind, 'Hide');
  assert.strictEqual(F.getStyle(m3.blocks[1]).effect, null);
});

test('clamps values to legal ranges', () => {
  const l = F.styleLines({ font: 99, text: [300, -5, 10, 400], sound: { id: 20, volume: 500 }, icon: { size: 5, color: 'Red', shape: 'Star' } });
  assert.strictEqual(l.SetFontSize, 'SetFontSize 45');
  assert.strictEqual(l.SetTextColor, 'SetTextColor 255 0 10 255');
  assert.strictEqual(l.PlayAlertSound, 'PlayAlertSound 16 300');
  assert.strictEqual(l.MinimapIcon, 'MinimapIcon 2 Red Star');
});

test('groups by tier tags, then by look', () => {
  const g = F.groups(F.parse(SAMPLE), 'tier');
  const t1 = g.find(x => x.tier === 't1');
  assert.strictEqual(t1.section, 'Currency');
  assert.ok(g.some(x => !x.tagged));
});

test('matches items with first-match and Continue', () => {
  const m = F.parse(SAMPLE);
  const div = F.match(m, { class: 'Stackable Currency', baseType: 'Divine Orb' }, 1, K);
  assert.strictEqual(div.trail[0].block, 0);
  assert.strictEqual(div.style.font, 45);
  const chaos = F.match(m, { class: 'Stackable Currency', baseType: 'Chaos Orb' }, 1, K);
  assert.strictEqual(chaos.trail[0].block, 1);
  const magic = F.match(m, { class: 'Rings', rarity: 'Magic', itemLevel: 84, areaLevel: 70 }, 1, K);
  assert.deepStrictEqual(magic.trail.map(t => t.block), [2, 3]);
  assert.strictEqual(magic.visible, false);
  assert.deepStrictEqual(magic.style.icon, { size: 2, color: 'White', shape: 'Circle' });
  const haast = F.match(m, { class: 'Rings', rarity: 'Rare', mods: ['of Haast', 'of Ephij'] }, 1, K);
  assert.strictEqual(haast.trail[0].block, 4);
  const none = F.match(m, { class: 'Rings', rarity: 'Rare' }, 1, K);
  assert.ok(none.fallthrough);
});

test('validate flags keywords from the other game', () => {
  const m = F.parse('Show\n\tWaystoneTier >= 5\n\tMapTier >= 5\n\tBogus 1\n');
  const p1 = F.validate(m, 1, K).map(p => p.keyword);
  const p2 = F.validate(m, 2, K).map(p => p.keyword);
  assert.deepStrictEqual(p1, ['WaystoneTier', 'Bogus']);
  assert.deepStrictEqual(p2, ['MapTier', 'Bogus']);
});

// Real-world check against NeverSink's filters when a copy is available:
// NEVERSINK_DIR=/path/with/p1.filter,p2.filter npm test
const dir = process.env.NEVERSINK_DIR;
for (const [file, game] of [['p1.filter', 1], ['p2.filter', 2]]) {
  test(`NeverSink ${file}`, { skip: !dir || !fs.existsSync(path.join(dir || '', file)) }, () => {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const m = F.parse(text);
    assert.strictEqual(F.serialize(m), text);
    assert.ok(m.blocks.length > 400);
    const g = F.groups(m, 'tier');
    assert.ok(g.filter(x => x.tagged).length > 100);
    const looks = F.groups(m, 'look');
    assert.ok(looks.length < g.length / 2, 'looks collapse tiers');
    assert.ok(looks.filter(l => l.mixed).length <= 3, 'a look is one style');
    const problems = F.validate(m, game, K);
    assert.deepStrictEqual(problems.map(p => p.keyword), []);
    // restyle a whole tier and confirm only those blocks changed
    const tier = g.find(x => x.tagged && x.blocks.length > 1) || g.find(x => x.tagged);
    const out = F.applyStyle(m, tier.blocks, { font: 33 });
    const m2 = F.parse(out);
    assert.strictEqual(m2.blocks.length, m.blocks.length);
    for (const b of m2.blocks) {
      if (tier.blocks.includes(b.index)) assert.strictEqual(F.getStyle(b).font, 33);
      else assert.strictEqual(F.blockText(m2, b), F.blockText(m, m.blocks[b.index]));
    }
    const div = F.match(m, { class: 'Stackable Currency', baseType: game === 1 ? 'Mirror of Kalandra' : 'Mirror of Kalandra', rarity: 'Normal', areaLevel: 70, stackSize: 1 }, game, K);
    assert.ok(div.style && div.style.font >= 40, 'mirror is shown big');
  });
}
