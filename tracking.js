/*
 * Medição da landing page (Meta Pixel + GA4) e repasse de UTMs para o app.
 * Os IDs ficam em window.CF_TRACKING, no <head> de cada página.
 * Sem IDs preenchidos, nenhum script de terceiros é carregado (use isso se o Pixel/GA4
 * já estiverem configurados no GTM, para não contar duas vezes).
 * Os eventos de clique sempre são enviados ao dataLayer.
 */
(function () {
  'use strict';

  var cfg = window.CF_TRACKING || {};
  var APP_HOST = 'chatflow.pontoagio.com.br';
  var CHECKOUT_HOST = 'buy.stripe.com';
  var PASS_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'];

  // Meta Pixel
  if (cfg.metaPixelId) {
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', cfg.metaPixelId);
    window.fbq('track', 'PageView');
  }

  // GA4
  if (cfg.ga4Id) {
    var gs = document.createElement('script');
    gs.async = true;
    gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga4Id);
    document.head.appendChild(gs);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', cfg.ga4Id);
  }

  function track(metaEvent, gaEvent, params) {
    // Sempre vai para o dataLayer: o GTM (GTM-W8LLXKQW, injetado pelo Cloudflare) pode usar
    // esses eventos como acionadores personalizados sem depender dos IDs abaixo.
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: gaEvent }, params || {}));
    if (window.fbq && metaEvent) window.fbq('track', metaEvent, params || {});
    if (window.gtag && gaEvent) window.gtag('event', gaEvent, params || {});
  }

  // Repassa UTMs/fbclid/gclid da página para todos os links do app
  var current = new URLSearchParams(window.location.search);
  var carry = [];
  PASS_PARAMS.forEach(function (key) {
    var value = current.get(key);
    if (value) carry.push([key, value]);
  });

  function appLinks() {
    return Array.prototype.filter.call(document.querySelectorAll('a[href]'), function (a) {
      return a.hostname === APP_HOST || a.hostname === CHECKOUT_HOST;
    });
  }

  function decorate() {
    if (!carry.length) return;
    appLinks().forEach(function (a) {
      var url = new URL(a.href);
      carry.forEach(function (pair) {
        if (!url.searchParams.has(pair[0])) url.searchParams.set(pair[0], pair[1]);
      });
      a.href = url.toString();
    });
  }

  // Eventos de clique: cadastro (Lead), checkout direto (InitiateCheckout) e chat de exemplo (ViewContent).
  // O link de suporte (data-track="suporte") não conta como conversão.
  document.addEventListener('click', function (event) {
    var a = event.target.closest && event.target.closest('a[href]');
    if (!a || (a.hostname !== APP_HOST && a.hostname !== CHECKOUT_HOST)) return;
    var section = a.closest('section, header, footer, .mobile-sticky-bar');
    var location = a.id || (section && section.id) || 'sem-id';
    if (a.hostname === CHECKOUT_HOST) {
      track('InitiateCheckout', 'begin_checkout', { cta_local: location });
    } else if (a.dataset.track === 'suporte') {
      track(null, 'contato_suporte', { cta_local: location });
    } else if (a.pathname.indexOf('/chat/') === 0) {
      track('ViewContent', 'cta_chat_exemplo', { cta_local: location });
    } else {
      track('Lead', 'cta_criar_fluxo', { cta_local: location });
    }
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', decorate);
  } else {
    decorate();
  }
})();
