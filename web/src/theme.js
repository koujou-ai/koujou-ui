// Primer (GitHub's design system) with its own light and dark themes, following the OS (data-color-mode="auto" on
// <html>). Nothing is themed here; each beads status only takes one of Primer's colour tokens.
export const STATUS_COLOR = { open: "open", in_progress: "accent", blocked: "danger", deferred: "attention", closed: "done" };
export const statusColor = (s) => `var(--fgColor-${STATUS_COLOR[s] || "muted"})`;
// What kind of issue it is, as a Label variant: the same on every card, row and dialog.
export const TYPE_LABEL = { epic: "done", bug: "danger", feature: "accent" };
export const typeLabel = (t) => TYPE_LABEL[t] || "secondary";
// The same token as a Label variant.
export const STATUS_LABEL = { open: "success", in_progress: "accent", blocked: "danger", deferred: "attention", closed: "done" };
