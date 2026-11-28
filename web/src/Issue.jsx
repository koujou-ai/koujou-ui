import { useEffect, useState } from "react";
import { Banner, Button, Dialog, Label, Link, SegmentedControl, Spinner, Text } from "@primer/react";
import { ArrowLeftIcon } from "@primer/octicons-react";
import Markdown from "./Markdown.jsx";
import { STATUS_LABEL, typeLabel } from "./theme.js";
import { Agents, STATUS_TITLES, ago, get, span, statusOf, store, when } from "./util.jsx";

const muted = { color: "var(--fgColor-muted)" };
const mono = { fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12 };
const box = { border: "1px solid var(--borderColor-default)", borderRadius: 6 };
const TIME_KEY = /(_at|_since)$/;
const STAMPS = [["created_at", "Created"], ["started_at", "Started"], ["updated_at", "Updated"], ["closed_at", "Closed"]];
const TEXTS = [["description", "Description"], ["acceptance_criteria", "Acceptance criteria"], ["design", "Design"], ["notes", "Notes"], ["close_reason", "Close reason"]];

const Section = ({ title, children }) => (
  <section style={{ marginTop: 20 }}>
    <h3 style={{ fontSize: 14, fontWeight: 600, margin: "0 0 8px" }}>{title}</h3>
    {children}
  </section>
);

