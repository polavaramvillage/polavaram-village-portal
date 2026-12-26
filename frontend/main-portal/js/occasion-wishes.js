
/* =========================================================
   POLAVARAM VILLAGE — SCHEDULED OCCASION WISHES
   Automatic API refresh every 60 seconds
   Timezone and schedule are controlled by Apps Script.
========================================================= */

(function () {
  'use strict';

  const API_URL =
    'https://script.google.com/macros/s/AKfycbwkH4AB5XKEEDsazeE_OHp-QjDBlLtZyb7BLzyaczgx9t-6bQRs8_RohswbR-30e21n/exec';

  const TIMEOUT_MS = 12000;
  const REFRESH_INTERVAL_MS = 60 * 1000;

  const el = {
    section: document.getElementById('occasionWishes'),
    name: document.getElementById('occasionWishesName'),
    title: document.getElementById('occasionWishesTitle'),
    message: document.getElementById('occasionWishesMessage'),
    signoff: document.getElementById('occasionWishesSignoff'),
    imageWrap: document.getElementById('occasionWishesImageWrap'),
    image: document.getElementById('occasionWishesImage'),
    language: document.getElementById('languageSelect')
  };

  if (
    !el.section ||
    !el.title ||
    !el.message ||
    !el.image ||
    !el.imageWrap
  ) {
    console.warn('Occasion Wishes HTML elements were not found.');
    return;
  }

  let currentOccasion = null;
  let callbackName = null;
  let timeoutId = null;

  function language() {
    return el.language && el.language.value === 'te'
      ? 'te'
      : 'en';
  }

  function text(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function getDisplayImageUrl(originalUrl) {
    const url = text(originalUrl);

    if (!url) {
      return '';
    }

    // Convert Google Drive file URLs into thumbnail URLs.
    const driveIdMatch = url.match(/[?&]id=([^&]+)/);

    if (
      driveIdMatch &&
      /drive\.google\.com/i.test(url)
    ) {
      return (
        'https://drive.google.com/thumbnail?id=' +
        encodeURIComponent(driveIdMatch[1]) +
        '&sz=w1200'
      );
    }

    // Preserve other valid HTTPS image URLs.
    if (/^https:\/\/[^\s]+$/i.test(url)) {
      return url;
    }

    return '';
  }

  function hide() {
    currentOccasion = null;
    el.section.hidden = true;
    el.section.classList.remove('is-visible');
  }

  function render(occasion) {
    if (!occasion || typeof occasion !== 'object') {
      hide();
      return;
    }

    currentOccasion = occasion;

    const lang = language();
    const name = text(occasion.name);

    const title = lang === 'te'
      ? (text(occasion.titleTe) || text(occasion.titleEn))
      : text(occasion.titleEn);

    const message = lang === 'te'
      ? (text(occasion.messageTe) || text(occasion.messageEn))
      : text(occasion.messageEn);

    if (!title && !message) {
      hide();
      return;
    }

    el.name.textContent = name;
    el.title.textContent = title || name;
    el.message.textContent = message;

    if (el.signoff) {
      el.signoff.textContent = lang === 'te'
        ? 'పోలవరం గ్రామ పంచాయతీ తరఫున'
        : 'Warm wishes from Polavaram Village Panchayat';
    }

    const imageUrl = getDisplayImageUrl(occasion.imageUrl);

    console.log('Occasion image URL:', imageUrl);

    el.image.onload = function () {
      console.log('Occasion image loaded successfully.');
    };

    el.image.onerror = function () {
      console.error(
        'Occasion image failed to load:',
        el.image.src
      );
    };

    if (imageUrl) {
      el.image.src = imageUrl;
      el.image.alt = title || name || 'Occasion greeting';
      el.imageWrap.hidden = false;
    } else {
      el.image.removeAttribute('src');
      el.image.alt = '';
      el.imageWrap.hidden = true;
    }

    el.section.hidden = false;

    requestAnimationFrame(function () {
      el.section.classList.add('is-visible');
    });
  }

  function clearRequest() {
    if (timeoutId) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }

    if (callbackName) {
      try {
        delete window[callbackName];
      } catch (error) {
        window[callbackName] = undefined;
      }

      callbackName = null;
    }

    const oldScript = document.getElementById(
      'occasionWishesApiRequest'
    );

    if (oldScript) {
      oldScript.remove();
    }
  }

  function load() {
    clearRequest();

    callbackName =
      '__polavaramOccasion_' +
      Date.now() +
      '_' +
      Math.floor(Math.random() * 100000);

    window[callbackName] = function (response) {
      clearRequest();

      if (!response || response.success !== true) {
        console.warn(
          'Occasion API returned an unsuccessful response.'
        );
        return;
      }

      render(response.occasion || null);
    };

    const script = document.createElement('script');

    script.id = 'occasionWishesApiRequest';
    script.async = true;

    script.src =
      API_URL +
      '?callback=' +
      encodeURIComponent(callbackName) +
      '&_=' +
      Date.now();

    script.onerror = function () {
      clearRequest();

      console.warn(
        'Unable to refresh the scheduled occasion greeting. ' +
        'The next automatic check will retry.'
      );
    };

    timeoutId = window.setTimeout(function () {
      clearRequest();

      console.warn(
        'Occasion API request timed out. ' +
        'The next automatic check will retry.'
      );
    }, TIMEOUT_MS);

    document.head.appendChild(script);
  }

  // Refresh the displayed greeting when language changes.
  if (el.language) {
    el.language.addEventListener('change', function () {
      if (currentOccasion) {
        render(currentOccasion);
      }
    });
  }

  // Load the current scheduled occasion immediately.
  load();

  // Automatically check for occasion changes every 60 seconds.
  window.setInterval(function () {
    load();
  }, REFRESH_INTERVAL_MS);

})();
