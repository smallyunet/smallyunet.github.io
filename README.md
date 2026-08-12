# Smallyu Projects

An automatically maintained, English-language directory of public GitHub Pages sites owned by [`smallyunet`](https://github.com/smallyunet).

## How it works

The deployment workflow runs every day at 19:17 UTC and can also be started manually. It fetches all public repositories, keeps those with GitHub Pages enabled, applies the catalog rules, generates a static site in `dist/`, and deploys that artifact to GitHub Pages. Visitors never call the GitHub API.

## Customize categories and ordering

Edit [`data/catalog.json`](data/catalog.json):

- `categories` controls category names and display order.
- `classificationRules` provides automatic keyword-based classification.
- `projects` overrides a specific repository's category, title, description, URL, featured state, order, or visibility.
- Set `hidden: true` on a project override to omit it.

Ordering is stable: featured projects first, then category order, manual project order, most recently pushed, and finally title.

## Local checks

```sh
npm test
npm run build:fixture
```

Run `npm run build` to collect live public repository data. No dependency installation is required.

## First deployment

Create the repository as `smallyunet/smallyunet.github.io`, push this project to its `main` branch, then choose **GitHub Actions** under **Settings → Pages → Build and deployment → Source**. Run the workflow manually if you do not want to wait for the next scheduled refresh.
