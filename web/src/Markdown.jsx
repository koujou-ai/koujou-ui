// A small Markdown view for bead text: headings, lists (with task boxes), numbered lists, quotes, code fences, and
// inline code, bold, italic and http(s) links. It builds React elements only (no HTML is ever injected), keeps single
// line breaks as written (bead text relies on them), and shows anything it does not know as plain text.
const code = { fontFamily: "var(--fontStack-monospace, monospace)", fontSize: "0.92em", background: "var(--bgColor-neutral-muted)", borderRadius: 4, padding: "1px 5px" };
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))|(https?:\/\/[^\s<>)\]]+)|(\*[^*\s][^*\n]*\*)|(\b_[^_\s][^_\n]*_\b)/g;

export function inline(text, key = "") {
  const out = [];
  let last = 0, n = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0], k = `${key}i${n++}`;
    if (m[1]) out.push(<code key={k} style={code}>{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k}>{inline(t.slice(2, -2), k)}</strong>);
    else if (m[3]) { const [, label, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t); out.push(<a key={k} href={href} target="_blank" rel="noreferrer noopener" style={{ color: "var(--fgColor-accent)" }}>{label}</a>); }
    else if (m[4]) out.push(<a key={k} href={t} target="_blank" rel="noreferrer noopener" style={{ color: "var(--fgColor-accent)", overflowWrap: "anywhere" }}>{t}</a>);
    else out.push(<em key={k}>{inline(t.slice(1, -1), k)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const HEAD = [20, 17, 15, 14, 13, 13];

export default function Markdown({ text }) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let para = [], i = 0;
  const flush = () => {
    if (!para.length) return;
    const k = `p${out.length}`;
    out.push(<p key={k} style={{ margin: "0 0 10px" }}>{para.flatMap((l, n) => (n ? [<br key={`${k}b${n}`} />, ...inline(l, `${k}l${n}`)] : inline(l, `${k}l${n}`)))}</p>);
    para = [];
  };
  while (i < lines.length) {
    const line = lines[i], k = `b${out.length}`;
    let m;
    if (/^\s*```/.test(line)) {
      flush();
      const body = [];
      for (i += 1; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i += 1) body.push(lines[i]);
      i += 1;
      out.push(<pre key={k} style={{ margin: "0 0 10px", padding: 10, overflowX: "auto", borderRadius: 6, background: "var(--bgColor-neutral-muted)", fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12 }}>{body.join("\n")}</pre>);
      continue;
    }
    if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
      flush();
      const H = `h${Math.min(6, m[1].length + 2)}`;
      out.push(<H key={k} style={{ fontSize: HEAD[m[1].length - 1], fontWeight: 600, margin: "14px 0 6px" }}>{inline(m[2], k)}</H>);
      i += 1; continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      flush();
      const items = [];
      let ordered = null;
      for (; i < lines.length; i += 1) {
        const li = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        // A numbered item right after bullets (or the reverse) starts a list of its own.
        if (li && items.length && !li[1] && /\d/.test(li[2]) !== ordered) break;
        if (li) { ordered ??= /\d/.test(li[2]); items.push({ depth: Math.floor(li[1].length / 2), mark: li[2], text: li[3] }); }
        else if (items.length && /^\s{2,}\S/.test(lines[i])) items[items.length - 1].text += "\n" + lines[i].trim();   // a wrapped item
        else break;
      }
      const L = ordered ? "ol" : "ul";
      out.push(
        <L key={k} style={{ margin: "0 0 10px", paddingLeft: 22 }}>
          {items.map((it, n) => {
            const box = /^\[([ xX])\]\s+(.*)$/s.exec(it.text);
            return (
              <li key={n} value={ordered ? parseInt(it.mark, 10) : undefined} style={{ marginLeft: it.depth * 18, marginBottom: 3, listStyle: box ? "none" : undefined }}>
                {box && <input type="checkbox" checked={box[1] !== " "} readOnly disabled style={{ marginLeft: -18, marginRight: 6 }} />}
                {(box ? box[2] : it.text).split("\n").flatMap((l, j) => (j ? [<br key={`br${j}`} />, ...inline(l, `${k}${n}l${j}`)] : inline(l, `${k}${n}l${j}`)))}
              </li>
            );
          })}
        </L>,
      );
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      flush();
      const body = [];
      for (; i < lines.length && /^\s*>\s?/.test(lines[i]); i += 1) body.push(lines[i].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={k} style={{ margin: "0 0 10px", padding: "0 12px", borderLeft: "3px solid var(--borderColor-default)", color: "var(--fgColor-muted)" }}>{body.flatMap((l, n) => (n ? [<br key={n} />, ...inline(l, `${k}q${n}`)] : inline(l, `${k}q${n}`)))}</blockquote>);
      continue;
    }
    if (!line.trim()) { flush(); i += 1; continue; }
    para.push(line); i += 1;
  }
  flush();
  return <div style={{ fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }}>{out}</div>;
}
