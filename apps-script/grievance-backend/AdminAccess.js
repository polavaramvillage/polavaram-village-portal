
/**
 * President-only access verification.
 * Uses the ADMIN_EMAIL Script Property.
 */
function verifyAdminAccess() {
  const adminEmail = (
    PropertiesService.getScriptProperties()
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

  if (!userEmail || userEmail !== adminEmail) {
    throw new Error(
      "Access denied. Administrator only."
    );
  }

  return true;
}

function testPresidentIdentity() {
  const email = Session.getActiveUser().getEmail() || "";

  Logger.log("Active user email available: " + Boolean(email));
  Logger.log("President authorization: " + verifyAdminAccess());
}

function testAdminFunctionAvailability() {
  Logger.log("Project ID: " + ScriptApp.getScriptId());
  Logger.log("verifyAdminAccess type: " + typeof verifyAdminAccess);
}
