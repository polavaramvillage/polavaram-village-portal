/**
 * POLAVARAM VILLAGE PORTAL
 * SECURE COMPLAINT PHOTO ACCESS
 *
 * President: verified through verifyAdminAccess().
 * Ward Member: verified through the existing session token
 * and confirmed complaint assignment.
 *
 * The browser sends only a complaint ID and, for Ward Members,
 * the existing session token. It never sends a Drive file ID.
 */

const PHOTO_ACCESS_CONFIG = {
  SPREADSHEET_ID: "1eM-tgtIHILsmJCk9jE-l5tU3Ukbvxj6-hFUPCxfGG8U",
  GRIEVANCE_SHEET: "Grievances",
  WORKFLOW_SHEET: "Ward Member Workflow",
  MAX_BYTES: 5 * 1024 * 1024
};

/**
 * President-only photo retrieval.
 */
function getPresidentComplaintPhoto(complaintId) {
  verifyAdminAccess();
  return getAuthorizedComplaintPhoto_(complaintId);
}

/**
 * Ward Member photo retrieval.
 * Only the confirmed assignee for this complaint can retrieve it.
 */
function getWardMemberComplaintPhoto(token, complaintId) {
  const session = requireWardMemberSession_(token);

  complaintId = String(complaintId || "").trim();

  if (!complaintId) {
    throw new Error("Complaint ID is required.");
  }

  const ss = SpreadsheetApp.openById(
    PHOTO_ACCESS_CONFIG.SPREADSHEET_ID
  );

  const workflow = ss.getSheetByName(
    PHOTO_ACCESS_CONFIG.WORKFLOW_SHEET
  );

  if (!workflow) {
    throw new Error("Ward Member Workflow sheet was not found.");
  }

  const rows = workflow.getDataRange().getValues();
  let authorized = false;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];

    const assignedComplaint = String(row[0] || "").trim();
    const assignedWard = Number(row[1]);
    const assignedUsername = String(row[2] || "")
      .trim()
      .toLowerCase();
    const assignmentStatus = String(row[3] || "")
      .trim()
      .toLowerCase();

    if (
      assignedComplaint === complaintId &&
      assignedWard === Number(session.wardNumber) &&
      assignedUsername === String(session.username).toLowerCase() &&
      assignmentStatus === "confirmed"
    ) {
      authorized = true;
      break;
    }
  }

  if (!authorized) {
    throw new Error(
      "Access denied. This complaint is not assigned to your account."
    );
  }

  return getAuthorizedComplaintPhoto_(complaintId);
}

/**
 * Finds the photo using the trusted Grievances sheet.
 * No Drive file ID or URL is accepted from the browser.
 */
function getAuthorizedComplaintPhoto_(complaintId) {
  complaintId = String(complaintId || "").trim();

  if (!complaintId) {
    throw new Error("Complaint ID is required.");
  }

  const ss = SpreadsheetApp.openById(
    PHOTO_ACCESS_CONFIG.SPREADSHEET_ID
  );

  const sheet = ss.getSheetByName(
    PHOTO_ACCESS_CONFIG.GRIEVANCE_SHEET
  );

  if (!sheet) {
    throw new Error("Grievances sheet was not found.");
  }

  const headerMap = getHeaderMap_(sheet);
  const idColumn = headerMap["Complaint ID"];
  const photoColumn = headerMap["Photo URL"];

  if (!idColumn || !photoColumn) {
    throw new Error("Required complaint photo columns are missing.");
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    throw new Error("Complaint was not found.");
  }

  const rows = sheet.getRange(
    2,
    1,
    lastRow - 1,
    sheet.getLastColumn()
  ).getValues();

  let photoUrl = "";

  for (let i = 0; i < rows.length; i++) {
    const storedId = String(
      rows[i][idColumn - 1] || ""
    ).trim();

    if (storedId === complaintId) {
      photoUrl = String(
        rows[i][photoColumn - 1] || ""
      ).trim();
      break;
    }
  }

  if (!photoUrl) {
    throw new Error("No photo is available for this complaint.");
  }

  const fileId = extractComplaintDriveFileId_(photoUrl);

  if (!fileId) {
    throw new Error("The stored photo reference is invalid.");
  }

  const file = DriveApp.getFileById(fileId);
  const blob = file.getBlob();
  const bytes = blob.getBytes();
  const mimeType = String(blob.getContentType() || "").toLowerCase();

  if (bytes.length > PHOTO_ACCESS_CONFIG.MAX_BYTES) {
    throw new Error("The photo exceeds the permitted viewing size.");
  }

  if (!/^image\/(jpeg|png|webp|gif)$/.test(mimeType)) {
    throw new Error("The stored file is not a supported image.");
  }

  return {
    success: true,
    complaintId: complaintId,
    mimeType: mimeType,
    dataUrl: "data:" + mimeType + ";base64," +
      Utilities.base64Encode(bytes)
  };
}

/**
 * Supports the Drive URL formats used by uploaded files.
 */
function extractComplaintDriveFileId_(url) {
  url = String(url || "").trim();

  let match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);

  if (!match) {
    match = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  }

  if (!match) {
    match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  }

  return match ? match[1] : "";
}
