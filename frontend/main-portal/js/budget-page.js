
/* =========================================================
   POLAVARAM BUDGET PAGE FUNCTIONALITY
========================================================= */

document.addEventListener("DOMContentLoaded", function () {

  // 1. Footer year
  const footerYear = document.getElementById("budgetFooterYear");

  if (footerYear) {
    footerYear.textContent = new Date().getFullYear();
  }

  // 2. Financial year selection
  const financialYear = document.getElementById("financialYear");

  if (!financialYear) return;

  const storageKey = "polavaramBudgetFinancialYear";

  // Restore the previously selected year safely
  try {
    const savedYear = localStorage.getItem(storageKey);

    if (
      savedYear &&
      Array.from(financialYear.options).some(
        option => option.value === savedYear
      )
    ) {
      financialYear.value = savedYear;
    }
  } catch (error) {
    console.warn("Unable to restore financial year preference.", error);
  }

  // Save the selected year
  financialYear.addEventListener("change", function () {
    try {
      localStorage.setItem(storageKey, financialYear.value);
    } catch (error) {
      console.warn("Unable to save financial year preference.", error);
    }
  });

});
