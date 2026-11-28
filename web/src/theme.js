import { Badge, createTheme } from "@mantine/core";

// Mantine's default look; light and dark follow the OS (MantineProvider defaultColorScheme="auto"). Only badges are
// changed: lower case, never cut short.
export const theme = createTheme({
  components: { Badge: Badge.extend({ styles: { root: { textTransform: "none", flexShrink: 0, overflow: "visible" }, label: { overflow: "visible" } } }) },
});

// Each beads status takes one of Mantine's palette colours.
export const STATUS_COLOR = { open: "cyan", in_progress: "blue", blocked: "orange", deferred: "grape", closed: "gray" };
export const statusColor = (s) => `var(--mantine-color-${STATUS_COLOR[s] || "cyan"}-6)`;
