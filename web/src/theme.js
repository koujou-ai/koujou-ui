import { createTheme } from "@mui/material/styles";

// MUI's default look. Light and dark follow the OS (a prefers-color-scheme media query); nothing else is themed.
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: "media" },
  colorSchemes: { light: true, dark: true },
});

// Each beads status takes a colour from the theme palette.
export const STATUS_COLOR = { open: "info", in_progress: "primary", blocked: "warning", deferred: "secondary", closed: "grey" };
export const statusColor = (s) => (STATUS_COLOR[s] === "grey" ? "grey.500" : `${STATUS_COLOR[s] || "info"}.main`);
