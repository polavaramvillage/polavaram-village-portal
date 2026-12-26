/* Point of Contact page: footer year. Language is handled by the shared site script. */
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("footerYear");
  if (year) year.textContent = new Date().getFullYear();
});
