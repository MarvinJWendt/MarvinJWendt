import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { replaceStatsBlock } from "./readme.ts";
import type { Stats } from "./stats.ts";

const stats: Stats = {
  contributionsPerYear: { "2024": 1000, "2025": 234 },
  stars: 7443,
  repos: 136,
  dependents: { estimate: 3841, unique: 2180 },
};

describe("replaceStatsBlock", () => {
  it("replaces only the block between the markers", () => {
    const readme = "intro\n<!-- stats:start -->\nold\n<!-- stats:end -->\noutro\n";
    const out = replaceStatsBlock(readme, stats);
    assert.match(out, /^intro\n<!-- stats:start -->\n<p><picture>/);
    assert.match(out, /<\/sub>\n<!-- stats:end -->\noutro\n$/);
    assert.doesNotMatch(out, /old/);
    assert.match(out, /alt="1,234 contributions since 2024\. 7,443 stars earned, 3,841 repos depend on my code, 136 open source repos\."/);
  });

  it("is stable when run twice", () => {
    const once = replaceStatsBlock("<!-- stats:start --><!-- stats:end -->", stats);
    assert.equal(replaceStatsBlock(once, stats), once);
  });

  it("fails without markers", () => {
    assert.throws(() => replaceStatsBlock("no markers", stats), /stats:start/);
  });
});