// statusFor: the board's own status for an id (it knows "blocked", which beads stores as open).
function Ref({ x, open, statusFor }) {
  const st = statusFor?.(x.id) || (x.status === "closed" ? "closed" : statusOf(x));
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "6px 12px" }}>
      <Link as="button" type="button" onClick={() => open(x.id)} style={mono}>{x.id}</Link>
      <span style={{ flex: 1 }}>{x.title}</span>
      {x.type && <Label variant={typeLabel(x.type)}>{x.type}</Label>}
      <Label variant={STATUS_LABEL[st]}>{STATUS_TITLES[st] || x.status}</Label>
    </div>
  );
}
const Refs = ({ list, open, statusFor }) => (
  <div style={box}>{list.map((x, i) => <div key={x.id} style={{ borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}><Ref x={x} open={open} statusFor={statusFor} /></div>)}</div>
);

// Everything beads holds about one issue: fields, times, the koujou metadata, its epic, children, what it waits on
// and its comments. Read from GET /api/issue each time it opens; a link to another issue opens that one in place.
export default function Issue({ path, id, card, node, statusFor, open, onBack, onClose }) {
  const [d, setD] = useState(null);
  // Bead text is Markdown more often than not; Raw shows it exactly as stored. The choice is kept.
  const [raw, setRawState] = useState(() => store.get("text", "markdown") === "raw");
  const setRaw = (on) => { setRawState(on); store.set("text", on ? "raw" : "markdown"); };
  useEffect(() => {
    let live = true;
    setD(null);
    get(`/api/issue?${new URLSearchParams({ path, id })}`).then((r) => { if (live) setD(r); });
    return () => { live = false; };
  }, [path, id]);
  const i = d?.issue;
  // What the board already knows shows at once; the rest fills in when the bead has been read.
  const known = card || node;
  const st = i ? (known?.status || statusOf(i)) : known ? statusOf(known) : null;
  const type = i?.issue_type || known?.type;
  const priority = i?.priority ?? known?.priority;
  const text = (value) => (raw
    ? <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 13, fontFamily: "var(--fontStack-monospace, monospace)" }}>{value}</div>
    : <Markdown text={value} />);
  const meta = Object.entries(i?.metadata || {});
  const deps = i?.dependencies || [];
  const parents = deps.filter((x) => x.kind === "parent-child"), waits = deps.filter((x) => x.kind !== "parent-child");
  return (
    <Dialog title={<span><span style={{ ...mono, ...muted, marginRight: 8 }}>{id}</span>{i?.title || card?.title || ""}</span>} onClose={onClose} width="xlarge" height="auto">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {onBack && <Button size="small" leadingVisual={ArrowLeftIcon} onClick={onBack}>Back</Button>}
        {st && <Label size="large" variant={STATUS_LABEL[st]}>{STATUS_TITLES[st] || i?.status}</Label>}
        {type && <Label variant={typeLabel(type)}>{type}</Label>}
        {priority !== undefined && <Label variant="secondary">P{priority ?? "?"}</Label>}
        {card?.stage && <Label variant="accent">{card.stage}</Label>}
        {(i?.labels || []).map((l) => <Label key={l}>{l}</Label>)}
        <Agents list={card?.agents} />
        {i?.assignee && <Text size="small" style={muted}>assigned to {i.assignee}</Text>}
        <span style={{ flex: 1 }} />
        <SegmentedControl aria-label="How text is shown" size="small" onChange={(n) => setRaw(n === 1)}>
          <SegmentedControl.Button selected={!raw}>Markdown</SegmentedControl.Button>
          <SegmentedControl.Button selected={raw}>Raw</SegmentedControl.Button>
        </SegmentedControl>
      </div>
      {!d ? <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner srText="Loading the issue" /></div>
        : d.error ? <div style={{ marginTop: 16 }}><Banner title="Could not read the issue" variant="critical" description={d.error} /></div>
        : (
          <div>
            <Section title="Times">
              <table style={{ borderCollapse: "collapse", fontSize: 13 }}>
                <tbody>
                  {STAMPS.filter(([k]) => i[k]).map(([k, label]) => (
                    <tr key={k}><td style={{ ...muted, padding: "2px 16px 2px 0" }}>{label}</td><td>{when(i[k])}</td><td style={{ ...muted, paddingLeft: 12 }}>{ago(i[k])}</td></tr>
                  ))}
                  {i.started_at && (
                    <tr><td style={{ ...muted, padding: "2px 16px 2px 0" }}>{i.closed_at ? "Took" : "Running for"}</td><td colSpan={2}>{span(i.started_at, i.closed_at || new Date().toISOString())}</td></tr>
                  )}
                </tbody>
              </table>
            </Section>

            {parents.length > 0 && <Section title="Epic"><Refs list={parents} open={open} statusFor={statusFor} /></Section>}
            {d.children?.length > 0 && <Section title={`Children (${d.children.filter((c) => c.status === "closed").length}/${d.children.length} closed)`}><Refs list={d.children} open={open} statusFor={statusFor} /></Section>}
            {waits.length > 0 && <Section title="Depends on"><Refs list={waits} open={open} statusFor={statusFor} /></Section>}

            {TEXTS.filter(([k]) => i[k]).map(([k, label]) => (
              <Section key={k} title={label}>
                <div style={{ ...box, padding: "12px 12px 2px", background: "var(--bgColor-muted)" }}>{text(i[k])}</div>
              </Section>
            ))}

            {meta.length > 0 && (
              <Section title="Metadata">
                <div style={box}>
                  <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                    <tbody>
                      {meta.map(([k, v], n) => (
                        <tr key={k} style={{ borderTop: n ? "1px solid var(--borderColor-muted)" : undefined }}>
                          <td style={{ ...mono, ...muted, padding: "6px 12px", whiteSpace: "nowrap", verticalAlign: "top" }}>{k}</td>
                          <td style={{ padding: "6px 12px", overflowWrap: "anywhere" }}>
                            {TIME_KEY.test(k) && when(v) ? <>{when(v)} <span style={muted}>· {ago(v)}</span></> : <span style={mono}>{typeof v === "string" ? v : JSON.stringify(v)}</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {d.comments?.length > 0 && (
              <Section title={`Comments (${d.comments.length})`}>
                {d.comments.map((c, n) => (
                  <div key={n} style={{ ...box, marginBottom: 8 }}>
                    <div style={{ padding: "6px 12px", background: "var(--bgColor-muted)", borderBottom: "1px solid var(--borderColor-default)", borderRadius: "6px 6px 0 0", fontSize: 12 }}>
                      <b>{c.author}</b> <span style={muted}>{ago(c.created_at)}</span>
                    </div>
                    <div style={{ padding: "12px 12px 2px" }}>{text(c.text)}</div>
                  </div>
                ))}
              </Section>
            )}
          </div>
        )}
    </Dialog>
  );
}
