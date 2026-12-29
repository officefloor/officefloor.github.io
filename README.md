# officefloor.net

The page people download Office Assistant from, at https://officefloor.net.

* `site/index.html` is the page. Its one button picks the person's system.
* `site/how-it-works/` is the architecture for technical people, reached from the For developers menu, so others are not overloaded. It sums up Office Assistant's `docs/architecture.md`, which holds it in full.
* `redirects.tsv` holds every page `officefloor.net` had while it was OfficeFloor's site, and where each is now, so old links still work.
* `scripts/build.py` builds both over a checkout of the `gh-pages` branch, which GitHub Pages serves from `docs/`.
* The Publish workflow, run by hand on `main`, publishes it. It stops if a download is missing.

OfficeFloor's own site is https://framework.officefloor.net, published from [OfficeFloor](https://github.com/officefloor/OfficeFloor).
The plan is step 21 of [Office Assistant's lifecycle](https://github.com/officefloor/OfficeAssistant/blob/main/docs/lifecycle.md).

Licence: [Apache 2.0](LICENSE.txt).
