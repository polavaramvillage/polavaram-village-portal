
/****************************************************
 * POLAVARAM VILLAGE GRIEVANCE MANAGEMENT SYSTEM
 * COMPLETE UPDATED BACKEND
 *
 * Includes:
 * 1. Citizen complaint submission
 * 2. Mandatory contact number
 * 3. Photo upload to Google Drive
 * 4. President Admin Dashboard
 * 5. Ward-wise Dashboard
 * 6. Complaint Search
 * 7. Complaint Status and Admin Remarks
 * 8. President-controlled manual Ward Member Assignment
 * 9. Apps Script HTML Service submission bridge
 *
 * Existing dependencies:
 * - AdminAccess.gs
 * - WardMemberService.gs
 * - WardMemberAutoAssignment.gs (legacy; not called for new submissions)
 ****************************************************/


/* ==================================================
   CONFIGURATION
================================================== */

const CONFIG = {
  SPREADSHEET_ID: "1eM-tgtIHILsmJCk9jE-l5tU3Ukbvxj6-hFUPCxfGG8U",
  SHEET_NAME: "Grievances",
  PHOTO_FOLDER_NAME: "Polavaram Grievance Photos"
};

// Retained for compatibility with existing Ward Member files.
const SPREADSHEET_ID =
  "1eM-tgtIHILsmJCk9jE-l5tU3Ukbvxj6-hFUPCxfGG8U";

const SHEET_NAME = "Grievances";
const PHOTO_FOLDER_NAME = CONFIG.PHOTO_FOLDER_NAME;

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;


/* ==================================================
   GRIEVANCE SHEET HEADERS
   Exact order: A to N
================================================== */

const HEADERS = [
  "Complaint ID",
  "Submitted Date",
  "Request Type",
  "Name",
  "Phone Number",
  "Ward Number",
  "Problem Category",
  "Exact Location",
  "Problem Description",
  "Photo URL",
  "Development Suggestions",
  "Status",
  "Admin Remarks",
  "Last Updated",
  "Work Status",
  "Work Remarks"
];


/* ==================================================
   WEB APP ROUTING
================================================== */

function doGet(e) {

  const page = e && e.parameter
    ? String(e.parameter.page || "")
    : "";

  // PRESIDENT IDENTITY TEST
  if (page === "presidenttest") {

    try {
      verifyAdminAccess();

      return jsonResponse({
        success: true,
        message: "President authorization successful."
      });

    } catch (error) {

      return jsonResponse({
        success: false,
        message: error.message || "President authorization failed."
      });
    }
  }

  // WARD MEMBER ACCOUNT SETUP
  if (page === "wardmembersetup") {

    try {
      verifyAdminAccess();

      return HtmlService
        .createHtmlOutputFromFile("WardMemberSetup")
        .setTitle("Ward Member Account Setup");

    } catch (error) {

      return HtmlService.createHtmlOutput(
        "<h2>Access Denied</h2>" +
        "<p>President authorization is required.</p>"
      );
    }
  }

  // WARD MEMBER LOGIN AND DASHBOARD
  if (page === "wardmember") {

    return HtmlService
      .createHtmlOutputFromFile("WardMember")
      .setTitle("Polavaram Ward Member Portal");
  }

  // PRESIDENT ADMIN DASHBOARD
  if (page === "admin") {

    try {
      verifyAdminAccess();

      return HtmlService
        .createHtmlOutputFromFile("Admin")
        .setTitle("Polavaram Village - President Admin Dashboard");

    } catch (error) {

      return HtmlService.createHtmlOutput(
        "<h2>President Dashboard Error</h2><pre>" +
        escapeHtml_(error.message || error) +
        "</pre>"
      );
    }
  }

  // CITIZEN COMPLAINT STATUS TRACKING
  if (page === "status") {

    return HtmlService
      .createHtmlOutputFromFile("status")
      .setTitle("Polavaram Village - Complaint Status");
  }

  // CITIZEN COMPLAINT REGISTRATION
  if (page === "complaint") {

    return HtmlService
      .createHtmlOutputFromFile("complaint")
      .setTitle("Polavaram Village - Complaint Registration");
  }

  // DEFAULT RESPONSE
  return HtmlService.createHtmlOutput(
    "<h2>Polavaram Village Grievance Management System</h2>" +
    "<p>Backend is running successfully.</p>"
  );
}


