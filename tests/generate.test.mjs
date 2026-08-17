import assert from "node:assert/strict";
import test from "node:test";
import { classifyProject, escapeHtml, normalizeProject, renderPage, sortProjects } from "../scripts/generate.mjs";

const catalog = {
  site: {
    owner: "smallyunet",
    title: "Projects",
    intro: "Projects, tools, experiments, and writing.",
    githubUrl: "https://github.com/smallyunet"
  },
  categories: [
    { id: "developer-tools", title: "Developer Tools", order: 10 },
    { id: "writing-archives", title: "Writing & Archives", order: 20 },
    { id: "other", title: "Other", order: 999 }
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

test("page rendering groups projects by configured category", () => {
  const projects = [
    {
      title: "Misc",
      description: "Other project.",
      category: "other",
      language: "HTML",
      repositoryUrl: "https://github.com/smallyunet/misc",
      siteUrl: "https://example.com/misc",
      updatedAt: "2026-01-01"
    },
    {
      title: "Parser",
      description: "Developer tool.",
      category: "developer-tools",
      language: "JavaScript",
      repositoryUrl: "https://github.com/smallyunet/parser",
      siteUrl: "https://example.com/parser",
      updatedAt: "2026-01-02"
    }
  ];
  const html = renderPage("{{FILTERS}}{{ALL_PROJECTS}}", projects, catalog, "2026-01-03");

  assert.ok(html.indexOf('data-category-heading="developer-tools"') < html.indexOf('data-category-heading="other"'));
  assert.match(html, /Developer Tools/);
  assert.match(html, /Parser/);
});
