import { useEffect, useState } from "react";
import { Banner, Dialog, Label, Link, Spinner, Text } from "@primer/react";
import { STATUS_LABEL } from "./theme.js";
import { Agents, STATUS_TITLES, ago, get, span, statusOf, when } from "./util.jsx";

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

function Ref({ x, open }) {
  const st = x.status === "closed" ? "closed" : statusOf(x);
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "6px 12px" }}>
      <Link as="button" type="button" onClick={() => open(x.id)} style={mono}>{x.id}</Link>
      <span style={{ flex: 1 }}>{x.title}</span>
      {x.type && x.type !== "task" && <Label variant="secondary">{x.type}</Label>}
      <Label variant={STATUS_LABEL[st]}>{STATUS_TITLES[st] || x.status}</Label>
    </div>
  );
}
const Refs = ({ list, open }) => (
  <div style={box}>{list.map((x, i) => <div key={x.id} style={{ borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}><Ref x={x} open={open} /></div>)}</div>
);

// Everything beads holds about one issue: fields, times, the koujou metadata, its epic, children, what it waits on
// and its comments. Read from GET /api/issue each time it opens; a link to another issue opens that one in place.
export default function Issue({ path, id, card, open, onClose }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    let live = true;
    setD(null);
    get(`/api/issue?${new URLSearchParams({ path, id })}`).then((r) => { if (live) setD(r); });
    return () => { live = false; };
  }, [path, id]);
  const i = d?.issue;
  const st = i ? (card?.status || statusOf(i)) : null;
  const meta = Object.entries(i?.metadata || {});
  const deps = i?.dependencies || [];
  const parents = deps.filter((x) => x.kind === "parent-child"), waits = deps.filter((x) => x.kind !== "parent-child");
  return (
    <Dialog title={<span><span style={{ ...mono, ...muted, marginRight: 8 }}>{id}</span>{i?.title || card?.title || ""}</span>} onClose={onClose} width="xlarge" height="auto">
      {!d ? <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner srText="Loading the issue" /></div>
        : d.error ? <Banner title="Could not read the issue" variant="critical" description={d.error} />
        : (
          <div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <Label size="large" variant={STATUS_LABEL[st]}>{STATUS_TITLES[st] || i.status}</Label>
              {i.issue_type && <Label variant="secondary">{i.issue_type}</Label>}
              <Label variant="secondary">P{i.priority ?? "?"}</Label>
              {card?.stage && <Label variant="accent">{card.stage}</Label>}
              {(i.labels || []).map((l) => <Label key={l}>{l}</Label>)}
              <Agents list={card?.agents} />
              {i.assignee && <Text size="small" style={muted}>assigned to {i.assignee}</Text>}
            </div>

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

            {parents.length > 0 && <Section title="Epic"><Refs list={parents} open={open} /></Section>}
            {d.children?.length > 0 && <Section title={`Children (${d.children.filter((c) => c.status === "closed").length}/${d.children.length} closed)`}><Refs list={d.children} open={open} /></Section>}
            {waits.length > 0 && <Section title="Depends on"><Refs list={waits} open={open} /></Section>}

            {TEXTS.filter(([k]) => i[k]).map(([k, label]) => (
              <Section key={k} title={label}>
                <div style={{ ...box, padding: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 13, background: "var(--bgColor-muted)" }}>{i[k]}</div>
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
                    <div style={{ padding: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 13 }}>{c.text}</div>
                  </div>
                ))}
              </Section>
            )}
          </div>
        )}
    </Dialog>
  );
}
