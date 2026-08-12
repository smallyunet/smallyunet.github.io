import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function hasNonLatinCopy(value = "") {
  return /[^\u0000-\u024f\u2000-\u206f]/u.test(value);
}

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function classifyProject(repo, catalog) {
  const override = catalog.projects?.[repo.name] ?? {};
  if (override.category) return override.category;

  const haystack = [repo.name, repo.description, repo.language, ...(repo.topics ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replaceAll("-", " ")
    .replaceAll("_", " ");

  for (const rule of catalog.classificationRules ?? []) {
    if (rule.keywords.some((keyword) => haystack.includes(keyword.toLowerCase()))) {
      return rule.category;
    }
  }

  return "other";
}

export function normalizeProject(repo, catalog) {
  const override = catalog.projects?.[repo.name] ?? {};
  const defaultDescription = `Explore the ${override.title ?? repo.name} project.`;
  const sourceDescription = override.description ?? repo.description ?? "";
  const description = sourceDescription && !hasNonLatinCopy(sourceDescription)
    ? sourceDescription
    : defaultDescription;
  const defaultPagesUrl = `https://${catalog.site.owner}.github.io/${encodeURIComponent(repo.name)}/`;

  return {
    name: repo.name,
    title: override.title ?? repo.name,
    description,
    category: classifyProject(repo, catalog),
    featured: Boolean(override.featured),
    order: Number.isFinite(override.order) ? override.order : 9999,
    siteUrl: validHttpUrl(override.url)
      ? override.url
      : validHttpUrl(repo.homepage)
        ? repo.homepage
        : defaultPagesUrl,
    repositoryUrl: repo.html_url ?? `https://github.com/${catalog.site.owner}/${repo.name}`,
    language: repo.language ?? "Project",
    topics: repo.topics ?? [],
    archived: Boolean(repo.archived),
    updatedAt: repo.pushed_at ?? repo.updated_at ?? null
  };
}

export function sortProjects(projects, catalog) {
  const categoryOrder = new Map(catalog.categories.map((category) => [category.id, category.order]));

  return [...projects].sort((a, b) => {
    if (a.featured !== b.featured) return Number(b.featured) - Number(a.featured);
    const categoryDelta = (categoryOrder.get(a.category) ?? 9999) - (categoryOrder.get(b.category) ?? 9999);
    if (categoryDelta) return categoryDelta;
    if (a.order !== b.order) return a.order - b.order;
    const updatedDelta = Date.parse(b.updatedAt ?? 0) - Date.parse(a.updatedAt ?? 0);
    return updatedDelta || a.title.localeCompare(b.title, "en");
  });
}

async function requestRepos(url, token) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "smallyunet-project-catalog"
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`GitHub API returned ${response.status} for ${url}`);
  }
  return response.json();
}

export async function fetchRepositories(owner, token = "") {
  const repositories = [];
  for (let page = 1; ; page += 1) {
    const url = `https://api.github.com/users/${encodeURIComponent(owner)}/repos?type=owner&sort=updated&per_page=100&page=${page}`;
    let batch;
    try {
      batch = await requestRepos(url, token);
    } catch (error) {
      if (!token) throw error;
      console.warn("Authenticated public listing failed; retrying without credentials.");
      batch = await requestRepos(url, "");
    }
    repositories.push(...batch);
    if (batch.length < 100) break;
  }
  return repositories;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(new Date(value));
}

function renderProject(project, categoryTitle, featured = false) {
  const updated = project.updatedAt ? formatDate(project.updatedAt) : "Date unavailable";
  return `
    <article class="project-card${featured ? " project-card--featured" : ""}" data-project data-category="${escapeHtml(project.category)}" data-search="${escapeHtml(`${project.title} ${project.description} ${categoryTitle} ${project.language}`.toLowerCase())}">
      <div class="project-card__meta">
        <span>${escapeHtml(categoryTitle)}</span>
        ${project.archived ? '<span class="status">Archived</span>' : `<span>${escapeHtml(project.language)}</span>`}
      </div>
      <div class="project-card__body">
        <h3>${escapeHtml(project.title)}</h3>
        <p>${escapeHtml(project.description)}</p>
      </div>
      <div class="project-card__footer">
        <span>Updated ${escapeHtml(updated)}</span>
        <div class="project-card__links">
          <a href="${escapeHtml(project.repositoryUrl)}">Source</a>
          <a class="project-link" href="${escapeHtml(project.siteUrl)}">Visit project</a>
        </div>
      </div>
    </article>`;
}

