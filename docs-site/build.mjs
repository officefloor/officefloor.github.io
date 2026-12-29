#!/usr/bin/env node
/*
 * Builds a repository's documentation site: pages for people, and the same
 * Markdown for their AI.
 *
 *   node docs-site/build.mjs <repository> <version> <folder to write> [--unreleased]
 *
 * --unreleased says on every page that the first release is on its way.
 *
 * The repository's site/site.json names its pages. Each is a Markdown file, or
 * a component, whose page is the guide it carries for the AI, with its code
 * from tested examples, so what is published is what is released. Every page
 * is written as <page>/index.html and <page>.md. llms.txt lists the pages,
 * llms-full.txt holds them all, and files in site/ are copied as they are.
 *
 * In Markdown, {{version}} is the version, and a line %{snippet|file=<file>}
 * shows a file of the repository.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';

const [repository, version, out, flag] = process.argv.slice(2);
const unreleased = flag === '--unreleased';
if (!repository || !/^\d+\.\d+\.\d+$/.test(version ?? '') || !out) {
	console.error('Usage: build.mjs <repository> <version, such as 1.0.0> <folder to write> [--unreleased]');
	process.exit(1);
}
const here = dirname(fileURLToPath(import.meta.url));
const site = JSON.parse(readFileSync(join(repository, 'site/site.json'), 'utf8'));
const SITES = [
	['OfficeBuild', 'https://build.officefloor.net', 'Make, run, test and deploy an application, by hand or by an AI. Start here'],
	['OfficeCloud', 'https://cloud.officefloor.net', 'The components: database, key value store, files, email, sign in and hosting'],
	['OfficeAuthentication', 'https://authentication.officefloor.net', 'Each way of signing in: a password, Google, Facebook and others'],
	['OfficeFloor', 'https://framework.officefloor.net', 'The Java framework the back end is written in'],
	// Until officefloor.net is swapped. Then https://officefloor.net/how-it-works/
	['How it works', 'https://github.com/officefloor/OfficeAssistant/blob/main/docs/architecture.md', 'How all of it hangs together']
];
const NOTICE = `The first release, ${version}, is on its way. Until it is on Maven Central, build it from its <a href="${site.repository}">source</a>.`;
const others = SITES.filter(([name]) => name !== site.name);

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cell = (text) => text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

/** Reads a Markdown file, filling in the version and the files it shows. */
function markdown(file) {
	return readFileSync(join(repository, file), 'utf8')
		.replaceAll('{{version}}', version)
		.replace(/^%\{snippet\|file=(.+)\}$/gm, (_, shown) =>
			'```' + extname(shown).slice(1) + '\n' + readFileSync(join(repository, shown), 'utf8').trimEnd() + '\n```');
}

