// Builds the static site into public/: one page per language (/ and /es/), plus CSS and JS. Visual style copied from torrenegra.com.
// The Book a call endpoint lives in api/book-a-call.js (Vercel Function) and is not part of this build.
import { mkdir, rm, writeFile, copyFile } from 'node:fs/promises';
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
      <div class="bf-field bf-source"><label class="sc" for="${id}-source">${esc(f.source)} <span class="opt">(${esc(f.optional)})</span></label><input id="${id}-source" name="source" type="text" maxlength="300"></div>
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
<meta name="theme-color" content="#000000">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/styles.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#main">${t.lang === 'es' ? 'ir al contenido' : 'skip to content'}</a>
<main class="container" id="main">
  <header class="hero">
    <div class="topbar">
      <div class="bio-text">
        <h1>${esc(t.title)}</h1>
        <p class="tagline">${esc(t.headline)}</p>
      </div>
      <nav class="lang-toggle" aria-label="${t.lang === 'es' ? 'idioma' : 'language'}">
        <a class="lang-btn${t.lang === 'en' ? ' active' : ''}" href="/" hreflang="en" lang="en"${t.lang === 'en' ? ' aria-current="page"' : ''}>EN</a>
        <a class="lang-btn${t.lang === 'es' ? ' active' : ''}" href="/es/" hreflang="es" lang="es"${t.lang === 'es' ? ' aria-current="page"' : ''}>ES</a>
      </nav>
    </div>
    <a class="btn" href="#book" data-track="book-call" data-place="hero">${esc(t.cta)}</a>
  </header>

  <section class="essay" aria-label="${esc(t.headline)}">
${t.body.map((p) => `    <p>${esc(p)}</p>`).join('\n')}
  </section>

  <section class="book-section" id="book" aria-labelledby="book-title">
    <h2 id="book-title">${esc(t.form.heading)}</h2>
    ${bookForm(t, 'bf')}
  </section>

  <footer class="site-footer">
    <p>&copy; ${new Date().getFullYear()} ${esc(t.footer)} &middot; <a href="https://torrenegra.com" ${t.lang === 'es' ? 'lang="en"' : ''}>Alexander Torrenegra</a></p>
  </footer>
</main>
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
await writeFile(`${OUT}/index.html`, page(content.en));
await writeFile(`${OUT}/es/index.html`, page(content.es));
for (const f of ['styles.css', 'site.js', 'favicon.svg', 'robots.txt']) await copyFile(`src/${f}`, `${OUT}/${f}`);
await writeFile(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['/', '/es/'].map((p) => `  <url><loc>${SITE_URL}${p}</loc><xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/"/><xhtml:link rel="alternate" hreflang="es" href="${SITE_URL}/es/"/></url>`).join('\n')}
</urlset>
`);
console.log('Built public/ (en, es)');