/* ==================================================
   CITIZEN SUBMISSION BRIDGE
   Called by google.script.run from complaint.html
================================================== */

function submitComplaint(payload) {

  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid complaint submission.");
  }

  // Reuse the existing doPost submission process.
  const response = doPost({
    parameter: {
      payload: JSON.stringify(payload)
    }
  });

  const result = JSON.parse(response.getContent());

  if (!result.success) {
    throw new Error(
      result.message || "Complaint submission failed."
    );
  }

  return result;
}


/* ==================================================
   CITIZEN SUBMISSION
================================================== */

function doPost(e) {

  let uploadedFile = null;
  let submissionSaved = false;

  try {

    // READ PAYLOAD
    // Supports both Apps Script form parameter submissions and
    // raw JSON POST bodies from the website.
    let rawPayload = "";

    if (e && e.parameter && e.parameter.payload) {
      rawPayload = String(e.parameter.payload);
    } else if (e && e.postData && e.postData.contents) {
      rawPayload = String(e.postData.contents);
    }

    if (!rawPayload) {
      throw new Error("Submission payload is missing.");
    }

    let data;

    try {
      data = JSON.parse(rawPayload);
    } catch (parseError) {
      throw new Error("Submission data is not valid JSON.");
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Invalid complaint submission data.");
    }

    const requestType = String(data.requestType || "").trim();
    const name = String(data.name || "").trim();
    const phone = String(data.phone || "").trim();
    const ward = String(data.ward || "").trim();
    const category = String(data.category || "").trim();
    const description = String(data.description || "").trim();
    const location = String(data.location || "").trim();
    const suggestions = String(data.suggestions || "").trim();
    const photoData = String(data.photoData || "");

    // VALIDATE REQUEST TYPE
    if (!["Complaint", "Suggestion"].includes(requestType)) {
      throw new Error("Please select a valid request type.");
    }

    // VALIDATE REQUIRED FIELDS
    if (!name || !phone || !ward || !category ||
        !description || !location) {
      throw new Error("One or more required form fields are missing.");
    }

    // CONTACT NUMBER VALIDATION
    if (!/^[0-9]{10}$/.test(phone)) {
      throw new Error("Contact number must contain exactly 10 digits.");
    }

    // WARD VALIDATION
    if (!/^([1-9]|10)$/.test(ward)) {
      throw new Error("Please select a valid ward number.");
    }

    // PHOTO VALIDATION
    if (!photoData) {
      throw new Error("A problem photo is mandatory.");
    }

    const photo = decodeAndValidatePhoto_(
      photoData,
      data.photoMimeType || ""
    );

    // CREATE DRIVE PHOTO
    const folder = getOrCreatePhotoFolder_();

    const safeFileName = String(
      data.photoName || "Grievance_Photo"
    )
      .replace(/[^\w.-]/g, "_")
      .substring(0, 80);

    const extension =
      photo.mimeType === "image/png" ? ".png" :
      photo.mimeType === "image/webp" ? ".webp" :
      ".jpg";

    const blob = Utilities.newBlob(
      photo.bytes,
      photo.mimeType,
      safeFileName + extension
    );

    uploadedFile = folder.createFile(blob);

    // OPEN SPREADSHEET
    const spreadsheet = SpreadsheetApp.openById(
      SPREADSHEET_ID
    );

    const sheet = spreadsheet.getSheetByName(SHEET_NAME);

    if (!sheet) {
      throw new Error(
        "Sheet named '" + SHEET_NAME + "' was not found."
      );
    }

    ensureHeaders_(sheet);

    const headerMap = getHeaderMap_(sheet);

    // PREPARE SUBMISSION DATA
    const now = new Date();

    const complaintId = generateComplaintId_(now);

    const values = {

      "Complaint ID": complaintId,

      "Submitted Date": now,

      "Request Type": requestType,

      "Name": safeCell_(name),

      "Phone Number": safeCell_(phone),

      "Ward Number": safeCell_(ward),

      "Problem Category": safeCell_(category),

      "Exact Location": safeCell_(location),

      "Problem Description": safeCell_(description),

      "Photo URL": uploadedFile.getUrl(),

      "Development Suggestions": safeCell_(suggestions),

      "Status": "Pending",

      "Admin Remarks": "",

      "Last Updated": now
    };

    // CREATE ROW USING HEADER NAMES
    const row = HEADERS.map(function(header) {
      return values[header] !== undefined
        ? values[header]
        : "";
    });

    // SAVE COMPLAINT
    const lock = LockService.getScriptLock();

    lock.waitLock(15000);

    try {

      sheet.appendRow(row);
      SpreadsheetApp.flush();

      submissionSaved = true;

    } finally {
      lock.releaseLock();
    }

    // MANUAL PRESIDENT ASSIGNMENT
    // New complaints are deliberately not assigned automatically.
    // The President assigns the relevant Ward Member from the dashboard.
    const assignmentResult = {
      success: true,
      assigned: false,
      status: "Awaiting President Assignment",
      message: "Complaint saved. Awaiting President assignment."
    };

    // Persist an in-app notification for the President. Notification
    // failure must never undo a successfully saved citizen complaint.
    try {
      createInAppNotification_({
        recipientRole: "PRESIDENT",
        recipientUsername: "president",
        type: "NEW_COMPLAINT",
        complaintId: complaintId,
        title: "New complaint received",
        message: "A new complaint from Ward " + ward + " is awaiting your review."
      });
    } catch (notificationError) {
      console.error("President notification could not be saved: " + notificationError.message);
    }

    // SUCCESS RESPONSE
    return jsonResponse({
      success: true,
      message: "Grievance submitted successfully.",
      complaintId: complaintId,
      photoUrl: uploadedFile.getUrl(),
      assignment: assignmentResult
    });

  } catch (error) {

    // DELETE PHOTO ONLY IF COMPLAINT WAS NOT SAVED
    if (uploadedFile && !submissionSaved) {

      try {
        uploadedFile.setTrashed(true);
      } catch (ignored) {
        console.error("Photo cleanup failed.");
      }
    }

    console.error(
      "Grievance submission error: " +
      (error.message || error)
    );

    return jsonResponse({
      success: false,
      message: error.message || String(error)
    });
  }
}


