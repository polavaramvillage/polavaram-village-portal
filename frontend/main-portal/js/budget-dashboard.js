
/* =========================================================
   POLAVARAM VILLAGE PANCHAYAT
   BUDGET DASHBOARD
========================================================= */

document.addEventListener("DOMContentLoaded", function () {

  const budgetYear = document.getElementById("budgetYear");

  if (!budgetYear) {
    return;
  }

  // Remember the selected financial year.
  const STORAGE_KEY = "polavaram-budget-year";

  try {
    const savedYear = localStorage.getItem(STORAGE_KEY);

    if (
      savedYear &&
      Array.from(budgetYear.options).some(
        option => option.value === savedYear
      )
    ) {
      budgetYear.value = savedYear;
    }
  } catch (error) {
    console.warn("Saved budget year unavailable.");
  }

  budgetYear.addEventListener("change", function () {

    try {
      localStorage.setItem(STORAGE_KEY, budgetYear.value);
    } catch (error) {
      console.warn("Budget year preference could not be saved.");
    }

    // Financial figures will be connected to verified
    // Panchayat records in a later integration step.

  });

});
