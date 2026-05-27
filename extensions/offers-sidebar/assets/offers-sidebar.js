/**
 * Offers Sidebar — JavaScript Asset
 * File: extensions/offers-sidebar/assets/offers-sidebar.js
 */

(function () {
  'use strict';

  var cfg = window.__OB_CONFIG__;
  if (!cfg) return;

  /* ── Apply CSS variables ── */
  var root = document.documentElement;
  root.style.setProperty('--ob-btn-bg', cfg.buttonBg);
  root.style.setProperty('--ob-btn-color', cfg.buttonColor);
  root.style.setProperty('--ob-btn-radius', cfg.buttonRadius + 'px');

  /* ── SVG Icons ── */
  var ICON_STAR =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M12 2L14.9 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
    '</svg>';

  var ICON_CHEVRON =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  var ICON_ARROW =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M6 4L10 8L6 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  /* ── Escape HTML ── */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── Build offer item HTML ── */
  function buildItem(item, index) {
    var thumbHTML = item.img
      ? '<img src="' + item.img + '" alt="" loading="lazy" width="56" height="56">'
      : '<span class="ob-item__thumb-icon">' + ICON_STAR + '</span>';

    var hasDesc = item.desc && item.desc.trim().length > 0;
    var hasLink = item.link && item.link.trim().length > 0;

    if (hasLink) {
      return (
        '<li class="ob-item">' +
        '<a class="ob-item__row" href="' + item.link + '">' +
        '<span class="ob-item__thumb">' + thumbHTML + '</span>' +
        '<span class="ob-item__label">' + escapeHtml(item.label) + '</span>' +
        '<span class="ob-item__icon">' + ICON_ARROW + '</span>' +
        '</a>' +
        '</li>'
      );
    }

    if (hasDesc) {
      return (
        '<li class="ob-item" id="ob-item-' + index + '">' +
        '<button class="ob-item__row" aria-expanded="false" aria-controls="ob-body-' + index + '" data-ob-index="' + index + '">' +
        '<span class="ob-item__thumb">' + thumbHTML + '</span>' +
        '<span class="ob-item__label">' + escapeHtml(item.label) + '</span>' +
        '<span class="ob-item__icon">' + ICON_CHEVRON + '</span>' +
        '</button>' +
        '<div class="ob-item__body" id="ob-body-' + index + '" role="region">' +
        '<div class="ob-item__body-inner"><p>' + escapeHtml(item.desc) + '</p></div>' +
        '</div>' +
        '</li>'
      );
    }

    return (
      '<li class="ob-item">' +
      '<div class="ob-item__row">' +
      '<span class="ob-item__thumb">' + thumbHTML + '</span>' +
      '<span class="ob-item__label">' + escapeHtml(item.label) + '</span>' +
      '</div>' +
      '</li>'
    );
  }

  /* ── Populate offer list ── */
  function populateList() {
    var list = document.getElementById('ob-list');
    if (!list || !cfg.items || !cfg.items.length) return;
    var html = '';
    cfg.items.forEach(function (item, i) {
      if (item.label) html += buildItem(item, i);
    });
    list.innerHTML = html;

    list.querySelectorAll('[data-ob-index]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleItem(parseInt(btn.getAttribute('data-ob-index'), 10));
      });
    });
  }

  /* ── Toggle expandable item ── */
  function toggleItem(index) {
    var item = document.getElementById('ob-item-' + index);
    if (!item) return;
    var isOpen = item.classList.toggle('is-open');
    var btn = item.querySelector('.ob-item__row');
    if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

 /* ── Mount trigger button into header ── */
  function mountTrigger() {
    // Button is hardcoded in header.liquid (design-6)
    // Wiring is handled by notus-custom.js initOffersTrigger()
  }

  /* ── Open ── */
  function obOpen() {
    var overlay = document.getElementById('ob-overlay');
    var drawer  = document.getElementById('ob-drawer');
    var trigger = document.getElementById('ob-trigger');
    if (!overlay) return;
    overlay.classList.add('is-open');
    document.body.classList.add('ob-locked');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    setTimeout(function () { if (drawer) drawer.focus(); }, 340);
  }

  /* ── Close ── */
  function obClose() {
    var overlay = document.getElementById('ob-overlay');
    var trigger = document.getElementById('ob-trigger');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    document.body.classList.remove('ob-locked');
    if (trigger) { trigger.setAttribute('aria-expanded', 'false'); trigger.focus(); }
  }

  /* ── Keyboard: Escape + focus trap ── */
  document.addEventListener('keydown', function (e) {
    var overlay = document.getElementById('ob-overlay');
    if (!overlay || !overlay.classList.contains('is-open')) return;

    if (e.key === 'Escape') { obClose(); return; }

    if (e.key === 'Tab') {
      var drawer = document.getElementById('ob-drawer');
      if (!drawer) return;
      var focusable = Array.from(drawer.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ));
      if (!focusable.length) return;
      var first = focusable[0];
      var last  = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  });

  /* ── Init ── */
  function init() {
    populateList();
    mountTrigger();

    var trigger = document.getElementById('ob-trigger');
    if (trigger) trigger.addEventListener('click', obOpen);

    var closeBtn = document.querySelector('.ob-close');
    if (closeBtn) closeBtn.addEventListener('click', obClose);

    var backdrop = document.querySelector('.ob-backdrop');
    if (backdrop) backdrop.addEventListener('click', obClose);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();