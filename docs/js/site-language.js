
/* =========================================================
   POLAVARAM VILLAGE PANCHAYAT
   COMMON TELUGU / ENGLISH LANGUAGE SYSTEM
========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "polavaram-language";
  const DEFAULT_LANGUAGE = "en";

  function getSavedLanguage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === "te" ? "te" : DEFAULT_LANGUAGE;
    } catch (error) {
      return DEFAULT_LANGUAGE;
    }
  }

  function applyLanguage(language) {
    const selectedLanguage = language === "te" ? "te" : "en";

    // Translate visible text.
    document.querySelectorAll("[data-en][data-te]").forEach(function (element) {
      const translatedText = element.getAttribute(
        selectedLanguage === "te" ? "data-te" : "data-en"
      );

      if (translatedText !== null) {
        element.textContent = translatedText;
      }
    });

    // Translate accessibility labels.
    document.querySelectorAll("[data-aria-en][data-aria-te]").forEach(function (element) {
      const value = element.getAttribute(
        selectedLanguage === "te" ? "data-aria-te" : "data-aria-en"
      );

      if (value !== null) {
        element.setAttribute("aria-label", value);
      }
    });

    // Translate image descriptions.
    document.querySelectorAll("[data-alt-en][data-alt-te]").forEach(function (element) {
      const value = element.getAttribute(
        selectedLanguage === "te" ? "data-alt-te" : "data-alt-en"
      );

      if (value !== null) {
        element.setAttribute("alt", value);
      }
    });

    // Translate input placeholders.
    document.querySelectorAll("[data-placeholder-en][data-placeholder-te]").forEach(function (element) {
      const value = element.getAttribute(
        selectedLanguage === "te"
          ? "data-placeholder-te"
          : "data-placeholder-en"
      );

      if (value !== null) {
        element.setAttribute("placeholder", value);
      }
    });

    document.documentElement.lang = selectedLanguage;

    // Synchronize language selector on the current page.
    const languageSelect = document.getElementById("languageSelect");

    if (languageSelect) {
      languageSelect.value = selectedLanguage;
    }

    // Save preference for other pages.
    try {
      localStorage.setItem(STORAGE_KEY, selectedLanguage);
    } catch (error) {
      console.warn("Language preference could not be saved.");
    }
  }

  function initializeLanguage() {
    const languageSelect = document.getElementById("languageSelect");

    applyLanguage(getSavedLanguage());

    if (languageSelect) {
      languageSelect.addEventListener("change", function () {
        applyLanguage(languageSelect.value);
      });
    }
  }

  // Make the language function reusable by other page scripts.
  window.PolavaramLanguage = {
    apply: applyLanguage,
    getCurrent: getSavedLanguage
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeLanguage);
  } else {
    initializeLanguage();
  }
})();
