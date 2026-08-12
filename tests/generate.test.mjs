import assert from "node:assert/strict";
import test from "node:test";
import { classifyProject, escapeHtml, normalizeProject, sortProjects } from "../scripts/generate.mjs";

const catalog = {
  site: { owner: "smallyunet" },
  categories: [
    { id: "developer-tools", order: 10 },
    { id: "writing-archives", order: 20 },
    { id: "other", order: 999 }
  ],
  classificationRules: [
    { category: "writing-archives", keywords: ["blog"] },
    { category: "developer-tools", keywords: ["parser"] }
  ],
  projects: { manual: { category: "developer-tools", featured: true, order: 1 } }
};

test("manual category overrides automatic classification", () => {
  assert.equal(classifyProject({ name: "manual", description: "A blog" }, catalog), "developer-tools");
});

test("rules classify projects and unknown projects fall back to other", () => {
  assert.equal(classifyProject({ name: "notes", description: "My blog", topics: [] }, catalog), "writing-archives");
  assert.equal(classifyProject({ name: "misc", description: "Unknown", topics: [] }, catalog), "other");
});

test("normalization uses custom domains and replaces non-English descriptions", () => {
  const project = normalizeProject({
    name: "manual",
    description: "中文介绍",
    homepage: "https://example.com",
    topics: [],
    pushed_at: "2026-01-01T00:00:00Z"
  }, catalog);
  assert.equal(project.siteUrl, "https://example.com");
  assert.equal(project.description, "Explore the manual project.");
});

test("sort puts featured and manually ordered projects first", () => {
  const sorted = sortProjects([
    { title: "B", category: "other", featured: false, order: 9999, updatedAt: "2026-02-01" },
    { title: "A", category: "developer-tools", featured: true, order: 1, updatedAt: "2026-01-01" }
  ], catalog);
  assert.equal(sorted[0].title, "A");
});

test("HTML escaping protects generated attributes and copy", () => {
  assert.equal(escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
});