function componentPage(module) {
	const folder = 'target/classes/META-INF/officecloud';
	const described = join(repository, module, folder, 'description.json');
	if (!existsSync(described)) {
		throw new Error(`${described} is missing. Build the repository first`);
	}
	const facts = JSON.parse(readFileSync(described, 'utf8'));
	let guide = markdown(join(module, folder, facts.guide)).trimEnd();
	if (/^%\{/m.test(guide)) {
		throw new Error(`${module}'s guide still names a snippet. Build the repository first`);
	}
	if (facts.configuration?.length) {
		guide += '\n\n## Configuration\n\n| Property | Is |\n| --- | --- |\n'
			+ facts.configuration.map((each) => `| \`${each.property}\` | ${cell(each.description)} |`).join('\n');
	}
	const note = `> **When to use it.** ${facts.useWhen}\n>\n> This is the guide an AI reads of \`${facts.name}\` through OfficeBuild's MCP server, so it speaks to the AI. The person is whoever the application is for.`;
	return { path: facts.name, summary: facts.summary, markdown: guide.replace(/^(# .*)$/m, `$1\n\n${note}`) };
}

/** The goals of a Maven plugin, as its own descriptor says them. */
function goalsPage(page) {
	const xml = readFileSync(join(repository, page.goals), 'utf8');
	const text = (from, tag) => (from.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '')
		.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
		.replace(/<\/?code>/g, '`').replace(/<[^>]*>/g, ' ').replace(/\{@code ([^}]*)\}/g, '`$1`').replace(/\{@link #?([^}]*)\}/g, '`$1`')
		.replace(/\s+/g, ' ').trim();
	const goals = xml.split('<mojo>').slice(1).map((mojo) => {
		const parameters = mojo.split('<parameter>').slice(1)
			.map((each) => ({ name: text(each, 'name'), description: text(each, 'description'), editable: text(each, 'editable') }));
		const properties = Object.fromEntries([...(mojo.match(/<configuration>[\s\S]*?<\/configuration>/)?.[0] ?? '')
			.matchAll(/<(\w+)[^>]*?>\$\{([^}]+)\}<\/\1>/g)].map(([, name, property]) => [name, property]));
		return { goal: text(mojo.split('<parameters>')[0], 'goal'), description: text(mojo.split('<parameters>')[0], 'description'),
			parameters: parameters.filter((each) => each.editable !== 'false' && /^officebuild\./.test(properties[each.name] ?? ''))
				.map((each) => ({ ...each, property: properties[each.name] })) };
	}).sort((one, two) => one.goal.localeCompare(two.goal));
	return { path: page.path, summary: page.summary, markdown: markdown(page.source).trimEnd() + '\n\n' + goals.map((each) =>
		`## officebuild:${each.goal}\n\n${each.description}` + (each.parameters.length
			? '\n\n| Property | Is |\n| --- | --- |\n' + each.parameters.map((one) => `| \`${one.property}\` | ${cell(one.description)} |`).join('\n') : '')).join('\n\n') };
}

const sections = site.sections.map((section) => ({
	title: section.title,
	pages: section.pages.map((page) => {
		const made = page.component ? componentPage(page.component) : page.goals ? goalsPage(page)
			: { path: page.path, summary: page.summary, markdown: markdown(page.source) };
		const title = made.markdown.match(/^# (.*)$/m)?.[1];
		if (!title) {
			throw new Error(`${made.path} has no heading`);
		}
		return { ...made, title };
	})
}));
const pages = sections.flatMap((section) => section.pages);

const marked = new Marked({
	gfm: true,
	renderer: {
		// What is not code but looks like HTML, such as <name>, is shown as it is written
		html: ({ text }) => escape(text),
		heading({ tokens, depth, text }) {
			return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
		},
		table(token) {
			const row = (cells, tag) => `<tr>${cells.map((each) => `<${tag}>${this.parser.parseInline(each.tokens)}</${tag}>`).join('')}</tr>\n`;
			return `<div class="wide" tabindex="0"><table><thead>${row(token.header, 'th')}</thead><tbody>${token.rows.map((each) => row(each, 'td')).join('')}</tbody></table></div>\n`;
		}
	}
});

function frame({ title, description, path, body }) {
	const nav = others.map(([name, address]) => `<a href="${address}">${name}</a>`).join('\n\t\t\t');
	return `<!doctype html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${escape(title)}</title>
	<meta name="description" content="${escape(description)}">
	<link rel="canonical" href="${site.address}/${path}">
	<link rel="icon" href="/logo.svg" type="image/svg+xml">
	<link rel="stylesheet" href="/docs.css">
</head>
<body>
<header>
	<div class="inner">
		<a class="home" href="/"><img src="/logo.svg" alt="">${site.name}</a>
		<nav aria-label="Sites">
			${nav}
			<a href="${site.repository}">Source</a>
		</nav>
	</div>
</header>
${unreleased ? `<p class="notice"><span class="inner">${NOTICE}</span></p>` : ''}
${body}
<footer><div class="inner">${site.name} is open source, under the <a href="${site.repository}/blob/main/LICENSE.txt">Apache 2.0 licence</a>. For an AI: <a href="/llms.txt">llms.txt</a> and <a href="/AGENTS.md">AGENTS.md</a>.</div></footer>
</body>
</html>
`;
}

const list = (current) => sections.map((section) => `<h2>${escape(section.title)}</h2>
<ul>
${section.pages.map((page) => `<li><a href="/${page.path}/"${page === current ? ' aria-current="page"' : ''}>${escape(page.title)}</a></li>`).join('\n')}
</ul>`).join('\n');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const file of ['docs.css', 'logo.svg']) {
	cpSync(join(here, file), join(out, file));
}
writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(join(out, 'CNAME'), new URL(site.address).host + '\n');
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.address}/sitemap.xml\n`);

for (const page of pages) {
	mkdirSync(join(out, page.path), { recursive: true });
	writeFileSync(join(out, `${page.path}.md`), page.markdown.trimEnd() + '\n');
	writeFileSync(join(out, page.path, 'index.html'), frame({
		title: `${page.title}: ${site.name}`, description: page.summary, path: `${page.path}/`,
		body: `<div class="inner page">
<nav class="pages" aria-label="Pages">
${list(page)}
</nav>
<main>
${marked.parse(page.markdown)}
<p class="as">This page as <a href="/${page.path}.md">Markdown</a>, for an AI.</p>
</main>
</div>`
	}));
}

writeFileSync(join(out, 'index.html'), frame({
	title: site.name, description: site.description, path: '',
	body: `<main>
	<section class="top"><div class="inner">
		<h1>${escape(site.title)}</h1>
		<p>${escape(site.description)}</p>
	</div></section>
	<div class="inner lists">
${sections.map((section) => `<section>
<h2>${escape(section.title)}</h2>
<ul class="plain">
${section.pages.map((page) => `<li><a href="/${page.path}/">${escape(page.title)}</a><span>${escape(page.summary)}</span></li>`).join('\n')}
</ul>
</section>`).join('\n')}
<section>
<h2>With it</h2>
<ul class="plain">
${others.map(([name, address, about]) => `<li><a href="${address}">${name}</a><span>${about}</span></li>`).join('\n')}
</ul>
</section>
	</div>
</main>`
}));

const agents = markdown('site/AGENTS.md').trimEnd();
writeFileSync(join(out, 'AGENTS.md'), agents + '\n');
writeFileSync(join(out, 'llms.txt'), `# ${site.name}\n\n> ${site.description}\n\n${unreleased ? `Not yet released: ${version} is on its way to Maven Central. Until then, build it from ${site.repository}.\n\n` : ''}Read [AGENTS.md](${site.address}/AGENTS.md) first. Everything here in one file: [llms-full.txt](${site.address}/llms-full.txt).\n\n`
	+ sections.map((section) => `## ${section.title}\n\n` + section.pages.map((page) => `- [${page.title}](${site.address}/${page.path}.md): ${page.summary}`).join('\n')).join('\n\n')
	+ '\n\n## Related sites\n\n' + others.map(([name, address, about]) => `- [${name}](${address}${name === 'How it works' ? '' : '/llms.txt'}): ${about}`).join('\n') + '\n');
writeFileSync(join(out, 'llms-full.txt'), [`# ${site.name} ${version}: everything\n\n${agents.replace(/^# /m, '## ')}`,
	...pages.map((page) => `<!-- ${site.address}/${page.path}/ -->\n\n${page.markdown.trimEnd()}`)].join('\n\n---\n\n') + '\n');
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...pages.map((page) => page.path + '/')].map((path) => `\t<url><loc>${site.address}/${path}</loc></url>`).join('\n')}\n</urlset>\n`);

// The repository's own files last, so it may replace any, such as its first page
cpSync(join(repository, 'site'), out, { recursive: true, filter: (from) => !/site\.json$|\.md$/.test(from) });

// The repository's own first page may say something only until the first release
if (!unreleased) {
	const first = join(out, 'index.html');
	writeFileSync(first, readFileSync(first, 'utf8').replace(/\s*<!-- unreleased -->[\s\S]*?<!-- \/unreleased -->/g, ''));
}

// Every link within the site must lead somewhere
const broken = [];
for (const page of ['', ...pages.map((each) => each.path)]) {
	for (const [, link] of readFileSync(join(out, page, 'index.html'), 'utf8').matchAll(/(?:href|src)="([^"]+)"/g)) {
		if (/^(https?:|mailto:|data:)/.test(link)) continue;
		const target = new URL(link, `https://site/${page ? page + '/' : ''}`);
		const file = join(out, target.pathname, target.pathname.endsWith('/') ? 'index.html' : '');
		if (!existsSync(file) || (target.hash && !readFileSync(file, 'utf8').includes(`id="${target.hash.slice(1)}"`))) {
			broken.push(`/${page}: ${link}`);
		}
	}
}
if (broken.length) {
	throw new Error('Links that lead nowhere:\n' + broken.join('\n'));
}
console.log(`${site.name} ${version}: ${pages.length} pages in ${resolve(out)}`);
