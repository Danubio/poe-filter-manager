const test = require('node:test');
const assert = require('node:assert');
const F = require('../src/lib/filter');
const K = require('../src/lib/keywords');
const T = require('../src/lib/themes');

const TEXT = [
  'Show # $type->currency $tier->t1 !currency_top',
  '\tClass == "Stackable Currency"',
  '\tBaseType == "Divine Orb"',
  '\tSetFontSize 45 # big',
  '\tSetTextColor 255 0 0 255',
  '\tPlayAlertSound 6 300',
  '\tPlayEffect Red',
  '',
  'Hide # $type->gear $tier->low',
  '\tRarity <= Magic',
  '\tAreaLevel >= 65',
  '',
  'Show',
  '\tRarity Rare',
  '\tSetFontSize 35',
  ''
].join('\n');

test('setConditions rewrites only the condition lines', () => {
  const m = F.parse(TEXT);
  const out = F.setConditions(m, 0, [{ keyword: 'Class', op: '==', args: ['Stackable Currency'] }, { keyword: 'StackSize', op: '>=', args: ['3'] }]);
  const m2 = F.parse(out);
  assert.deepStrictEqual(F.conditionsOf(m2.blocks[0]).map(F.condLine), ['Class == "Stackable Currency"', 'StackSize >= 3']);
  assert.ok(out.includes('\tSetFontSize 45 # big'), 'actions and their comments stay');
  assert.strictEqual(F.blockText(m2, m2.blocks[1]), F.blockText(m, m.blocks[1]));
});

test('condLine quotes names, not numbers or rarities', () => {
  assert.strictEqual(F.condLine({ keyword: 'BaseType', op: '==', args: ['Divine Orb', 'Mirror'] }), 'BaseType == "Divine Orb" "Mirror"');
  assert.strictEqual(F.condLine({ keyword: 'Rarity', op: '<=', args: ['Rare'] }), 'Rarity <= Rare');
  assert.strictEqual(F.condLine({ keyword: 'HasExplicitMod', op: '>=', args: ['2', 'of Haast'] }), 'HasExplicitMod >= 2 "of Haast"');
  assert.strictEqual(F.condLine({ keyword: 'Corrupted', op: '', args: ['False'] }), 'Corrupted False');
});

test('move, duplicate and delete whole rules', () => {
  const m = F.parse(TEXT);
  const up = F.parse(F.moveBlock(m, 1, -1));
  assert.deepStrictEqual(up.blocks.map(b => b.kind), ['Hide', 'Show', 'Show']);
  assert.strictEqual(up.blocks.length, 3);
  const dup = F.parse(F.duplicateBlock(m, 0));
  assert.strictEqual(dup.blocks.length, 4);
  assert.strictEqual(F.blockText(dup, dup.blocks[1]), F.blockText(m, m.blocks[0]));
  const del = F.parse(F.deleteBlock(m, 1));
  assert.deepStrictEqual(del.blocks.map(b => b.kind), ['Show', 'Show']);
  assert.strictEqual(F.moveBlock(m, 0, -1), TEXT, 'moving past the top does nothing');
});

test('Continue can be switched on and off', () => {
  const m = F.parse(TEXT);
  const on = F.parse(F.applyStyle(m, [2], { continue: true }));
  assert.ok(on.blocks[2].continues);
  assert.strictEqual(F.getStyle(on.blocks[2]).continue, true);
  const off = F.parse(F.applyStyle(on, [2], { continue: false }));
  assert.ok(!off.blocks[2].continues);
});

test('applyStyles does many groups in one pass', () => {
  const m = F.parse(TEXT);
  const out = F.parse(F.applyStyles(m, [{ blocks: [0], patch: { font: 40 } }, { blocks: [2], patch: { font: 30, dropSound: 'disable' } }]));
  assert.strictEqual(F.getStyle(out.blocks[0]).font, 40);
  assert.strictEqual(F.getStyle(out.blocks[2]).font, 30);
  assert.strictEqual(F.getStyle(out.blocks[2]).dropSound, 'disable');
});

