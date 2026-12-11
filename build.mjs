// Builds the static site into public/: one page per language (/ and /es/), plus CSS, JS and fonts.
// The Book a call endpoint lives in api/book-a-call.js (Vercel Function) and is not part of this build.
import { mkdir, rm, writeFile, copyFile, readdir } from 'node:fs/promises';
import { content, SITE_URL } from './src/content.mjs';

const OUT = 'public';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function bookForm(t, id) {
  const f = t.form;
  return `<div class="book" data-book>
  <form class="book-form" action="/api/book-a-call" method="post" data-book-form data-sending="${esc(f.sending)}" data-error="${esc(f.networkError)}">
    <div class="bf-fields">
      <div class="bf-field bf-name"><label class="sc" for="${id}-name">${esc(f.name)}</label><input id="${id}-name" name="name" type="text" autocomplete="name" maxlength="120" required></div>
      <div class="bf-field bf-email"><label class="sc" for="${id}-email">${esc(f.email)}</label><input id="${id}-email" name="email" type="email" autocomplete="email" maxlength="200" required></div>
      <div class="bf-field bf-phone"><label class="sc" for="${id}-phone">${esc(f.phone)}</label><input id="${id}-phone" name="phone" type="tel" autocomplete="tel" maxlength="40" required></div>
      <div class="bf-field bf-needs"><label class="sc" for="${id}-needs">${esc(f.needs)}</label><textarea id="${id}-needs" name="needs" rows="4" maxlength="4000" placeholder="${esc(f.needsPlaceholder)}" required></textarea></div>
      <div class="bf-field bf-source"><label class="sc" for="${id}-source">${esc(f.source)} <span class="opt">${esc(f.optional)}</span></label><input id="${id}-source" name="source" type="text" maxlength="300"></div>
    </div>
    <div class="bf-hp" aria-hidden="true"><label for="${id}-website">${esc(f.honeypot)}</label><input id="${id}-website" name="company_website" type="text" tabindex="-1" autocomplete="off"></div>
    <input type="hidden" name="page" value="${esc(t.path)}">
    <input type="hidden" name="lang" value="${t.lang}">
    <p class="bf-error" role="alert" hidden></p>
    <div class="bf-submit"><button class="btn" type="submit">${esc(f.submit)}</button></div>
  </form>
  <div class="bf-done" role="status" tabindex="-1" hidden>
    <p class="sc eyebrow">${esc(f.doneEyebrow)}</p>
    <h3>${esc(f.doneTitle)}<span data-bf-first></span>. <em>${esc(f.doneTitleEm)}</em></h3>
    <p>${esc(f.doneText)}</p>
  </div>
</div>`;
}

function page(t) {
  const other = t.lang === 'en' ? content.es : content.en;
  const url = SITE_URL + t.path;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': SITE_URL + '/#org', name: 'Torrenegra Consulting', url: SITE_URL + '/', parentOrganization: { '@type': 'Organization', name: 'Torre', url: 'https://torre.ai' } },
      { '@type': 'WebPage', '@id': url + '#page', url, name: `${t.title} | ${t.headline}`, description: t.description, inLanguage: t.lang, isPartOf: { '@type': 'WebSite', name: 'Torrenegra Consulting', url: SITE_URL + '/' }, about: { '@id': SITE_URL + '/#org' } },
    ],
  };
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)} | ${esc(t.headline)}</title>
<meta name="description" content="${esc(t.description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE_URL}/">
<link rel="alternate" hreflang="es" href="${SITE_URL}/es/">
<link rel="alternate" hreflang="x-default" href="${SITE_URL}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Torrenegra Consulting">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:locale:alternate" content="${other.locale}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#f4f2ec">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/spectral-300-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/spectral-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#main">${t.lang === 'es' ? 'Ir al contenido' : 'Skip to content'}</a>
<header class="nav">
  <div class="wrap">
    <a class="brand" href="${t.path}">Torrenegra <i>Consulting</i></a>
    <a class="lang sc" href="${other.path}" hreflang="${other.lang}" lang="${other.lang}" title="${esc(t.switchTitle)}">${esc(t.switchLabel)}</a>
    <a class="btn btn-sm" href="#book" data-track="book-call" data-place="nav">${esc(t.cta)}</a>
  </div>
</header>
<main id="main">
  <section class="hero">
    <div class="wrap">
      <p class="sc eyebrow">${esc(t.title)}</p>
      <h1>${esc(t.headline)}</h1>
      <a class="btn btn-lg" href="#book" data-track="book-call" data-place="hero">${esc(t.cta)}</a>
    </div>
  </section>
  <section class="essay">
    <div class="wrap">
      <div class="prose">
${t.body.map((p) => `        <p>${esc(p)}</p>`).join('\n')}
      </div>
    </div>
  </section>
  <section class="book-section" id="book">
    <div class="wrap">
      <div class="book-plate">
        <h2>${esc(t.form.heading)}</h2>
        ${bookForm(t, 'bf')}
      </div>
    </div>
  </section>
</main>
<footer class="foot">
  <div class="wrap">
    <span>© ${new Date().getFullYear()} ${esc(t.footer)}</span>
    <a href="${other.path}" hreflang="${other.lang}" lang="${other.lang}">${esc(t.switchLabel)}</a>
  </div>
</footer>
<dialog class="book-dialog" id="book-dialog" aria-label="${esc(t.cta)}">
  <button class="bd-close" type="button" data-book-close aria-label="${esc(t.form.close)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
  <h2 class="bd-title">${esc(t.form.heading)}</h2>
  ${bookForm(t, 'bd')}
</dialog>
<script src="/site.js" defer></script>
</body>
</html>
`;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(`${OUT}/es`, { recursive: true });
await mkdir(`${OUT}/fonts`, { recursive: true });
await writeFile(`${OUT}/index.html`, page(content.en));
await writeFile(`${OUT}/es/index.html`, page(content.es));
for (const f of ['styles.css', 'site.js', 'favicon.svg', 'robots.txt']) await copyFile(`src/${f}`, `${OUT}/${f}`);
for (const f of await readdir('src/fonts')) await copyFile(`src/fonts/${f}`, `${OUT}/fonts/${f}`);
await writeFile(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['/', '/es/'].map((p) => `  <url><loc>${SITE_URL}${p}</loc><xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/"/><xhtml:link rel="alternate" hreflang="es" href="${SITE_URL}/es/"/></url>`).join('\n')}
</urlset>
`);
console.log('Built public/ (en, es)');
