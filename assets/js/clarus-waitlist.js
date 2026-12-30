/* /clarus: the Clarus Health waitlist page.
   1. The feature row's eased sideways scroll (unchanged from clarus-health/iphone.html).
   2. The pop-up: opens from "Join"; closes with the X, Esc or a click outside; keeps focus inside while open and
      gives it back to the button after. The form posts to /api/waitlist (worker/index.js, Cloudflare D1).
   The navbar fade comes from main.js and the cookie notice from consent.js, as on every page. */

// ── 1. Feature row: the Health Library's eased sideways scroll ──
document.querySelectorAll('.feature-scroll').forEach(function (row) {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  row.scrollLeft = 0;
  var target = 0;
  var current = 0;
  var animating = false;
  var ease = 0.08;

  function limit() { return row.scrollWidth - row.clientWidth; }

  function animate() {
    if (!animating) return;
    current += (target - current) * ease;
    if (Math.abs(target - current) < 0.5) {
      current = target;
      row.scrollLeft = current;
      animating = false;
      return;
    }
    row.scrollLeft = current;
    requestAnimationFrame(animate);
  }

  function glide() {
    if (reduceMotion) {
      row.scrollLeft = target;
      current = target;
      return;
    }
    if (!animating) {
      current = row.scrollLeft;
      animating = true;
      requestAnimationFrame(animate);
    }
  }

  row.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    var delta = e.deltaX;
    if (delta === 0) return;
    e.preventDefault();
    e.stopPropagation();
    target = Math.max(0, Math.min(limit(), target + delta * 1.5));
    glide();
  }, { passive: false });

  row.addEventListener('touchstart', function () { animating = false; }, { passive: true });

  row.addEventListener('scroll', function () {
    if (!animating) {
      target = row.scrollLeft;
      current = row.scrollLeft;
    }
  }, { passive: true });
});

// ── 2. The pop-up and the waitlist form ──
(function () {
  var overlay = document.getElementById('wl-modal');
  var openBtn = document.getElementById('wl-open');
  if (!overlay || !openBtn) return;
  var dialog = overlay.querySelector('.modal');
  var closeBtn = overlay.querySelector('.modal-close');
  var formView = overlay.querySelector('.wl-form-view');
  var doneView = overlay.querySelector('.modal-success');
  var doneTitle = doneView.querySelector('.modal-title');
  var form = overlay.querySelector('.wl-form');
  var input = document.getElementById('wl-email');
  var honeypot = form.querySelector('input[name="website"]');
  var submitBtn = form.querySelector('button[type="submit"]');
  var emailError = document.getElementById('wl-error');
  var sendError = document.getElementById('wl-send-error');
  var echo = overlay.querySelector('.wl-email-echo');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';
  var opener = null;
  var sending = false;

  function lenis() { return (typeof window.lenis === 'object' && window.lenis) || null; }
  function isOpen() { return overlay.classList.contains('active'); }
  // While the pop-up is open, everything behind it is inert: no clicks, no focus, hidden from screen readers
  function setInert(on) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === overlay || el.tagName === 'SCRIPT') return;
      if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function clearError() { form.classList.remove('is-error'); input.removeAttribute('aria-invalid'); }
  function showError() { form.classList.add('is-error'); input.setAttribute('aria-invalid', 'true'); }
  function clearSendError() { sendError.hidden = true; }
  function setSending(on) {
    sending = on;
    submitBtn.disabled = on;
    submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
  }
  function reset() {
    form.reset(); clearError(); clearSendError(); setSending(false);
    formView.hidden = false; doneView.classList.remove('active');
  }

  function open() {
    if (isOpen()) return;
    opener = document.activeElement;
    reset();
    overlay.classList.add('active');
    document.documentElement.classList.add('wl-locked');
    if (lenis()) lenis().stop();
    setInert(true);
    openBtn.setAttribute('aria-expanded', 'true');
    input.focus();
  }
  function close() {
    if (!isOpen()) return;
    overlay.classList.remove('active');
    document.documentElement.classList.remove('wl-locked');
    if (lenis()) lenis().start();
    setInert(false);
    openBtn.setAttribute('aria-expanded', 'false');
    (opener && opener !== document.body && opener.focus ? opener : openBtn).focus();
  }
  function joined(email) {
    echo.textContent = email;
    formView.hidden = true;
    doneView.classList.add('active');
    doneTitle.focus();
  }

  // The ad and link tags that brought the visitor, and the site that sent them (its domain only)
  function details() {
    var q = new URLSearchParams(location.search);
    var out = { page: location.pathname };
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      var v = q.get(k);
      if (v) out[k] = v.slice(0, 200);
    });
    try { if (document.referrer) out.referrer_host = new URL(document.referrer).hostname; } catch (e) {}
    return out;
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var items = Array.prototype.filter.call(dialog.querySelectorAll(FOCUSABLE), function (el) { return el.getClientRects().length > 0; });
    if (!items.length) { e.preventDefault(); return; }
    var i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === items.length - 1)) { e.preventDefault(); items[0].focus(); }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var v = (input.value || '').trim();
    if (!EMAIL.test(v)) { clearSendError(); showError(); input.focus(); return; }
    clearError(); clearSendError();
    var body = details();
    body.email = v;
    body.website = honeypot ? honeypot.value : '';
    setSending(true);
    fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store'
    }).then(function (res) {
      setSending(false);
      if (res.ok) {
        // Tells the Meta and Reddit pixels a sign-up happened, only if the visitor allowed marketing (consent.js). No email is sent.
        if (window.auraPixelSignup) window.auraPixelSignup();
        joined(v);
        return;
      }
      if (res.status === 400) { showError(); input.focus(); return; }
      sendError.hidden = false;
    }).catch(function () {
      setSending(false);
      sendError.hidden = false;
    });
  });
  input.addEventListener('input', function () {
    if (form.classList.contains('is-error') && EMAIL.test(input.value.trim())) clearError();
  });
})();
