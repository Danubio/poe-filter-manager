// Just enough of DOMParser for the advisor tests: elements, attributes, text.
module.exports = function parse(xml) {
  const root = { tag: '#doc', attrs: {}, kids: [], text: '' };
  const stack = [root];
  const re = /<(\/)?([A-Za-z][\w:-]*)([^>]*?)(\/)?>|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[5] != null) { for (const s of stack) s.text += m[5]; continue; }
    if (m[1]) { stack.pop(); continue; }
    const el = { tag: m[2], attrs: {}, kids: [], text: '' };
    m[3].replace(/([\w:-]+)="([^"]*)"/g, (_, k, v) => { el.attrs[k] = v; });
    top.kids.push(el);
    if (!m[4]) stack.push(el);
  }
  const wrap = el => ({
    getAttribute: k => (k in el.attrs ? el.attrs[k] : null),
    get textContent() { return el.text; },
    getElementsByTagName: tag => { const out = []; const walk = e => { for (const k of e.kids) { if (k.tag === tag) out.push(wrap(k)); walk(k); } }; walk(el); return out; }
  });
  return wrap(root);
};