/* ==================================================
   SPREADSHEET HEADER MANAGEMENT
================================================== */

function ensureHeaders_(sheet) {

  if (
    sheet.getLastRow() === 0 ||
    sheet.getLastColumn() === 0
  ) {

    sheet.getRange(
      1,
      1,
      1,
      HEADERS.length
    ).setValues([HEADERS]);

    sheet.setFrozenRows(1);

    return;
  }

  const lastColumn = sheet.getLastColumn();

  const existing = sheet
    .getRange(1, 1, 1, lastColumn)
    .getDisplayValues()[0]
    .map(function(header) {
      return String(header || "").trim();
    });

  // Append missing headers without moving existing data.
  HEADERS.forEach(function(header) {

    if (existing.indexOf(header) === -1) {

      const nextColumn = sheet.getLastColumn() + 1;

      sheet.getRange(1, nextColumn).setValue(header);

      existing.push(header);
    }
  });

  sheet.setFrozenRows(1);
}


/* ==================================================
   HEADER NAME TO COLUMN NUMBER
================================================== */

function getHeaderMap_(sheet) {

  const lastColumn = sheet.getLastColumn();

  if (lastColumn < 1) {
    throw new Error("Grievances sheet headers are missing.");
  }

  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getDisplayValues()[0];

  const map = {};

  headers.forEach(function(header, index) {

    const name = String(header || "").trim();

    if (name) {
      map[name] = index + 1;
    }
  });

  HEADERS.forEach(function(header) {

    if (!map[header]) {
      throw new Error(
        "Required sheet column is missing: " + header
      );
    }
  });

  return map;
}


