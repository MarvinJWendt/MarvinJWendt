import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimateDependents, parseDependentsPage, type RepoDependents } from "./dependents.ts";

const row = (repo: string) =>
  `<a class="text-bold" data-hovercard-type="repository" data-hovercard-url="/${repo}/hovercard" href="/${repo}">${repo.split("/")[1]}</a>`;

describe("parseDependentsPage", () => {
  it("reads the total, the listed repositories and the next page", () => {
    const html = `
      <a class="btn-link selected" href="/pterm/pterm/network/dependents?dependent_type=REPOSITORY">
        <svg></svg>
        3,638
        Repositories
      </a>
      <a class="btn-link" href="/pterm/pterm/network/dependents?dependent_type=PACKAGE">3,323 Packages</a>
      <a data-hovercard-type="repository" data-hovercard-url="/pterm/pterm/hovercard" href="/pterm/pterm">pterm</a>
      ${row("alice/cli")}${row("bob/tool")}
      <a rel="nofollow" href="https://github.com/pterm/pterm/network/dependents?dependents_after=NTI1&amp;package_id=UGFj">Next</a>`;
    assert.deepEqual(parseDependentsPage(html), {
      total: 3638,
      repos: ["alice/cli", "bob/tool"],
      next: "https://github.com/pterm/pterm/network/dependents?dependents_after=NTI1&package_id=UGFj",
    });
  });

  it("reads an empty page", () => {
    const html = `<a href="?dependent_type=REPOSITORY">0 Repositories</a> We haven’t found any dependents for this repository yet.`;
    assert.deepEqual(parseDependentsPage(html), { total: 0, repos: [], next: undefined });
  });

  it("fails when the page has no total", () => {
    assert.throws(() => parseDependentsPage("<html>Something else</html>"), /layout may have changed/);
  });
});

describe("estimateDependents", () => {
  const result = (repo: string, total: number, listed: string[]): RepoDependents => ({ repo, total, listed });

  it("scales the largest total by what the other repositories add", () => {
    const results = [
      result("pterm/pterm", 400, ["a/1", "b/2"]),
      // Mostly the same users as pterm, plus one new one.
      result("atomicgo/cursor", 300, ["A/1", "b/2", "c/3"]),
    ];
    assert.deepEqual(estimateDependents(results, new Set()), { estimate: 600, unique: 3 });
  });

  it("leaves out the owners' own repositories", () => {
    const results = [result("pterm/pterm", 10, ["pterm/pcli", "a/1"])];
    assert.deepEqual(estimateDependents(results, new Set(["pterm/pcli"])), { estimate: 5, unique: 1 });
  });

  it("falls back to the unique count when nothing is listed", () => {
    assert.deepEqual(estimateDependents([result("x/y", 5, [])], new Set()), { estimate: 0, unique: 0 });
    assert.deepEqual(estimateDependents([], new Set()), { estimate: 0, unique: 0 });
  });
});
