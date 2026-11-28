/** The GitHub user the profile belongs to. */
export const LOGIN = "MarvinJWendt";

/**
 * Accounts whose public repositories count toward stars, repositories and dependents:
 * the user plus the organizations they maintain.
 */
export const OWNERS = [
  LOGIN,
  "1337z",
  "SteamDotGroup",
  "markdown-templates",
  "gomjw",
  "mjw-research",
  "dopscli",
  "pterm",
  "atomicgo",
  "DevQuickTips",
  "installer",
  "golwi",
  "apicli",
  "spotbun",
  "shell-commander",
  "macroframe",
  "codespace-templates",
  "go-benchmarks",
  "gttp-cli",
  "gotcha-cli",
  "easy-action",
] as const;

const root = new URL("../", import.meta.url);

export const paths = {
  stats: new URL("data/stats.json", root),
  readme: new URL("README.md", root),
  panel: (theme: string) => new URL(`assets/panel-${theme}.svg`, root),
};