/* ==================================================
   GET SPREADSHEET AND VALIDATE SHEET
================================================== */

function getGrievanceSheet_() {

  const spreadsheet = SpreadsheetApp.openById(
    CONFIG.SPREADSHEET_ID
  );

  const sheet = spreadsheet.getSheetByName(
    CONFIG.SHEET_NAME
  );

  if (!sheet) {
    throw new Error("Grievances sheet not found.");
  }

  ensureHeaders_(sheet);

  return sheet;
}


/* ==================================================
   DATE FORMATTING
================================================== */

function formatDate_(value) {

  if (!value) {
    return "";
  }

  if (value instanceof Date && !isNaN(value.getTime())) {

    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      "dd-MM-yyyy HH:mm:ss"
    );
  }

  return String(value);
}


/* ==================================================
   STATUS NORMALIZATION
================================================== */

function normalizeStatus_(value) {

  const status = String(value || "").trim().toLowerCase();

  if (status === "pending" || status === "submitted") {
    return "Pending";
  }

  if (status === "under review" || status === "under_review") {
    return "Under Review";
  }

  if (status === "in progress" || status === "in_progress") {
    return "In Progress";
  }

  if (status === "resolved" || status === "closed") {
    return "Resolved";
  }

  return String(value || "").trim();
}


/* ==================================================
   PRESIDENT ADMIN DASHBOARD
================================================== */

function getAdminDashboardData() {

  verifyAdminAccess();

  const sheet = getGrievanceSheet_();

  const lastRow = sheet.getLastRow();

  const result = {
    total: 0,
    today: 0,
    pending: 0,
    underReview: 0,
    inProgress: 0,
    resolved: 0,
    recentComplaints: []
  };

  if (lastRow < 2) {
    return result;
  }

  const headerMap = getHeaderMap_(sheet);

  const data = sheet
    .getRange(
      2,
      1,
      lastRow - 1,
      sheet.getLastColumn()
    )
    .getValues();

  const today = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone(),
    "yyyy-MM-dd"
  );

  data.forEach(function(row) {

    const complaintId =
      row[headerMap["Complaint ID"] - 1];

    if (!complaintId) {
      return;
    }

    result.total++;

    const submittedDate =
      row[headerMap["Submitted Date"] - 1];

    if (submittedDate instanceof Date) {

      const submittedDay = Utilities.formatDate(
        submittedDate,
        Session.getScriptTimeZone(),
        "yyyy-MM-dd"
      );

      if (submittedDay === today) {
        result.today++;
      }
    }

    const status = normalizeStatus_(
      row[headerMap["Status"] - 1]
    );

    if (status === "Pending") {
      result.pending++;
    } else if (status === "Under Review") {
      result.underReview++;
    } else if (status === "In Progress") {
      result.inProgress++;
    } else if (status === "Resolved") {
      result.resolved++;
    }

    result.recentComplaints.push({

      complaintId: String(complaintId),

      submittedDate: formatDate_(submittedDate),

      requestType:
        row[headerMap["Request Type"] - 1] || "",

      ward:
        row[headerMap["Ward Number"] - 1] || "",

      category:
        row[headerMap["Problem Category"] - 1] || "",

      status: status
    });
  });

  // MOST RECENT FIRST
  result.recentComplaints.reverse();

  result.recentComplaints =
    result.recentComplaints.slice(0, 10);

  return result;
}


/* ==================================================
   WARD-WISE DASHBOARD
================================================== */