test('lineDiff finds the changed lines', () => {
  const m = F.parse(TEXT);
  const after = F.applyStyle(m, [0], { effect: { color: 'Purple' } });
  const d = F.lineDiff(TEXT, after);
  assert.strictEqual(d.added, 1);
  assert.strictEqual(d.removed, 1);
  assert.deepStrictEqual(d.rows.filter(r => r.t !== ' ').map(r => r.t + r.s.trim()), ['-PlayEffect Red', '+PlayEffect Purple']);
});

test('parseItemText reads Ctrl+C text from the game', () => {
  const it = F.parseItemText([
    'Item Class: Boots', 'Rarity: Rare', 'Dread Track', 'Sandsworn Sandals', '--------', 'Quality: +12% (augmented)', 'Evasion Rating: 120',
    '--------', 'Requires: Level 65', '--------', 'Sockets: S S', '--------', 'Item Level: 82', '--------', '+30% to Fire Resistance', '--------', 'Corrupted'
  ].join('\r\n'));
  assert.strictEqual(it.class, 'Boots');
  assert.strictEqual(it.rarity, 'Rare');
  assert.strictEqual(it.baseType, 'Sandsworn Sandals');
  assert.strictEqual(it.itemLevel, 82);
  assert.strictEqual(it.quality, 12);
  assert.strictEqual(it.sockets, 2);
  assert.strictEqual(it.corrupted, true);
  const cur = F.parseItemText('Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 1,234/20\n');
  assert.strictEqual(cur.rarity, 'Normal');
  assert.strictEqual(cur.stackSize, 1234);
  const m = F.parse(TEXT);
  assert.strictEqual(F.match(m, Object.assign({ areaLevel: 70 }, cur), 2, K).trail[0].block, 0);
  assert.strictEqual(F.parseItemText('hello'), null);
});

test('conditionGroups lists only what the game understands', () => {
  const two = K.conditionGroups(2).flatMap(g => g.keywords), one = K.conditionGroups(1).flatMap(g => g.keywords);
  assert.ok(two.includes('WaystoneTier') && !two.includes('MapTier'));
  assert.ok(one.includes('MapTier') && !one.includes('WaystoneTier'));
  assert.strictEqual(two.length, Object.keys(K.conditions(2)).length);
  assert.strictEqual(K.nameOf('BaseType'), 'Base type');
});

test('themes: built-in plans keep visibility and respect the options', () => {
  const m = F.parse(TEXT);
  const groups = F.groups(m, 'look');
  const plan = T.plan(groups, 'colourblind', { colours: true, sizes: true, sounds: true, icons: true, beams: true });
  assert.ok(plan.length >= 1);
  for (const p of plan) assert.ok(!('visibility' in p.patch));
  const out = F.parse(F.applyStyles(m, plan));
  assert.deepStrictEqual(out.blocks.map(b => b.kind), m.blocks.map(b => b.kind));
  assert.strictEqual(F.getStyle(out.blocks[0]).effect.color, 'Orange');
  const noBeams = T.plan(groups, 'colourblind', { beams: false });
  assert.ok(noBeams.every(p => !('effect' in p.patch)));
  const quiet = F.parse(F.applyStyles(m, T.plan(groups, 'quiet', {})));
  assert.ok(F.getStyle(quiet.blocks[0]).sound, 'the top drop keeps its alert');
});

test('themes: a saved theme puts the same looks back', () => {
  const m = F.parse(TEXT);
  const looks = T.snapshotLooks(F.groups(m, 'look'));
  const changed = F.parse(F.applyStyle(m, [0], { font: 20, text: [1, 2, 3, 255], effect: null }));
  const back = F.parse(F.applyStyles(changed, T.plan(F.groups(changed, 'look'), { looks }, {})));
  assert.deepStrictEqual(F.getStyle(back.blocks[0]).text, [255, 0, 0, 255]);
  assert.strictEqual(F.getStyle(back.blocks[0]).font, 45);
  assert.strictEqual(F.getStyle(back.blocks[0]).effect.color, 'Red');
});
