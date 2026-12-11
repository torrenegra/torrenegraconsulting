/* Book a call form, on its own page (/book-a-call/, /es/agenda-una-llamada/).
   Submits to /api/book-a-call (same behaviour as the staffing sites). Without JavaScript the form posts normally. */
(function () {
  var d = document;
  var track = function (name, props) {
    try {
      if (window.plausible) window.plausible(name, { props: props });
      if (window.gtag) window.gtag('event', name, props);
      if (window.dataLayer) window.dataLayer.push(Object.assign({ event: name }, props));
    } catch (err) {}
  };

  d.querySelectorAll('[data-book-form]').forEach(function (form) {
    var box = form.closest('[data-book]'), done = box.querySelector('.bf-done'), err = form.querySelector('.bf-error'), btn = form.querySelector('button[type=submit]'), label = btn.textContent;
    form.addEventListener('submit', function (e) {
      if (!window.fetch) return; // very old browsers post the form normally
      e.preventDefault();
      var data = {}; new FormData(form).forEach(function (v, k) { data[k] = v; });
      data.page = location.pathname;
      err.hidden = true; btn.disabled = true; btn.textContent = form.dataset.sending;
      fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (res) {
          if (!res.ok) throw res;
          var first = String(data.name || '').trim().split(/\s+/)[0];
          box.querySelector('[data-bf-first]').textContent = first ? ', ' + first : '';
          form.hidden = true; done.hidden = false; done.focus();
          track('book-call-submitted', { page: location.pathname });
          if (window.gtag) try { window.gtag('event', 'generate_lead', { page: location.pathname }); } catch (x) {}
        })
        .catch(function (res) {
          var msgs = res && res.errors ? Object.keys(res.errors).map(function (k) { return res.errors[k]; }) : [];
          err.textContent = msgs[0] || (res && res.error) || form.dataset.error;
          err.hidden = false;
        })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });
})();