function getWardWiseDashboardData() {

  verifyAdminAccess();

  const sheet = getGrievanceSheet_();

  const lastRow = sheet.getLastRow();

  const result = {
    wardSummary: [],
    wardDetails: {}
  };

  // INITIALIZE TEN WARDS
  for (let ward = 1; ward <= 10; ward++) {

    result.wardDetails[String(ward)] = {
      ward: ward,
      total: 0,
      pending: 0,
      underReview: 0,
      inProgress: 0,
      resolved: 0,
      suggestionCount: 0,
      complaints: []
    };
  }

  if (lastRow < 2) {

    result.wardSummary =
      Object.keys(result.wardDetails).map(function(key) {
        return result.wardDetails[key];
      });

    return result;
  }

  const headerMap = getHeaderMap_(sheet);

  const data = sheet
    .getRange(
      2,
      1,
      lastRow - 1,
      sheet.getLastColumn()
    )
    .getValues();

  data.forEach(function(row) {

    const complaintId =
      row[headerMap["Complaint ID"] - 1];

    if (!complaintId) {
      return;
    }

    const wardValue = String(
      row[headerMap["Ward Number"] - 1] || ""
    ).trim();

    const wardMatch = wardValue.match(/\d+/);

    if (!wardMatch) {
      return;
    }

    const wardNumber = String(
      parseInt(wardMatch[0], 10)
    );

    if (!result.wardDetails[wardNumber]) {

      result.wardDetails[wardNumber] = {
        ward: wardNumber,
        total: 0,
        pending: 0,
        underReview: 0,
        inProgress: 0,
        resolved: 0,
        suggestionCount: 0,
        complaints: []
      };
    }

    const wardData = result.wardDetails[wardNumber];

    wardData.total++;

    const status = normalizeStatus_(
      row[headerMap["Status"] - 1]
    );

    if (status === "Pending") {
      wardData.pending++;
    } else if (status === "Under Review") {
      wardData.underReview++;
    } else if (status === "In Progress") {
      wardData.inProgress++;
    } else if (status === "Resolved") {
      wardData.resolved++;
    }

    const requestType = String(
      row[headerMap["Request Type"] - 1] || ""
    ).trim();

    if (requestType.toLowerCase() === "suggestion") {
      wardData.suggestionCount++;
    }

    wardData.complaints.push({

      complaintId: String(complaintId),

      submittedDate: formatDate_(
        row[headerMap["Submitted Date"] - 1]
      ),

      name:
        row[headerMap["Name"] - 1] || "",

      category:
        row[headerMap["Problem Category"] - 1] || "",

      location:
        row[headerMap["Exact Location"] - 1] || "",

      status: status,

      description:
        row[headerMap["Problem Description"] - 1] || "",

      suggestions:
        row[headerMap["Development Suggestions"] - 1] || ""
    });
  });

  // BUILD WARD SUMMARY
  result.wardSummary = Object.keys(
    result.wardDetails
  )
    .sort(function(a, b) {
      return Number(a) - Number(b);
    })
    .map(function(key) {

      const ward = result.wardDetails[key];

      return {
        ward: ward.ward,
        total: ward.total,
        pending: ward.pending,
        underReview: ward.underReview,
        inProgress: ward.inProgress,
        resolved: ward.resolved,
        suggestionCount: ward.suggestionCount
      };
    });

  return result;
}


/* ==================================================
   CITIZEN STATUS TRACKING
   Complaint ID only. Returns no name, phone, or photo URL.
================================================== */
function checkComplaintStatus(complaintId) {
  const id = String(complaintId || "")
    .replace(/\u00A0/g, " ")
    .trim()
    .toUpperCase();

  if (!id) throw new Error("Please enter your Complaint ID.");

  const sheet = getGrievanceSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: false, message: "Complaint not found." };

  const map = getHeaderMap_(sheet);
  const rows = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const storedId = String(row[map["Complaint ID"] - 1] || "").trim().toUpperCase();
    if (storedId !== id) continue;

    const workflow = getCitizenWorkProgress_(id);
    return {
      success: true,
      complaintId: storedId,
      submittedDate: formatDate_(row[map["Submitted Date"] - 1]),
      ward: String(row[map["Ward Number"] - 1] || ""),
      category: String(row[map["Problem Category"] - 1] || ""),
      location: String(row[map["Exact Location"] - 1] || ""),
      status: String(row[map["Status"] - 1] || "Pending"),
      adminRemarks: String(row[map["Admin Remarks"] - 1] || ""),
      workStatus: workflow.workStatus,
      workRemarks: workflow.workRemarks,
      lastUpdated: formatDate_(row[map["Last Updated"] - 1])
    };
  }

  return { success: false, message: "Complaint not found. Please check the ID." };
}