export function renderPage(template, projects, catalog, generatedAt) {
  const categoryById = new Map(catalog.categories.map((category) => [category.id, category]));
  const activeCategoryIds = new Set(projects.map((project) => project.category));
  const featuredProjects = projects.filter((project) => project.featured);
  const filters = [
    `<button class="filter is-active" type="button" data-filter="all" aria-pressed="true">All <span>${projects.length}</span></button>`,
    ...catalog.categories
      .filter((category) => activeCategoryIds.has(category.id))
      .map((category) => {
        const count = projects.filter((project) => project.category === category.id).length;
        return `<button class="filter" type="button" data-filter="${escapeHtml(category.id)}" aria-pressed="false">${escapeHtml(category.title)} <span>${count}</span></button>`;
      })
  ].join("\n");
  const render = (project, featured = false) => renderProject(
    project,
    categoryById.get(project.category)?.title ?? "Other",
    featured
  );

  return template
    .replaceAll("{{TITLE}}", escapeHtml(catalog.site.title))
    .replaceAll("{{EYEBROW}}", escapeHtml(catalog.site.eyebrow))
    .replaceAll("{{INTRO}}", escapeHtml(catalog.site.intro))
    .replaceAll("{{GITHUB_URL}}", escapeHtml(catalog.site.githubUrl))
    .replaceAll("{{PROJECT_COUNT}}", String(projects.length))
    .replaceAll("{{CATEGORY_COUNT}}", String(activeCategoryIds.size))
    .replace("{{FILTERS}}", filters)
    .replace("{{FEATURED_PROJECTS}}", featuredProjects.map((project) => render(project, true)).join("\n"))
    .replace("{{ALL_PROJECTS}}", projects.map((project) => render(project)).join("\n"))
    .replaceAll("{{GENERATED_DATE}}", escapeHtml(formatDate(generatedAt)));
}

function parseInputArgument(args) {
  const index = args.indexOf("--input");
  return index >= 0 ? args[index + 1] : null;
}

export async function generate({ inputPath = null, now = new Date().toISOString() } = {}) {
  const catalog = JSON.parse(await readFile(resolve(root, "data/catalog.json"), "utf8"));
  const repositories = inputPath
    ? JSON.parse(await readFile(resolve(root, inputPath), "utf8"))
    : await fetchRepositories(catalog.site.owner, process.env.GITHUB_TOKEN ?? "");

  const projects = sortProjects(
    repositories
      .filter((repo) => repo.has_pages)
      .filter((repo) => repo.name !== `${catalog.site.owner}.github.io`)
      .filter((repo) => catalog.site.includeArchived || !repo.archived)
      .filter((repo) => !catalog.projects?.[repo.name]?.hidden)
      .map((repo) => normalizeProject(repo, catalog)),
    catalog
  );

  const output = resolve(root, "dist");
  await mkdir(output, { recursive: true });
  const template = await readFile(resolve(root, "src/index.html"), "utf8");
  await Promise.all([
    writeFile(resolve(output, "index.html"), renderPage(template, projects, catalog, now)),
    writeFile(resolve(output, "projects.json"), `${JSON.stringify({ generatedAt: now, projects }, null, 2)}\n`),
    copyFile(resolve(root, "src/styles.css"), resolve(output, "styles.css")),
    copyFile(resolve(root, "src/app.js"), resolve(output, "app.js")),
    writeFile(resolve(output, ".nojekyll"), "")
  ]);

  console.log(`Generated ${projects.length} projects in dist/.`);
  return projects;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  generate({ inputPath: parseInputArgument(process.argv.slice(2)) }).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
