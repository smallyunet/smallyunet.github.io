const cards = [...document.querySelectorAll("[data-project]")].filter(
  (card) => card.closest("#project-grid")
);
const filters = [...document.querySelectorAll("[data-filter]")];
const categoryHeadings = [...document.querySelectorAll("[data-category-heading]")];
const search = document.querySelector("#project-search");
const summary = document.querySelector("#results-summary");
const emptyState = document.querySelector("#empty-state");
const clearButton = document.querySelector("#clear-filters");
let activeFilter = "all";

function updateProjects() {
  const query = search.value.trim().toLowerCase();
  let visible = 0;

  for (const card of cards) {
    const matchesCategory = activeFilter === "all" || card.dataset.category === activeFilter;
    const matchesSearch = !query || card.dataset.search.includes(query);
    const show = matchesCategory && matchesSearch;
    card.hidden = !show;
    if (show) visible += 1;
  }

  for (const heading of categoryHeadings) {
    const categoryHasResults = cards.some(
      (card) => card.dataset.category === heading.dataset.categoryHeading && !card.hidden
    );
    heading.hidden = activeFilter !== "all" || !categoryHasResults;
  }

  summary.textContent = `Showing ${visible} ${visible === 1 ? "project" : "projects"}`;
  emptyState.hidden = visible !== 0;
}

for (const filter of filters) {
  filter.addEventListener("click", () => {
    activeFilter = filter.dataset.filter;
    for (const button of filters) {
      const active = button === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    updateProjects();
  });
}

search.addEventListener("input", updateProjects);
clearButton.addEventListener("click", () => {
  activeFilter = "all";
  search.value = "";
  for (const button of filters) {
    const active = button.dataset.filter === "all";
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  updateProjects();
  search.focus();
});