function getCitizenWorkProgress_(complaintId) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName("Ward Member Workflow");
  if (!sheet || sheet.getLastRow() < 2) {
    return { workStatus: "Awaiting Assignment", workRemarks: "" };
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(function(v) { return String(v || "").trim(); });
  const idCol = headers.indexOf("Complaint ID");
  const statusCol = headers.indexOf("Work Status");
  const remarksCol = headers.indexOf("Work Remarks");
  if (idCol < 0) return { workStatus: "Awaiting Assignment", workRemarks: "" };

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idCol] || "").trim().toUpperCase() === complaintId) {
      return {
        workStatus: statusCol >= 0 ? String(values[i][statusCol] || "Not Started") : "Not Started",
        workRemarks: remarksCol >= 0 ? String(values[i][remarksCol] || "") : ""
      };
    }
  }
  return { workStatus: "Awaiting Assignment", workRemarks: "" };
}

function generateComplaintId_(dateValue) {
  const timestamp = Utilities.formatDate(
    dateValue,
    Session.getScriptTimeZone(),
    "yyyyMMdd-HHmmss"
  );
  const suffix = Utilities.getUuid().replace(/-/g, "").substring(0, 6).toUpperCase();
  return "POL-" + timestamp + "-" + suffix;
}


/* ==================================================
   SEARCH COMPLAINT BY ID
================================================== */

function searchComplaint(complaintId) {

  verifyAdminAccess();

  const searchId = String(complaintId || "")
    .replace(/\u00A0/g, " ")
    .trim()
    .toUpperCase();

  if (!searchId) {
    throw new Error("Please enter a Complaint ID.");
  }

  const sheet = getGrievanceSheet_();

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return null;
  }

  const headerMap = getHeaderMap_(sheet);

  const data = sheet
    .getRange(
      2,
      1,
      lastRow - 1,
      sheet.getLastColumn()
    )
    .getValues();

  for (let i = 0; i < data.length; i++) {

    const row = data[i];

    const storedId = String(
      row[headerMap["Complaint ID"] - 1] || ""
    )
      .replace(/\u00A0/g, " ")
      .trim()
      .toUpperCase();

    if (storedId === searchId) {

      return {

        complaintId: storedId,

        submittedDate: formatDate_(
          row[headerMap["Submitted Date"] - 1]
        ),

        requestType:
          row[headerMap["Request Type"] - 1] || "",

        name:
          row[headerMap["Name"] - 1] || "",

        phone: String(
          row[headerMap["Phone Number"] - 1] || ""
        ),

        ward:
          row[headerMap["Ward Number"] - 1] || "",

        category:
          row[headerMap["Problem Category"] - 1] || "",

        location:
          row[headerMap["Exact Location"] - 1] || "",

        description:
          row[headerMap["Problem Description"] - 1] || "",

        photoUrl:
          row[headerMap["Photo URL"] - 1] || "",

        suggestions:
          row[headerMap["Development Suggestions"] - 1] || "",

        status: normalizeStatus_(
          row[headerMap["Status"] - 1]
        ),

        adminRemarks:
          row[headerMap["Admin Remarks"] - 1] || "",

        lastUpdated: formatDate_(
          row[headerMap["Last Updated"] - 1]
        ),

        rowNumber: i + 2
      };
    }
  }

  return null;
}


/* ==================================================
   UPDATE COMPLAINT STATUS AND ADMIN REMARKS
================================================== */

