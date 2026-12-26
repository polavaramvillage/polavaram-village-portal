/**
 * =========================================================
 * PRESIDENT ADMIN ACCESS CONTROL
 * Polavaram Village Grievance Management System
 * =========================================================
 *
 * Configure ADMIN_EMAIL under:
 * Apps Script → Project Settings → Script Properties
 *
 * Property:
 * ADMIN_EMAIL = your President/Admin Google account email
 */

/**
 * Verify that the current user is the authorized administrator.
 */
function verifyAdminAccess() {

  const adminEmail = (
    PropertiesService
      .getScriptProperties()
      .getProperty("ADMIN_EMAIL") || ""
  ).trim().toLowerCase();

  const userEmail = (
    Session.getActiveUser().getEmail() || ""
  ).trim().toLowerCase();

  if (!adminEmail) {
    throw new Error(
      "Administrator email is not configured in Script Properties."
    );
  }

  if (!userEmail) {
    throw new Error(
      "Unable to identify the signed-in Google account. Please sign in with the authorized administrator account."
    );
  }

  if (userEmail !== adminEmail) {
    throw new Error(
      "Access denied. Administrator only."
    );
  }

  return true;
}


/**
 * Test whether the administrator identity can be verified.
 */
function testPresidentIdentity() {

  const email = Session.getActiveUser().getEmail() || "";

  Logger.log(
    "Active user email available: " + Boolean(email)
  );

  Logger.log(
    "President authorization: " + verifyAdminAccess()
  );
}


/**
 * Confirm that the access function is available
 * in the current Apps Script project.
 */
function testAdminFunctionAvailability() {

  Logger.log(
    "Project ID: " + ScriptApp.getScriptId()
  );

  Logger.log(
    "verifyAdminAccess type: " + typeof verifyAdminAccess
  );
}