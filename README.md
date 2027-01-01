# officefloor.net

The page people download Office Assistant from, at https://officefloor.net.

* `site/index.html` is the page. Its one button picks the person's system.
* `site/how-it-works/` is the architecture for technical people, reached from the For developers menu, so others are not overloaded. It sums up Office Assistant's `docs/architecture.md`, which holds it in full.
* `site/questions/` answers what people ask before they start, such as what happens if we stop, reached from Questions in the header of every page. It keeps the first page to drawing people in.
* `redirects.tsv` holds every page `officefloor.net` had while it was OfficeFloor's site, and where each is now, so old links still work.
* `scripts/build.py` builds both over a checkout of the `gh-pages` branch, which GitHub Pages serves from `docs/`.
* The Publish workflow, run by hand on `main`, publishes it. It stops if a download is missing. Until OfficeBootstrap's first release, the page was published by hand with `scripts/build.py <checkout> --unreleased`, which says the download is coming soon.

## docs-site

`docs-site/` builds the documentation sites of [OfficeBuild](https://build.officefloor.net), [OfficeCloud](https://cloud.officefloor.net) and [OfficeAuthentication](https://authentication.officefloor.net), so the three look and read as one. Each repository holds its own content, in its `site/`, and its Site workflow uses this as an action. Each page is also given as Markdown, with `AGENTS.md`, `llms.txt` and `llms-full.txt`, for an AI. A change here reaches each site when its Site workflow is next run.

To see one, with the repository beside this one and built: `(cd docs-site && pnpm install) && node docs-site/build.mjs ../OfficeBuild 1.0.0 /tmp/site`.

OfficeFloor's own site is https://framework.officefloor.net, published from [OfficeFloor](https://github.com/officefloor/OfficeFloor).
The plan is step 21 of [Office Assistant's lifecycle](https://github.com/officefloor/OfficeAssistant/blob/main/docs/lifecycle.md).

Licence: [Apache 2.0](LICENSE.txt).