function updateComplaintStatus(
  complaintId,
  newStatus,
  remarks
) {

  verifyAdminAccess();

  const allowedStatuses = [
    "Pending",
    "Submitted",
    "Under Review",
    "In Progress",
    "Resolved"
  ];

  const id = String(complaintId || "")
    .trim()
    .toUpperCase();

  const status = String(newStatus || "").trim();

  const adminRemarks = String(remarks || "").trim();

  if (!id) {
    throw new Error("Complaint ID is required.");
  }

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid complaint status.");
  }

  if (adminRemarks.length > 2000) {
    throw new Error("Remarks cannot exceed 2000 characters.");
  }

  const sheet = getGrievanceSheet_();

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    throw new Error("No complaints available.");
  }

  const headerMap = getHeaderMap_(sheet);

  const idColumn = headerMap["Complaint ID"];

  const ids = sheet
    .getRange(2, idColumn, lastRow - 1, 1)
    .getDisplayValues();

  for (let i = 0; i < ids.length; i++) {

    const storedId = String(ids[i][0] || "")
      .trim()
      .toUpperCase();

    if (storedId === id) {

      const rowNumber = i + 2;
      const now = new Date();

      const lock = LockService.getScriptLock();

      lock.waitLock(15000);

      try {

        sheet.getRange(
          rowNumber,
          headerMap["Status"]
        ).setValue(status);

        sheet.getRange(
          rowNumber,
          headerMap["Admin Remarks"]
        ).setValue(safeCell_(adminRemarks));

        sheet.getRange(
          rowNumber,
          headerMap["Last Updated"]
        )
          .setValue(now)
          .setNumberFormat("dd-MM-yyyy HH:mm:ss");

        SpreadsheetApp.flush();

      } finally {
        lock.releaseLock();
      }

      return {
        success: true,
        complaintId: id,
        status: status,
        remarks: adminRemarks,
        updatedAt: formatDate_(now)
      };
    }
  }

  throw new Error("Complaint ID not found.");
}


/* ==================================================
   PHOTO VALIDATION
================================================== */

function decodeAndValidatePhoto_(
  dataUrl,
  suppliedMimeType
) {

  const match = dataUrl.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  );

  if (!match) {
    throw new Error(
      "Photo must be a valid JPG, PNG or WEBP image."
    );
  }

  const mimeType = match[1];

  if (suppliedMimeType && suppliedMimeType !== mimeType) {
    throw new Error(
      "Photo file type does not match its data."
    );
  }

  const bytes = Utilities.base64Decode(match[2]);

  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) {
    throw new Error(
      "Photo must be larger than 0 bytes and no more than 5 MB."
    );
  }

  return {
    mimeType: mimeType,
    bytes: bytes
  };
}


/* ==================================================
   GOOGLE DRIVE PHOTO FOLDER
================================================== */

function getOrCreatePhotoFolder_() {

  const folders = DriveApp.getFoldersByName(
    PHOTO_FOLDER_NAME
  );

  return folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder(PHOTO_FOLDER_NAME);
}


/* ==================================================
   FORMULA INJECTION PROTECTION
================================================== */

function safeCell_(value) {

  const text = String(
    value == null ? "" : value
  );

  return /^[=+@\-]/.test(text)
    ? "'" + text
    : text;
}


/* ==================================================
   HTML OUTPUT ESCAPING
================================================== */

