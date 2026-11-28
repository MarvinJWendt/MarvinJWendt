import { totalContributions, type Stats } from "./stats.ts";

/** GitHub Primer neutrals, so the panel sits naturally on either theme of the profile page. */
const THEMES = {
  dark: { fg: "#f0f6fc", muted: "#8b949e", border: "#30363d", bg: "#0d1117", accent: "#00ADD8" },
  light: { fg: "#1f2328", muted: "#59636e", border: "#d0d7de", bg: "#ffffff", accent: "#0091b5" },
} as const;

export type Theme = keyof typeof THEMES;
export const themes = Object.keys(THEMES) as Theme[];

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

export const formatNumber = (n: number) => n.toLocaleString("en-US");

/** The stats panel: contributions per year as a bar chart, with the headline numbers underneath. */
export function renderPanel(stats: Stats, theme: Theme): string {
  const t = THEMES[theme];
  const w = 1280;
  const pad = 64;
  const chartTop = 150;
  const chartBase = 380;
  const dividerY = 470;
  const h = dividerY + 200;

  const years = Object.entries(stats.contributionsPerYear).sort(([a], [b]) => Number(a) - Number(b));
  const max = Math.max(1, ...years.map(([, v]) => v));
  const current = years.at(-1)?.[0];
  const slot = (w - 2 * pad) / Math.max(1, years.length);
  const barWidth = slot * 0.56;

  const out = [
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="${t.bg}" stroke="${t.border}"/>`,
    `<text x="${pad}" y="88" font-family="${SANS}" font-size="30" font-weight="600" fill="${t.fg}">${formatNumber(totalContributions(stats))} contributions since ${years[0]?.[0] ?? ""}</text>`,
    `<text x="${w - pad}" y="88" text-anchor="end" font-family="${MONO}" font-size="16" letter-spacing="1.5" fill="${t.muted}">PER YEAR</text>`,
    `<line x1="${pad}" y1="${chartBase + 0.5}" x2="${w - pad}" y2="${chartBase + 0.5}" stroke="${t.border}"/>`,
  ];

  years.forEach(([year, value], i) => {
    const barHeight = Math.max(2, ((chartBase - chartTop) * value) / max);
    const x = pad + slot * i + (slot - barWidth) / 2;
    const cx = (x + barWidth / 2).toFixed(1);
    const isCurrent = year === current;
    out.push(
      `<rect x="${x.toFixed(1)}" y="${(chartBase - barHeight).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="4" fill="${isCurrent ? t.accent : t.border}"/>`,
      `<text x="${cx}" y="${chartBase + 32}" text-anchor="middle" font-family="${MONO}" font-size="16" fill="${isCurrent ? t.fg : t.muted}">${year}</text>`,
    );
    // Label only the current year and the record year, more labels turn the chart into a table.
    if (isCurrent || value === max) {
      out.push(
        `<text x="${cx}" y="${(chartBase - barHeight - 12).toFixed(1)}" text-anchor="middle" font-family="${MONO}" font-size="16" fill="${t.fg}">${formatNumber(value)}</text>`,
      );
    }
  });

  const figures = [
    [formatNumber(stats.stars), "STARS EARNED"],
    [formatNumber(stats.dependents.estimate), "REPOS DEPEND ON MY CODE"],
    [formatNumber(stats.repos), "OPEN SOURCE REPOS"],
  ] as const;
  const column = w / figures.length;
  out.push(`<line x1="0" y1="${dividerY + 0.5}" x2="${w}" y2="${dividerY + 0.5}" stroke="${t.border}"/>`);
  figures.forEach(([value, label], i) => {
    const cx = column * i + column / 2;
    out.push(
      `<text x="${cx}" y="${dividerY + 104}" text-anchor="middle" font-family="${SANS}" font-size="60" font-weight="600" letter-spacing="-2" fill="${t.fg}">${value}</text>`,
      `<text x="${cx}" y="${dividerY + 144}" text-anchor="middle" font-family="${MONO}" font-size="16" letter-spacing="1.5" fill="${t.muted}">${label}</text>`,
    );
    if (i > 0) out.push(`<line x1="${column * i}" y1="${dividerY}" x2="${column * i}" y2="${h}" stroke="${t.border}"/>`);
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n  ${out.join("\n  ")}\n</svg>\n`;
}

/** The alt text of the panel, so the numbers reach screen readers too. */
export function panelAlt(stats: Stats): string {
  const since = Object.keys(stats.contributionsPerYear).sort()[0];
  return (
    `${formatNumber(totalContributions(stats))} contributions since ${since}. ` +
    `${formatNumber(stats.stars)} stars earned, ${formatNumber(stats.dependents.estimate)} repos depend on my code, ` +
    `${formatNumber(stats.repos)} open source repos.`
  );
}
