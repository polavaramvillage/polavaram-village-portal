
document.addEventListener("DOMContentLoaded", function () {

  // =====================================
  // 1. FOOTER YEAR
  // =====================================

  const footerYear = document.getElementById("footerYear");

  if (footerYear) {
    footerYear.textContent = new Date().getFullYear();
  }


  // =====================================
  // 2. ACCESSIBILITY - TEXT SIZE
  // =====================================

  const increaseText = document.getElementById("increaseText");
  const normalText = document.getElementById("normalText");
  const decreaseText = document.getElementById("decreaseText");

  const TEXT_SIZE_KEY = "polavaram-text-size";

  let textSize = 100;

  try {
    const savedSize = Number(localStorage.getItem(TEXT_SIZE_KEY));

    if ([80, 90, 100, 110, 120, 130].includes(savedSize)) {
      textSize = savedSize;
    }
  } catch (error) {
    console.warn("Saved text size unavailable.");
  }

  function updateTextSize() {
    document.documentElement.style.fontSize = textSize + "%";

    try {
      localStorage.setItem(TEXT_SIZE_KEY, String(textSize));
    } catch (error) {
      console.warn("Text size preference could not be saved.");
    }
  }

  updateTextSize();

  if (increaseText) {
    increaseText.addEventListener("click", function () {
      textSize = Math.min(textSize + 10, 130);
      updateTextSize();
    });
  }

  if (normalText) {
    normalText.addEventListener("click", function () {
      textSize = 100;
      updateTextSize();
    });
  }

  if (decreaseText) {
    decreaseText.addEventListener("click", function () {
      textSize = Math.max(textSize - 10, 80);
      updateTextSize();
    });
  }


  // =====================================
  // 3. ANNOUNCEMENTS
  // =====================================

  // Announcements will be connected to the
  // Google Apps Script backend in a later step.
  // Do not insert sample or unverified notices.


  // =====================================
  // 4. MAIN NAVIGATION
  // =====================================

  const navigationLinks = document.querySelectorAll(".nav-item");

  navigationLinks.forEach(function (link) {

    link.addEventListener("click", function () {

      navigationLinks.forEach(function (item) {
        item.classList.remove("active");
      });

      link.classList.add("active");

    });

  });


  console.log("Polavaram Village Homepage loaded successfully.");

});
