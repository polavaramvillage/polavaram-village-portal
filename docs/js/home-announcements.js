
/* =========================================================
   POLAVARAM VILLAGE — HOMEPAGE LATEST ANNOUNCEMENTS
   Fetches the latest 3 published announcements from Apps Script.
========================================================= */

(function () {
  'use strict';

  const NEWS_API_URL =
    'https://script.google.com/macros/s/AKfycbwFgJP0yfQ1icCvavDXX4aLhfsqdWzE_MA04BDtC2wD9Cb43cEVc_LK1RcsCwFQB5-I8Q/exec';

  const container = document.getElementById('announcementList');
  const MAX_ANNOUNCEMENTS = 3;

  if (!container) return;

  const translations = {
    en: {
      loading: 'Loading latest announcements…',
      empty: 'No announcements have been published yet.',
      error: 'Announcements are temporarily unavailable. Please visit the News & Announcements page.',
      readMore: 'Read more'
    },
    te: {
      loading: 'తాజా ప్రకటనలు లోడ్ అవుతున్నాయి…',
      empty: 'ఇంకా ఎటువంటి ప్రకటనలు ప్రచురించబడలేదు.',
      error: 'ప్రకటనలు ప్రస్తుతం అందుబాటులో లేవు. వార్తలు మరియు ప్రకటనల పేజీని సందర్శించండి.',
      readMore: 'మరింత చదవండి'
    }
  };

  function currentLanguage() {
    const selector = document.getElementById('languageSelect');
    return selector && selector.value === 'te' ? 'te' : 'en';
  }

  function message(key) {
    return translations[currentLanguage()][key];
  }

  function addStyles() {
    if (document.getElementById('home-announcement-live-styles')) return;

    const style = document.createElement('style');

    style.id = 'home-announcement-live-styles';

    style.textContent = `
      #announcementList.home-announcement-live {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 14px;
        align-items: stretch;
      }

      #announcementList .home-announcement-card {
        min-width: 0;
        padding: 17px 18px;
        border: 1px solid rgba(20, 115, 53, .13);
        border-radius: 14px;
        background: rgba(255,255,255,.82);
        box-shadow: 0 5px 16px rgba(20, 70, 35, .055);
        text-align: left;
      }

      #announcementList .home-announcement-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 9px;
        color: #52745b;
        font-size: .78rem;
        font-weight: 600;
      }

      #announcementList .home-announcement-category {
        display: inline-flex;
        padding: 4px 9px;
        border-radius: 999px;
        background: #e7f5e9;
        color: #17652f;
      }

      #announcementList .home-announcement-card h3 {
        margin: 0 0 8px;
        color: #173f25;
        font-size: 1.05rem;
        line-height: 1.4;
      }

      #announcementList .home-announcement-card p {
        margin: 0 0 12px;
        color: #53645a;
        font-size: .9rem;
        line-height: 1.55;
        overflow-wrap: anywhere;
      }

      #announcementList .home-announcement-link {
        color: #087a35;
        font-size: .88rem;
        font-weight: 700;
        text-decoration: none;
      }

      #announcementList .home-announcement-link:hover {
        text-decoration: underline;
      }

      #announcementList .home-announcement-message {
        grid-column: 1 / -1;
        margin: 0;
        padding: 18px 10px;
        color: #758078;
        text-align: center;
      }

      @media (max-width: 900px) {
        #announcementList.home-announcement-live {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 600px) {
        #announcementList.home-announcement-live {
          grid-template-columns: 1fr;
        }

        #announcementList .home-announcement-card {
          padding: 15px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function formatDate(value) {
    if (!value) return '';

    const parts = String(value).split('-');

    if (parts.length !== 3) return String(value);

    const date = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2])
    );

    if (Number.isNaN(date.getTime())) return String(value);

    return new Intl.DateTimeFormat(
      currentLanguage() === 'te' ? 'te-IN' : 'en-IN',
      {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }
    ).format(date);
  }

  function render(announcements) {
    container.replaceChildren();
    container.classList.add('home-announcement-live');

    const published = (
      Array.isArray(announcements) ? announcements : []
    )
      .filter(item =>
        item &&
        String(item.status || '').toUpperCase() === 'PUBLISHED'
      )
      .sort((a, b) =>
        String(b.publicationDate || '').localeCompare(
          String(a.publicationDate || '')
        )
      )
      .slice(0, MAX_ANNOUNCEMENTS);

    if (!published.length) {
      showMessage('empty');
      return;
    }

    published.forEach(item => {
      const card = document.createElement('article');
      card.className = 'home-announcement-card';

      const meta = document.createElement('div');
      meta.className = 'home-announcement-meta';

      const category = document.createElement('span');
      category.className = 'home-announcement-category';
      category.textContent = item.categoryLabel || 'Announcement';

      meta.appendChild(category);

      const date = document.createElement('time');
      date.textContent = formatDate(item.publicationDate);

      if (item.publicationDate) {
        date.dateTime = item.publicationDate;
      }

      meta.appendChild(date);

      const title = document.createElement('h3');
      title.textContent = item.title || 'Announcement';

      const description = document.createElement('p');
      description.textContent = item.description || '';

      const link = document.createElement('a');
      link.className = 'home-announcement-link';
      link.href = 'news.html';
      link.textContent = message('readMore') + ' →';

      link.setAttribute(
        'aria-label',
        message('readMore') + ': ' +
        (item.title || 'Announcement')
      );

      card.append(meta, title);

      if (item.description) {
        card.appendChild(description);
      }

      card.appendChild(link);
      container.appendChild(card);
    });
  }

  function showMessage(key) {
    container.replaceChildren();
    container.classList.add('home-announcement-live');

    const p = document.createElement('p');
    p.className = 'home-announcement-message';
    p.textContent = message(key);

    container.appendChild(p);
  }

  function loadAnnouncements() {
    showMessage('loading');

    const callbackName =
      '__polavaramHomeNews_' + Date.now();

    const script = document.createElement('script');

    let finished = false;

    function cleanup() {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }

      try {
        delete window[callbackName];
      } catch (_) {
        window[callbackName] = undefined;
      }
    }

    const timeout = window.setTimeout(function () {
      if (finished) return;

      finished = true;
      cleanup();
      showMessage('error');

    }, 15000);

    window[callbackName] = function (response) {
      if (finished) return;

      finished = true;

      window.clearTimeout(timeout);
      cleanup();

      if (
        !response ||
        response.success !== true ||
        !Array.isArray(response.announcements)
      ) {
        showMessage('error');
        return;
      }

      render(response.announcements);
    };

    script.onerror = function () {
      if (finished) return;

      finished = true;

      window.clearTimeout(timeout);
      cleanup();

      showMessage('error');
    };

    script.src =
      NEWS_API_URL +
      '?action=publicNews&callback=' +
      encodeURIComponent(callbackName) +
      '&_=' + Date.now();

    document.head.appendChild(script);
  }

  addStyles();
  loadAnnouncements();

  const languageSelect =
    document.getElementById('languageSelect');

  if (languageSelect) {
    languageSelect.addEventListener('change', function () {
      loadAnnouncements();
    });
  }

})();
