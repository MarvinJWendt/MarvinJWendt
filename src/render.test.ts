import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderPanel } from "./render.ts";
import type { Stats } from "./stats.ts";

const stats: Stats = {
  contributionsPerYear: { "2025": 3064, "2017": 14, "2026": 2637 },
  stars: 7443,
  repos: 136,
  dependents: { estimate: 3841, unique: 2180 },
};

describe("renderPanel", () => {
  const svg = renderPanel(stats, "dark");

  it("shows the totals", () => {
    assert.match(svg, />5,715 contributions since 2017</);
    for (const value of ["7,443", "3,841", "136"]) assert.ok(svg.includes(`>${value}</text>`), value);
  });

  it("orders the years and marks the latest one with the accent", () => {
    const years = [...svg.matchAll(/>(20\d\d)<\/text>/g)].map((m) => m[1]);
    assert.deepEqual(years, ["2017", "2025", "2026"]);
    assert.equal(svg.match(/fill="#00ADD8"/g)?.length, 1);
  });

  it("labels only the current and the record year", () => {
    assert.ok(svg.includes(">3,064</text>") && svg.includes(">2,637</text>"));
    assert.ok(!svg.includes(">14</text>"));
  });
});
