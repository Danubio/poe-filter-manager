// Loot filter model: parse, edit and match, keeping the file byte-for-byte
// except for the lines that were actually changed.
(function (root) {
  const BLOCK_RE = /^\s*(Show|Hide|Minimal)\b/;
  const OPS = ['==', '!=', '<=', '>=', '=', '!', '<', '>'];

  // ---------- tokenising ----------
  function splitComment(line) {
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') q = !q;
      else if (c === '#' && !q) return [line.slice(0, i), line.slice(i + 1)];
    }
    return [line, null];
  }
  function tokens(code) {
    const out = [];
    const re = /"([^"]*)"|(\S+)/g;
    let m;
    while ((m = re.exec(code))) out.push(m[1] !== undefined ? { v: m[1], q: true } : { v: m[2], q: false });
    return out;
  }

  // ---------- parse ----------
  function parse(text) {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const lines = text.split(/\r?\n/);
    const blocks = [];
    let cur = null;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const [code, comment] = splitComment(raw);
      const m = code.match(BLOCK_RE);
      if (m) {
        if (cur) close(cur, lines);
        cur = { start: i, end: lines.length, kind: m[1], header: comment || '', items: [] };
        cur.tags = tagsOf(cur.header);
        blocks.push(cur);
        continue;
      }
      if (!cur) continue;
      const t = tokens(code);
      if (!t.length) continue;
      const kw = t[0].v;
      if (kw === 'Import') { close(cur, lines, i); cur = null; continue; }
      const item = { line: i, keyword: kw, args: t.slice(1), comment };
      if (item.args.length && !item.args[0].q && OPS.includes(item.args[0].v)) item.op = item.args.shift().v;
      else if (item.args.length && !item.args[0].q) {
        const om = item.args[0].v.match(/^(==|!=|<=|>=|=|!|<|>)(.+)$/);
        if (om) { item.op = om[1]; item.args[0] = { v: om[2], q: false }; }
      }
      cur.items.push(item);
    }
    if (cur) close(cur, lines);
    blocks.forEach((b, i) => { b.index = i; b.continues = b.items.some(x => x.keyword === 'Continue'); });
    return { lines, eol, blocks };
  }
  function close(b, lines, at) {
    // block ends after its last non-blank, non-comment-only line
    let end = at !== undefined ? at : lines.length;
    let last = b.start;
    for (const it of b.items) if (it.line < end) last = Math.max(last, it.line);
    b.end = last + 1;
  }
  function tagsOf(header) {
    const type = (header.match(/\$type->(\S+)/) || [])[1] || null;
    const tier = (header.match(/\$tier->(\S+)/) || [])[1] || null;
    return { type, tier };
  }
  function serialize(model) { return model.lines.join(model.eol); }

  // ---------- style read ----------
  const num = t => (t ? Number(t.v) : undefined);
  function color(it) { if (!it) return null; const a = it.args.map(num); return [a[0], a[1], a[2], a.length > 3 ? a[3] : null]; }
  function getStyle(block) {
    const by = {};
    for (const it of block.items) by[it.keyword] = it;
    const s = { visibility: block.kind };
    s.text = color(by.SetTextColor);
    s.border = color(by.SetBorderColor);
    s.bg = color(by.SetBackgroundColor);
    s.font = by.SetFontSize ? num(by.SetFontSize.args[0]) : null;
    const snd = by.PlayAlertSound || by.PlayAlertSoundPositional;
    s.sound = snd ? (snd.args[0] && snd.args[0].v === 'None' ? 'None' : { id: num(snd.args[0]), volume: snd.args[1] ? num(snd.args[1]) : null, positional: !!by.PlayAlertSoundPositional && !by.PlayAlertSound }) : null;
    const cs = by.CustomAlertSound || by.CustomAlertSoundOptional;
    s.custom = cs ? { file: cs.args[0] ? cs.args[0].v : '', volume: cs.args[1] ? num(cs.args[1]) : null, optional: !by.CustomAlertSound } : null;
    s.dropSound = by.DisableDropSound ? 'disable' : by.EnableDropSound ? 'enable' : null;
    if (by.MinimapIcon) {
      const a = by.MinimapIcon.args;
      s.icon = a[0] && a[0].v === '-1' ? 'off' : { size: num(a[0]), color: a[1] && a[1].v, shape: a[2] && a[2].v };
    } else s.icon = null;
    if (by.PlayEffect) {
      const a = by.PlayEffect.args;
      s.effect = a[0] && a[0].v === 'None' ? 'off' : { color: a[0] && a[0].v, temp: !!(a[1] && a[1].v === 'Temp') };
    } else s.effect = null;
    s.continue = !!by.Continue;
    return s;
  }
  function signature(block) {
    return block.kind + '|' + block.items.filter(it => /^(Set|Play|Minimap|Custom|Disable|Enable)/.test(it.keyword))
      .map(it => it.keyword + ' ' + it.args.map(a => a.v).join(' ')).sort().join('|');
  }

  // ---------- style write ----------
  const ORDER = ['Continue', 'SetFontSize', 'SetTextColor', 'SetBorderColor', 'SetBackgroundColor', 'PlayAlertSound', 'PlayAlertSoundPositional',
    'CustomAlertSound', 'CustomAlertSoundOptional', 'DisableDropSound', 'EnableDropSound', 'PlayEffect', 'MinimapIcon'];
  const c4 = c => c.slice(0, 3).map(v => clamp(v, 0, 255)).concat(c[3] == null ? [] : [clamp(c[3], 0, 255)]).join(' ');
  function clamp(v, a, b) { v = Math.round(Number(v)); return isNaN(v) ? a : Math.max(a, Math.min(b, v)); }
  const q = s => (/\s/.test(s) || s === '' ? '"' + s + '"' : s);
  const qs = s => '"' + String(s).replace(/"/g, '') + '"';

  // Turns a style patch into { keyword: lineText|null } (null = remove line).
  function styleLines(patch) {
    const out = {};
    if ('text' in patch) out.SetTextColor = patch.text ? 'SetTextColor ' + c4(patch.text) : null;
    if ('border' in patch) out.SetBorderColor = patch.border ? 'SetBorderColor ' + c4(patch.border) : null;
    if ('bg' in patch) out.SetBackgroundColor = patch.bg ? 'SetBackgroundColor ' + c4(patch.bg) : null;
    if ('font' in patch) out.SetFontSize = patch.font ? 'SetFontSize ' + clamp(patch.font, 1, 45) : null;
    if ('sound' in patch) {
      const s = patch.sound;
      out.PlayAlertSound = null; out.PlayAlertSoundPositional = null;
      if (s === 'None') out.PlayAlertSound = 'PlayAlertSound None';
      else if (s) out[s.positional ? 'PlayAlertSoundPositional' : 'PlayAlertSound'] = (s.positional ? 'PlayAlertSoundPositional ' : 'PlayAlertSound ') + clamp(s.id, 1, 16) + (s.volume != null ? ' ' + clamp(s.volume, 0, 300) : '');
    }
    if ('custom' in patch) {
      const c = patch.custom;
      out.CustomAlertSound = null; out.CustomAlertSoundOptional = null;
      if (c && c.file) out[c.optional ? 'CustomAlertSoundOptional' : 'CustomAlertSound'] = (c.optional ? 'CustomAlertSoundOptional ' : 'CustomAlertSound ') + qs(c.file) + (c.volume != null ? ' ' + clamp(c.volume, 0, 300) : '');
    }
    if ('dropSound' in patch) {
      out.DisableDropSound = patch.dropSound === 'disable' ? 'DisableDropSound' : null;
      out.EnableDropSound = patch.dropSound === 'enable' ? 'EnableDropSound' : null;
    }
    if ('icon' in patch) {
      const i = patch.icon;
      out.MinimapIcon = i === 'off' ? 'MinimapIcon -1' : i ? 'MinimapIcon ' + clamp(i.size, 0, 2) + ' ' + i.color + ' ' + i.shape : null;
    }
    if ('effect' in patch) {
      const e = patch.effect;
      out.PlayEffect = e === 'off' ? 'PlayEffect None' : e ? 'PlayEffect ' + e.color + (e.temp ? ' Temp' : '') : null;
    }
    if ('continue' in patch) out.Continue = patch.continue ? 'Continue' : null;
    return out;
  }

  // Applies a style patch to several blocks. Returns new text.
  function applyStyle(model, blockIndexes, patch) { return applyStyles(model, [{ blocks: blockIndexes, patch }]); }
  // Applies many { blocks, patch } changes in one pass.
  function applyStyles(model, list) {
    const lines = model.lines.slice();
    const inserts = []; // [afterLine, text]
    const deletes = new Set();
    for (const { blocks: blockIndexes, patch } of list) {
    const want = styleLines(patch);
    for (const bi of blockIndexes) {
      const b = model.blocks[bi];
      if ('visibility' in patch && patch.visibility && patch.visibility !== b.kind) {
        lines[b.start] = lines[b.start].replace(BLOCK_RE, m => m.replace(b.kind, patch.visibility));
      }
      const indent = (b.items[0] && (model.lines[b.items[0].line].match(/^\s*/)[0])) || '\t';
      const pending = [];
      for (const kw of Object.keys(want)) {
        const existing = b.items.filter(it => it.keyword === kw);
        const text = want[kw];
        if (existing.length) {
          existing.forEach((it, k) => {
            if (text && k === 0) {
              const tail = it.comment != null ? ' #' + it.comment : '';
              lines[it.line] = indent + text + tail;
            } else deletes.add(it.line);
          });
        } else if (text) pending.push(text);
      }
      if (pending.length) {
        pending.sort((a, b2) => ORDER.indexOf(a.split(' ')[0]) - ORDER.indexOf(b2.split(' ')[0]));
        inserts.push([b.end - 1, pending.map(t => indent + t)]);
      }
    }
    }
    const out = [];
    const insAt = new Map();
    for (const [at, arr] of inserts) insAt.set(at, (insAt.get(at) || []).concat(arr));
    lines.forEach((l, i) => {
      if (!deletes.has(i)) out.push(l);
      if (insAt.has(i)) out.push(...insAt.get(i));
    });
    return out.join(model.eol);
  }

  // ---------- grouping ----------
  // mode 'look': blocks sharing a look (NeverSink's "!style" marker, else identical actions).
  // mode 'tier': blocks sharing a $type/$tier tag.
  function groups(model, mode) {
    mode = mode || 'look';
    const map = new Map();
    for (const b of model.blocks) {
      const marker = (b.header.match(/(?:^|\s)!(\S+)/) || [])[1] || null;
      let key, info;
      if (mode === 'tier' && b.tags.type) { key = 't:' + b.tags.type + '|' + (b.tags.tier || ''); info = { tagged: true, type: b.tags.type, tier: b.tags.tier }; }
      else if (mode === 'look' && marker) { key = 'm:' + marker; info = { tagged: true, marker }; }
      else { key = 's:' + signature(b); info = { tagged: false }; }
      if (!map.has(key)) map.set(key, Object.assign({ key, blocks: [] }, info));
      map.get(key).blocks.push(b.index);
    }
    let n = 0;
    const out = [...map.values()];
    for (const g of out) {
      const first = model.blocks[g.blocks[0]];
      if (g.type) {
        const parts = g.type.split('->');
        g.section = pretty(parts[0]);
        g.label = (parts.length > 1 ? parts.slice(1).map(pretty).join(' / ') + ' · ' : '') + (g.tier ? pretty(g.tier) : 'all');
      } else if (g.marker) {
        const parts = g.marker.split('_');
        g.section = pretty(parts[0]);
        g.label = parts.length > 1 ? pretty(parts.slice(1).join(' ')) : pretty(parts[0]);
      } else {
        g.section = first.kind === 'Hide' ? 'Hidden' : 'Other looks';
        g.label = summary(first) || 'Look ' + (++n);
      }
      g.kind = first.kind;
      g.style = getStyle(first);
      g.mixed = g.blocks.some(i => signature(model.blocks[i]) !== signature(first));
      g.examples = g.blocks.slice(0, 40).map(i => summary(model.blocks[i])).filter(Boolean);
    }
    return out;
  }
  function pretty(s) { return s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, c => c.toUpperCase()); }
  function summary(b) {
    const cls = b.items.find(i => i.keyword === 'Class');
    const bt = b.items.find(i => i.keyword === 'BaseType');
    const r = b.items.find(i => i.keyword === 'Rarity');
    const bits = [];
    if (r) bits.push(r.args.map(a => a.v).join('/'));
    if (cls) bits.push(cls.args.slice(0, 2).map(a => a.v).join(', ') + (cls.args.length > 2 ? '…' : ''));
    if (bt) bits.push(bt.args.slice(0, 2).map(a => a.v).join(', ') + (bt.args.length > 2 ? ' +' + (bt.args.length - 2) : ''));
    return bits.join(' · ');
  }

  // ---------- matching ----------
  const RAR = { normal: 0, magic: 1, rare: 2, unique: 3 };
  function cmp(op, a, b) {
    switch (op || '=') {
      case '=': case '==': return a === b;
      case '!': case '!=': return a !== b;
      case '<': return a < b; case '<=': return a <= b;
      case '>': return a > b; case '>=': return a >= b;
    }
    return false;
  }
  const PROP = k => k.charAt(0).toLowerCase() + k.slice(1);
  // item: { class, baseType, rarity, itemLevel, areaLevel, quality, sockets, stackSize, ... , flags as booleans, mods:[names] }
  function condMatches(it, item, types) {
    const k = it.keyword, type = types[k];
    const val = item[PROP(k)];
    if (!type) return { ok: false, unknown: true };
    const args = it.args.map(a => a.v);
    if (type === 'bool') {
      const want = /^true$/i.test(args[0]);
      return { ok: (!!val) === want };
    }
    if (type === 'num') {
      if (val === undefined || val === null || val === '') return { ok: false, missing: true };
      return { ok: cmp(it.op, Number(val), Number(args[0])) };
    }
    if (type === 'rarity') {
      if (!val) return { ok: false, missing: true };
      const v = RAR[String(val).toLowerCase()];
      if (it.op && it.op !== '=' && it.op !== '==' && args.length === 1) return { ok: cmp(it.op, v, RAR[args[0].toLowerCase()]) };
      const hit = args.some(a => RAR[a.toLowerCase()] === v);
      return { ok: it.op === '!' || it.op === '!=' ? !hit : hit };
    }
    if (type === 'sockets') {
      if (val === undefined || val === null || val === '') return { ok: false, missing: true };
      const m = String(args[0]).match(/^(\d*)([RGBWAD]*)$/i);
      const n = m && m[1] ? Number(m[1]) : 0;
      if (m && m[2]) return { ok: false, missing: true };
      return { ok: cmp(it.op, Number(val), n) };
    }
    if (type === 'str') {
      if (!val) return { ok: false, missing: true };
      const v = String(val).toLowerCase();
      const hit = args.some(a => it.op === '==' ? v === a.toLowerCase() : v.includes(a.toLowerCase()));
      return { ok: it.op === '!' || it.op === '!=' ? !hit : hit };
    }
    if (type === 'count-str') {
      const mods = (item.mods || []).map(m => m.toLowerCase());
      let op = it.op, n = 1, names = args;
      if (op && /^\d+$/.test(args[0])) { n = Number(args[0]); names = args.slice(1); }
      else if (!op && /^\d+$/.test(args[0])) { op = '>='; n = Number(args[0]); names = args.slice(1); }
      else op = '>=';
      const count = names.filter(nm => mods.some(m => m.includes(nm.toLowerCase()))).length;
      return { ok: cmp(op, count, n) };
    }
    return { ok: false, unknown: true };
  }
  // Returns { visible, style, trail: [{block, continues}] } for the first final match.
  function match(model, item, game, Keywords) {
    const types = Keywords.conditions(game);
    const trail = [];
    let style = null;
    for (const b of model.blocks) {
      let ok = true;
      for (const it of b.items) {
        if (/^(Set|Play|Minimap|Custom|Disable|Enable|Continue)/.test(it.keyword)) continue;
        if (!condMatches(it, item, types).ok) { ok = false; break; }
      }
      if (!ok) continue;
      const s = getStyle(b);
      style = mergeStyle(style, s);
      trail.push({ block: b.index, continues: b.continues });
      if (!b.continues) return { visible: b.kind !== 'Hide', kind: b.kind, style, trail };
    }
    if (style) return { visible: style.visibility !== 'Hide', kind: style.visibility, style, trail };
    return { visible: true, kind: 'Show', style: null, trail, fallthrough: true };
  }
  function mergeStyle(a, b) {
    if (!a) return Object.assign({}, b);
    const out = Object.assign({}, a);
    for (const k of Object.keys(b)) if (b[k] !== null && b[k] !== undefined) out[k] = b[k];
    return out;
  }

  // ---------- validation ----------
  function validate(model, game, Keywords) {
    const types = Keywords.conditions(game);
    const actions = new Set(Keywords.ACTIONS);
    const problems = [];
    for (const b of model.blocks) for (const it of b.items) {
      if (actions.has(it.keyword) || types[it.keyword]) continue;
      problems.push({ block: b.index, line: it.line, keyword: it.keyword,
        msg: Keywords.knownAnywhere(it.keyword) ? `${it.keyword} is a PoE ${game === 2 ? 1 : 2} keyword` : `Unknown keyword ${it.keyword}` });
    }
    return problems;
  }

  function blockText(model, b) { return model.lines.slice(b.start, b.end).join('\n'); }
  function replaceBlock(model, b, text) {
    const lines = model.lines.slice(0, b.start).concat(text.split(/\r?\n/), model.lines.slice(b.end));
    return lines.join(model.eol);
  }


  // ---------- conditions and whole rules ----------
  const isAction = kw => /^(Set|Play|Minimap|Custom|Disable|Enable|Continue)/.test(kw);
  function conditionsOf(block) {
    return block.items.filter(it => !isAction(it.keyword)).map(it => ({ keyword: it.keyword, op: it.op || '', args: it.args.map(a => a.v), line: it.line }));
  }
  function condLine(c) {
    const quoted = /^(Class|BaseType|Has\w*Mod|HasEnchantment|HasInfluence|ArchnemesisMod|EnchantmentPassiveNode|TransfiguredGem)$/.test(c.keyword);
    const args = (c.args || []).map(a => String(a).replace(/"/g, '').trim()).filter(Boolean)
      .map((a, k) => (quoted && !(k === 0 && /^\d+$/.test(a) && /^Has/.test(c.keyword))) || /\s/.test(a) ? '"' + a + '"' : a);
    return c.keyword + (c.op ? ' ' + c.op : '') + (args.length ? ' ' + args.join(' ') : '');
  }
  // Replaces every condition line of a rule; actions and comments stay where they are.
  function setConditions(model, bi, conds) {
    const b = model.blocks[bi];
    const old = new Set(b.items.filter(it => !isAction(it.keyword)).map(it => it.line));
    const indent = (b.items[0] && model.lines[b.items[0].line].match(/^\s*/)[0]) || '\t';
    const out = [];
    model.lines.forEach((l, i) => {
      if (old.has(i)) return;
      out.push(l);
      if (i === b.start) for (const c of conds) out.push(indent + condLine(c));
    });
    return out.join(model.eol);
  }
  function removeLine(model, line) { return model.lines.filter((_, i) => i !== line).join(model.eol); }
  // A rule's text includes the blank lines after it, so moving keeps the spacing.
  function spanOf(model, bi) {
    const b = model.blocks[bi], next = model.blocks[bi + 1];
    let end = b.end;
    const stop = next ? next.start : model.lines.length;
    while (end < stop && model.lines[end].trim() === '') end++;
    return [b.start, end];
  }
  function moveBlock(model, bi, dir) {
    const other = bi + dir;
    if (other < 0 || other >= model.blocks.length) return serialize(model);
    const [a, b] = dir < 0 ? [other, bi] : [bi, other];
    const [as, ae] = spanOf(model, a), [bs, be] = spanOf(model, b);
    const L = model.lines;
    return L.slice(0, as).concat(L.slice(bs, be), L.slice(ae, bs), L.slice(as, ae), L.slice(be)).join(model.eol);
  }
  function duplicateBlock(model, bi) {
    const [s, e] = spanOf(model, bi);
    const chunk = model.lines.slice(s, e);
    if (chunk[chunk.length - 1].trim() !== '') chunk.push('');
    return model.lines.slice(0, e).concat(chunk, model.lines.slice(e)).join(model.eol);
  }
  function deleteBlock(model, bi) {
    const [s, e] = spanOf(model, bi);
    return model.lines.slice(0, s).concat(model.lines.slice(e)).join(model.eol);
  }

  // ---------- line diff (for history) ----------
  function lineDiff(a, b, context) {
    const A = a.split(/\r?\n/), B = b.split(/\r?\n/);
    let p = 0; while (p < A.length && p < B.length && A[p] === B[p]) p++;
    let s = 0; while (s < A.length - p && s < B.length - p && A[A.length - 1 - s] === B[B.length - 1 - s]) s++;
    const a2 = A.slice(p, A.length - s), b2 = B.slice(p, B.length - s);
    const rows = [];
    if (a2.length * b2.length <= 4e6) {
      const n = a2.length, m = b2.length;
      const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a2[i] === b2[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      let i = 0, j = 0;
      while (i < n || j < m) {
        if (i < n && j < m && a2[i] === b2[j]) { rows.push({ t: ' ', s: a2[i], a: p + i, b: p + j }); i++; j++; }
        else if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) { rows.push({ t: '-', s: a2[i], a: p + i }); i++; }
        else { rows.push({ t: '+', s: b2[j], b: p + j }); j++; }
      }
    } else {
      for (let i = 0; i < a2.length; i++) rows.push({ t: '-', s: a2[i], a: p + i });
      for (let j = 0; j < b2.length; j++) rows.push({ t: '+', s: b2[j], b: p + j });
    }
    const ctx = context == null ? 2 : context;
    const before = A.slice(Math.max(0, p - ctx), p).map((x, k) => ({ t: ' ', s: x, a: p - Math.min(ctx, p) + k }));
    const after = A.slice(A.length - s, A.length - s + ctx).map((x, k) => ({ t: ' ', s: x, a: A.length - s + k }));
    const all = before.concat(rows, after);
    // collapse long unchanged runs inside the middle
    const out = []; let run = [];
    const flush = last => {
      if (run.length > ctx * 2 + 1 && !last) { out.push(...run.slice(0, ctx), { t: '~', s: `${run.length - ctx * 2} unchanged lines` }, ...run.slice(-ctx)); }
      else out.push(...run);
      run = [];
    };
    for (const r of all) { if (r.t === ' ') run.push(r); else { flush(); out.push(r); } }
    flush(true);
    return { rows: out, added: rows.filter(r => r.t === '+').length, removed: rows.filter(r => r.t === '-').length, firstLine: p };
  }

  // ---------- item text copied from the game (Ctrl+C) ----------
  function parseItemText(text) {
    const parts = String(text).replace(/\r/g, '').split(/^-{4,}\s*$/m).map(x => x.trim().split('\n').map(l => l.trim()).filter(Boolean));
    const head = parts[0] || [];
    const item = { mods: [] };
    let i = 0;
    const cls = head[0] && head[0].match(/^Item Class:\s*(.+)$/i);
    if (cls) { item.class = cls[1]; i++; }
    const rar = head[i] && head[i].match(/^Rarity:\s*(.+)$/i);
    if (rar) { const r = rar[1].trim(); item.rarity = /^(Normal|Magic|Rare|Unique)$/i.test(r) ? r[0].toUpperCase() + r.slice(1).toLowerCase() : 'Normal'; i++; }
    const names = head.slice(i);
    if (names.length) { item.name = names[0]; item.baseType = names[names.length - 1]; }
    if (!cls && !rar) return null; // not text copied from the game
    const all = parts.slice(1).flat();
    const num = re => { for (const l of all) { const m = l.match(re); if (m) return Number(m[1]); } return undefined; };
    item.itemLevel = num(/^Item Level:\s*(\d+)/i);
    item.quality = num(/^Quality[^:]*:\s*\+?(\d+)/i);
    item.stackSize = num(/^Stack Size:\s*([\d,.]+)/i);
    if (typeof item.stackSize === 'number' && isNaN(item.stackSize)) item.stackSize = undefined;
    const ss = all.find(l => /^Stack Size:/i.test(l)); if (ss) item.stackSize = Number(ss.replace(/^Stack Size:\s*/i, '').split('/')[0].replace(/[^\d]/g, ''));
    item.gemLevel = /gem/i.test(item.class || '') ? num(/^Level:\s*(\d+)/i) : undefined;
    item.waystoneTier = num(/^Waystone Tier:\s*(\d+)/i);
    item.mapTier = num(/^Map Tier:\s*(\d+)/i);
    // defence lines tell us which kinds of armour it is (the filter only needs > 0)
    const def = re => { const l = all.find(x => re.test(x)); return l ? Number((l.match(/:\s*(\d+)/) || [])[1]) || 0 : undefined; };
    item.baseArmour = def(/^Armour:/i);
    item.baseEvasion = def(/^Evasion( Rating)?:/i);
    item.baseEnergyShield = def(/^Energy Shield:/i);
    if (item.baseArmour !== undefined || item.baseEvasion !== undefined || item.baseEnergyShield !== undefined) {
      for (const k of ['baseArmour', 'baseEvasion', 'baseEnergyShield']) if (item[k] === undefined) item[k] = 0;
    }
    item.areaLevel = num(/^Area Level:\s*(\d+)/i);
    const sock = all.find(l => /^Sockets:/i.test(l));
    if (sock) item.sockets = (sock.replace(/^Sockets:\s*/i, '').match(/[A-Z]/gi) || []).length;
    item.corrupted = all.some(l => /^Corrupted$/i.test(l));
    item.mirrored = all.some(l => /^Mirrored$/i.test(l));
    item.identified = !all.some(l => /^Unidentified$/i.test(l));
    // game text leaves these out when they are zero
    if (item.quality === undefined) item.quality = 0;
    if (item.sockets === undefined) item.sockets = 0;
    for (const k of Object.keys(item)) if (item[k] === undefined) delete item[k];
    return item;
  }

  Object.assign(root, { applyStyles, conditionsOf, condLine, setConditions, removeLine, moveBlock, duplicateBlock, deleteBlock, lineDiff, parseItemText, isAction, parse, serialize, getStyle, applyStyle, styleLines, groups, match, validate, blockText, replaceBlock, signature, tokens, splitComment });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.FilterLib = {}));
