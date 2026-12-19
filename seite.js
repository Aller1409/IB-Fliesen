(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const menu = $('.nav-pop');
  function closeMenu() { menu.open = false; }
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) closeMenu();
    if (event.target.closest('a[href="#impressum"], a[href="#datenschutz"]')) {
      $(event.target.closest('a').hash).open = true;
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      closeMenu();
      $('summary', menu).focus();
    }
  });
  document.addEventListener('focusin', e => { if (!menu.contains(e.target)) closeMenu(); });
  function followLink() {
    const hash = location.hash;
    if (['#impressum','#datenschutz'].includes(hash)) {
      $(hash).open = true;
      $(hash).scrollIntoView();
    }
    const aliases = { '#projektplaner':'#anfrage', '#inspiration':'#galerie', '#ergebnisse':'#vergleich', '#top':'#start', '#contact-form':'#anfrage' };
    if (Object.hasOwn(aliases, hash)) $(aliases[hash])?.scrollIntoView();
    $$('.main-nav a').forEach(a => a.classList.toggle('active', a.hash === hash));
  }
  window.addEventListener('hashchange', followLink);
  followLink();

  const form = $('#projekt');
  if (!form) return;
  const quote = $('#anfrage');
  const progress = $('.progress', form);
  const steps = $$('.step', form);
  const back = $('.back', form);
  const advance = $('.advance', form);
  const receipt = $('.receipt');
  const serviceError = $('#dienstfehler');
  const sendError = $('.send-error');
  const serviceInputs = $$('.choice input');
  const phone = form.elements.Telefon;
  const postalCode = form.elements.PLZ;
  // Nur auf der eigenen Website wird das bestehende Formspree-Ziel angesprochen.
  const live = location.protocol === 'https:' && ['www.ib-fliesen.de','ib-fliesen.de'].includes(location.hostname);
  const finishLabel = live ? 'Anfrage senden' : 'Anfrage testen';
  let current = 0;
  let sending = false;
  form.noValidate = true;
  progress.hidden = false;
  $('.preview-hint').hidden = live;
  const selected = () => serviceInputs.filter(input => input.checked).map(input => input.value);

  function overview() {
    return [selected().join(', '), form.elements.Zeitrahmen.value, postalCode.value].filter(Boolean).join(' · ');
  }
  function focusPanel(panel) {
    $('h2', panel).focus({preventScroll:true});
    const { top, bottom } = quote.getBoundingClientRect();
    const header = $('.mast').getBoundingClientRect().height;
    if (top < header || bottom > window.innerHeight || top > window.innerHeight * .42) {
      quote.scrollIntoView({block:'start'});
    }
  }
  function showStep(index, focus = true) {
    current = index;
    steps.forEach((s,i) => { s.hidden = i !== index; });
    $$('li',progress).forEach((el,i) => {
      if (i === index) el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
      el.classList.toggle('done',i < index);
    });
    back.hidden = index === 0;
    advance.textContent = index === 2 ? finishLabel : 'Weiter';
    $('.summary span').textContent = overview();
    sendError.hidden = true;
    if (focus) focusPanel(steps[index]);
  }
  serviceInputs.forEach(item => item.addEventListener('change', () => { serviceError.textContent = ''; }));
  back.addEventListener('click', () => { if (!sending && current > 0) showStep(current-1); });
  $('.edit').addEventListener('click', () => { if (!sending) showStep(0); });
  function choose(id) {
    const input = serviceInputs.find(item => item.id === 'option-' + id);
    if (!input || sending) return;
    if (form.hidden) resetForm(false);
    input.checked = true;
    serviceError.textContent = '';
    showStep(0,false);
  }
  $$('a[data-pick]').forEach(a => a.addEventListener('click', () => choose(a.dataset.pick)));
  function resetForm(focus = true) {
    form.reset();
    form.hidden = false;
    receipt.hidden = true;
    $('.receipt-data').textContent = '';
    $('.extra').open = false;
    phone.setCustomValidity('');
    serviceError.textContent = '';
    showStep(0,focus);
  }
  $('.reset').addEventListener('click', () => resetForm());
  $$('a[href="#anfrage"]').forEach(link => link.addEventListener('click', () => {
    if (form.hidden) resetForm(false);
  }));
  function complete() {
    form.hidden = true;
    receipt.hidden = false;
    $('h2',receipt).textContent = live ? 'Vielen Dank für Ihre Anfrage!' : 'Vorschau abgeschlossen';
    $('p',receipt).textContent = live ? 'Ihre Anfrage ist eingegangen. Wir melden uns bei Ihnen.' : 'Das Formular wurde getestet. Es wurden keine Daten verschickt.';
    $('.receipt-data').textContent = live ? '' : overview();
    form.reset();
    focusPanel(receipt);
  }
  phone.addEventListener('input', () => phone.setCustomValidity(''));
  function valid(through) {
    if (!selected().length) {
      if (current !== 0) showStep(0);
      serviceError.textContent = 'Bitte wählen Sie mindestens eine Leistung aus.';
      serviceInputs[0].focus({preventScroll:true});
      if (serviceInputs[0].getBoundingClientRect().top < $('.mast').offsetHeight) {
        quote.scrollIntoView({block:'start'});
      }
      return false;
    }
    if (through >= 2) {
      const number = phone.value.trim();
      const digits = number.replace(/\D/g,'').length;
      const plausible = /^\+?[\d ()\/.-]+$/.test(number) && digits >= 6 && digits <= 16;
      phone.setCustomValidity(plausible ? '' : 'Geben Sie eine Telefonnummer mit Vorwahl ein.');
    }
    for (let i=1;i<=through;i++) {
      const bad = $('input:invalid, textarea:invalid', steps[i]);
      if (bad) {
        if (i !== current) showStep(i);
        bad.reportValidity();
        return false;
      }
    }
    return true;
  }
  function busy(value) {
    sending = value;
    form.setAttribute('aria-busy',String(value));
    $$('input, textarea, button',form).forEach(el => {el.disabled = value;});
    advance.textContent = value ? 'Anfrage wird gesendet …' : finishLabel;
  }
  form.addEventListener('submit',async e => {
    e.preventDefault();
    if (sending || form.hidden || !valid(current)) return;
    if (current < 2) return showStep(current+1);
    if (!live) return complete();
    const payload = new FormData(form);
    payload.set('Leistungen',selected().join(', '));
    if (!payload.get('email')) payload.delete('email');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),20000);
    sendError.hidden = true;
    busy(true);
    try {
      const res = await fetch(form.action,{method:'POST',body:payload,headers:{Accept:'application/json'},signal:controller.signal});
      if (!res.ok) throw new Error('Übermittlung nicht bestätigt');
      complete();
    } catch {
      sendError.hidden = false;
      sendError.scrollIntoView({block:'nearest'});
    } finally {
      clearTimeout(timer);
      busy(false);
    }
  });
  showStep(0,false);
  choose(new URLSearchParams(location.search).get('leistung'));
  advance.disabled = false;
  window.addEventListener('pageshow',() => {
    if (!form.hidden && !sending) showStep(current,false);
  });

  // Das Vergleichsbild enthält beide Ansichten untereinander.
  const slider = $('.slider');
  const range = $('input',slider);
  function updateImage() {
    slider.style.setProperty('--cut', range.value+'%');
    $('.old',slider).hidden = Number(range.value) < 15;
    $('.new',slider).hidden = Number(range.value) > 85;
    range.setAttribute('aria-valuetext',range.value+' Prozent vorher, '+(100-range.value)+' Prozent nachher');
  }
  range.addEventListener('input',updateImage);
  updateImage();
  const gallery = $$('.gallery-item');
  const dialog = $('.lightbox');
  let picture = 0;
  function showPhoto(n) {
    picture = (n + gallery.length) % gallery.length;
    const item = gallery[picture];
    const image = $('.photo', item).cloneNode(true);
    $('.image-slot',dialog).replaceChildren(image);
    $('#picture-title').textContent = $('.pic-title',item).textContent;
  }
  gallery.forEach((el,i) => el.addEventListener('click', () => {
    showPhoto(i);
    dialog.showModal();
  }));
  $('.close',dialog).addEventListener('click', () => dialog.close());
  $('.prev',dialog).addEventListener('click', () => showPhoto(picture-1));
  $('.next',dialog).addEventListener('click', () => showPhoto(picture+1));
  dialog.addEventListener('keydown',e => {
    if (e.key === 'ArrowLeft') showPhoto(picture-1);
    if (e.key === 'ArrowRight') showPhoto(picture+1);
  });
  dialog.addEventListener('click',e => { if (e.target === dialog) dialog.close(); });
  let touchStart;
  dialog.addEventListener('touchstart',e => { touchStart = e.touches[0].clientX; },{passive:true});
  dialog.addEventListener('touchend',e => {
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff)>60) showPhoto(picture + Math.sign(diff));
  });
})();