function escapeHtml_(value) {

  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


/* ==================================================
   JSON RESPONSE
================================================== */

function jsonResponse(data) {

  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}


/* ==================================================
   PERSISTENT IN-APP NOTIFICATIONS
   Notifications are stored in the same spreadsheet. No email,
   SMS, or OTP is sent by this subsystem.
================================================== */
const NOTIFICATION_SHEET_NAME = "In-App Notifications";
const NOTIFICATION_HEADERS = [
  "Notification ID", "Recipient Role", "Recipient Username",
  "Type", "Complaint ID", "Title", "Message", "Created At",
  "Is Read", "Read At"
];

function getNotificationSheet_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sheet = ss.getSheetByName(NOTIFICATION_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(NOTIFICATION_SHEET_NAME);
    sheet.getRange(1, 1, 1, NOTIFICATION_HEADERS.length).setValues([NOTIFICATION_HEADERS]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  const existing = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getDisplayValues()[0].map(v => String(v || "").trim());
  NOTIFICATION_HEADERS.forEach(header => {
    if (existing.indexOf(header) < 0) sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
  });
  const actual = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0].map(v => String(v || "").trim());
  if (NOTIFICATION_HEADERS.some((h, i) => actual[i] !== h)) {
    throw new Error("In-App Notifications headers do not match the required structure.");
  }
  return sheet;
}

function createInAppNotification_(item) {
  const sheet = getNotificationSheet_();
  const id = Utilities.getUuid();
  const row = [
    id, String(item.recipientRole || "").toUpperCase(),
    String(item.recipientUsername || "").trim().toLowerCase(),
    String(item.type || "GENERAL"), String(item.complaintId || ""),
    safeCell_(item.title || "Notification"), safeCell_(item.message || ""),
    new Date(), false, ""
  ];
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { sheet.appendRow(row); SpreadsheetApp.flush(); }
  finally { lock.releaseLock(); }
  return id;
}

function getNotificationsFor_(role, username, limit) {
  const sheet = getNotificationSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return { success: true, notifications: [], unreadCount: 0 };
  const values = sheet.getRange(2, 1, last - 1, NOTIFICATION_HEADERS.length).getValues();
  const targetRole = String(role || "").toUpperCase();
  const targetUser = String(username || "").trim().toLowerCase();
  const list = [];
  values.forEach((r, i) => {
    if (String(r[1] || "").toUpperCase() !== targetRole) return;
    if (String(r[2] || "").trim().toLowerCase() !== targetUser) return;
    list.push({
      notificationId: String(r[0]), type: String(r[3] || ""),
      complaintId: String(r[4] || ""), title: String(r[5] || ""),
      message: String(r[6] || ""), createdAt: formatDate_(r[7]),
      isRead: r[8] === true || String(r[8]).toLowerCase() === "true",
      rowNumber: i + 2
    });
  });
  list.reverse();
  const unreadCount = list.filter(n => !n.isRead).length;
  return { success: true, notifications: list.slice(0, Math.max(1, Number(limit) || 50)), unreadCount };
}

function getAdminNotifications(limit) {
  verifyAdminAccess();
  return getNotificationsFor_("PRESIDENT", "president", limit);
}

function getWardMemberNotifications(token, limit) {
  const session = requireWardMemberSession_(token);
  return getNotificationsFor_("WARD_MEMBER", session.username, limit);
}

function markNotificationRead(notificationId, token) {
  notificationId = String(notificationId || "").trim();
  if (!notificationId) throw new Error("Notification ID is required.");
  const sheet = getNotificationSheet_();
  const values = sheet.getDataRange().getValues();
  let role, username;
  if (token) {
    const session = requireWardMemberSession_(token);
    role = "WARD_MEMBER"; username = session.username;
  } else {
    verifyAdminAccess();
    role = "PRESIDENT"; username = "president";
  }
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (String(r[0]) !== notificationId) continue;
    if (String(r[1]).toUpperCase() !== role || String(r[2]).toLowerCase() !== username) {
      throw new Error("You are not authorized to update this notification.");
    }
    sheet.getRange(i + 1, 9).setValue(true);
    sheet.getRange(i + 1, 10).setValue(new Date());
    return { success: true };
  }
  throw new Error("Notification not found.");
}

/* ==================================================
   TEST FUNCTIONS
================================================== */

function testComplaintSearch() {

  const result = searchComplaint(
    "ENTER_A_VALID_COMPLAINT_ID"
  );

  Logger.log(JSON.stringify(result, null, 2));
}

function testComplaintStatusUpdate() {

  const result = updateComplaintStatus(
    "ENTER_A_VALID_COMPLAINT_ID",
    "Under Review",
    "Testing President dashboard status update."
  );

  Logger.log(JSON.stringify(result, null, 2));
}
