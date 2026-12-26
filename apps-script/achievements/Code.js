
/***************************************************************
 * POLAVARAM VILLAGE PANCHAYAT
 * ACHIEVEMENTS & AWARDS — BACKEND
 *
 * Google Apps Script
 ***************************************************************/

const CONFIG = {
  SPREADSHEET_NAME: "Polavaram Achievements",
  SHEET_NAME: "Achievements",
  DRIVE_FOLDER_NAME: "Polavaram Achievement Documents",

  // Authorised administrator
  ADMIN_EMAILS: [
    "pvmadmin6@gmail.com"
  ],

  MAX_FILE_SIZE_MB: 10,

  HEADERS: [
    "ID",
    "PERSON_NAME",
    "SCHOOL_OR_ORGANISATION",
    "CATEGORY",
    "SPORT_OR_EVENT",
    "ACHIEVEMENT",
    "COMPETITION_LEVEL",
    "YEAR",
    "ISSUING_AUTHORITY",
    "DESCRIPTION",
    "PHOTO_FILE_ID",
    "PHOTO_URL",
    "CERTIFICATE_FILE_ID",
    "CERTIFICATE_URL",
    "STATUS",
    "CREATED_AT",
    "UPDATED_AT"
  ]
};


/***************************************************************
 * 1. INITIAL SETUP
 *
 * Run this function manually once from Apps Script.
 ***************************************************************/

function setupAchievementsSystem() {
  const properties = PropertiesService.getScriptProperties();

  let spreadsheetId = properties.getProperty("ACHIEVEMENTS_SPREADSHEET_ID");
  let folderId = properties.getProperty("ACHIEVEMENTS_FOLDER_ID");

  let spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
    spreadsheetId = spreadsheet.getId();
    properties.setProperty("ACHIEVEMENTS_SPREADSHEET_ID", spreadsheetId);
  }

  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.getSheets()[0];
    sheet.setName(CONFIG.SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, CONFIG.HEADERS.length)
      .setValues([CONFIG.HEADERS]);

    sheet.getRange(1, 1, 1, CONFIG.HEADERS.length)
      .setFontWeight("bold")
      .setBackground("#075b25")
      .setFontColor("#ffffff");

    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, CONFIG.HEADERS.length);
  }

  if (folderId) {
    DriveApp.getFolderById(folderId);
  } else {
    const folder = DriveApp.createFolder(CONFIG.DRIVE_FOLDER_NAME);
    folderId = folder.getId();

    properties.setProperty("ACHIEVEMENTS_FOLDER_ID", folderId);
  }

  return {
    success: true,
    message: "Achievements system setup completed.",
    spreadsheetUrl: spreadsheet.getUrl(),
    folderUrl: DriveApp.getFolderById(folderId).getUrl()
  };
}


/***************************************************************
 * 2. WEB APP ENTRY POINT
 *
 * Public API:
 *   ?action=public
 *   ?action=public&callback=myCallback
 *
 * Admin dashboard:
 *   ?page=admin
 ***************************************************************/

function doGet(e) {
  const params = (e && e.parameter) || {};

  if (params.page === "admin") {
    requireAdmin_();

    return HtmlService
      .createHtmlOutputFromFile("achievements-admin")
      .setTitle("Polavaram Achievements Admin")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  }

  if (params.action === "public") {
    const result = getPublishedAchievements_();

    const callback = String(params.callback || "");

    if (callback) {
      if (!/^[a-zA-Z_$][0-9a-zA-Z_$\.]*$/.test(callback)) {
        return ContentService.createTextOutput(
          JSON.stringify({
            success: false,
            message: "Invalid callback."
          })
        ).setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(
        callback + "(" + JSON.stringify(result) + ");"
      ).setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService.createTextOutput(
      JSON.stringify(result)
    ).setMimeType(ContentService.MimeType.JSON);
  }

  return HtmlService.createHtmlOutput(
    "<h2>Polavaram Achievements & Awards</h2>" +
    "<p>Achievements service is running.</p>"
  );
}


/***************************************************************
 * 3. ADMIN IDENTITY AND SECURITY
 ***************************************************************/

function getCurrentAdmin() {
  const email = Session.getActiveUser().getEmail();

  if (!email || !isAuthorisedAdmin_(email)) {
    throw new Error("Unauthorised access. Administrator login required.");
  }

  return {
    success: true,
    email: email
  };
}


function requireAdmin_() {
  const email = Session.getActiveUser().getEmail();

  if (!email || !isAuthorisedAdmin_(email)) {
    throw new Error("Access denied. You are not an authorised administrator.");
  }

  return email;
}


function isAuthorisedAdmin_(email) {
  return CONFIG.ADMIN_EMAILS.some(function (adminEmail) {
    return String(adminEmail).toLowerCase() ===
      String(email).toLowerCase();
  });
}


/***************************************************************
 * 4. SHEET HELPERS
 ***************************************************************/

function getAchievementsSheet_() {
  const id = PropertiesService.getScriptProperties()
    .getProperty("ACHIEVEMENTS_SPREADSHEET_ID");

  if (!id) {
    throw new Error("Run setupAchievementsSystem() first.");
  }

  const spreadsheet = SpreadsheetApp.openById(id);
  const sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    throw new Error("Achievements sheet not found.");
  }

  return sheet;
}


function getFolder_() {
  const id = PropertiesService.getScriptProperties()
    .getProperty("ACHIEVEMENTS_FOLDER_ID");

  if (!id) {
    throw new Error("Achievement Drive folder not found. Run setup first.");
  }

  return DriveApp.getFolderById(id);
}


function getAllRecords_() {
  const sheet = getAchievementsSheet_();
  const values = sheet.getDataRange().getValues();

  if (values.length <= 1) {
    return [];
  }

  const headers = values[0];

  return values.slice(1).map(function (row, index) {
    const record = {};

    headers.forEach(function (header, column) {
      record[header] = row[column];
    });

    record._row = index + 2;

    return record;
  }).filter(function (record) {
    return record.ID;
  });
}


function recordToPublicObject_(record) {
  return {
    id: String(record.ID || ""),
    personName: String(record.PERSON_NAME || ""),
    school: String(record.SCHOOL_OR_ORGANISATION || ""),
    category: String(record.CATEGORY || ""),
    sportOrEvent: String(record.SPORT_OR_EVENT || ""),
    achievement: String(record.ACHIEVEMENT || ""),
    competitionLevel: String(record.COMPETITION_LEVEL || ""),
    year: String(record.YEAR || ""),
    issuingAuthority: String(record.ISSUING_AUTHORITY || ""),
    description: String(record.DESCRIPTION || ""),
    photoUrl: String(record.PHOTO_URL || ""),
    certificateUrl: String(record.CERTIFICATE_URL || ""),
    status: String(record.STATUS || "")
  };
}


/***************************************************************
 * 5. PUBLIC ACHIEVEMENTS
 ***************************************************************/

function getPublishedAchievements_() {
  try {
    const records = getAllRecords_()
      .filter(function (record) {
        return String(record.STATUS).toUpperCase() === "PUBLISHED";
      })
      .map(recordToPublicObject_);

    return {
      success: true,
      achievements: records
    };

  } catch (error) {
    return {
      success: false,
      message: error.message,
      achievements: []
    };
  }
}


/***************************************************************
 * 6. ADMIN — VIEW ALL RECORDS
 ***************************************************************/


function adminGetAchievements() {
  requireAdmin_();

  const achievements = getAllRecords_().map(function (record) {
    const result = recordToPublicObject_(record);

    result.createdAt = record.CREATED_AT
      ? String(record.CREATED_AT)
      : "";

    result.updatedAt = record.UPDATED_AT
      ? String(record.UPDATED_AT)
      : "";

    return result;
  });

  return {
    success: true,
    achievements: achievements
  };
}



/***************************************************************
 * 7. ADMIN — ADD ACHIEVEMENT
 ***************************************************************/

function adminAddAchievement(data) {
  requireAdmin_();

  validateAchievement_(data);

  const sheet = getAchievementsSheet_();
  const lock = LockService.getScriptLock();

  lock.waitLock(15000);

  try {
    const id = "ACH-" + Utilities.getUuid()
      .replace(/-/g, "")
      .substring(0, 10)
      .toUpperCase();

    const now = new Date();

    const row = [
      id,
      cleanText_(data.personName),
      cleanText_(data.school),
      cleanText_(data.category),
      cleanText_(data.sportOrEvent),
      cleanText_(data.achievement),
      cleanText_(data.competitionLevel),
      cleanText_(data.year),
      cleanText_(data.issuingAuthority),
      cleanText_(data.description),
      "",
      "",
      "",
      "",
      "PENDING",
      now,
      now
    ];

    sheet.appendRow(row);

    return {
      success: true,
      id: id,
      message: "Achievement saved as pending verification."
    };

  } finally {
    lock.releaseLock();
  }
}


/***************************************************************
 * 8. ADMIN — UPDATE ACHIEVEMENT
 ***************************************************************/

function adminUpdateAchievement(id, data) {
  requireAdmin_();

  validateAchievement_(data);

  const sheet = getAchievementsSheet_();
  const record = findRecord_(id);

  if (!record) {
    throw new Error("Achievement record not found.");
  }

  const row = record._row;

  const existing = sheet.getRange(row, 1, 1, CONFIG.HEADERS.length)
    .getValues()[0];

  existing[1] = cleanText_(data.personName);
  existing[2] = cleanText_(data.school);
  existing[3] = cleanText_(data.category);
  existing[4] = cleanText_(data.sportOrEvent);
  existing[5] = cleanText_(data.achievement);
  existing[6] = cleanText_(data.competitionLevel);
  existing[7] = cleanText_(data.year);
  existing[8] = cleanText_(data.issuingAuthority);
  existing[9] = cleanText_(data.description);
  existing[16] = new Date();

  // Editing a record sends it back for verification.
  existing[14] = "PENDING";

  sheet.getRange(row, 1, 1, CONFIG.HEADERS.length)
    .setValues([existing]);

  return {
    success: true,
    message: "Record updated and returned to pending verification."
  };
}


/***************************************************************
 * 9. ADMIN — VERIFY AND PUBLISH
 ***************************************************************/

function adminPublishAchievement(id) {
  requireAdmin_();

  const sheet = getAchievementsSheet_();
  const record = findRecord_(id);

  if (!record) {
    throw new Error("Achievement record not found.");
  }

  sheet.getRange(record._row, 15).setValue("PUBLISHED");
  sheet.getRange(record._row, 17).setValue(new Date());

  return {
    success: true,
    message: "Achievement published successfully."
  };
}


function adminUnpublishAchievement(id) {
  requireAdmin_();

  const sheet = getAchievementsSheet_();
  const record = findRecord_(id);

  if (!record) {
    throw new Error("Achievement record not found.");
  }

  sheet.getRange(record._row, 15).setValue("PENDING");
  sheet.getRange(record._row, 17).setValue(new Date());

  return {
    success: true,
    message: "Achievement unpublished."
  };
}


/***************************************************************
 * 10. ADMIN — DELETE ACHIEVEMENT
 ***************************************************************/

function adminDeleteAchievement(id) {
  requireAdmin_();

  const sheet = getAchievementsSheet_();
  const record = findRecord_(id);

  if (!record) {
    throw new Error("Achievement record not found.");
  }

  // Remove uploaded files associated with this record.
  [record.PHOTO_FILE_ID, record.CERTIFICATE_FILE_ID]
    .forEach(function (fileId) {
      if (fileId) {
        try {
          DriveApp.getFileById(String(fileId)).setTrashed(true);
        } catch (error) {
          // Continue deleting the record if a file is already unavailable.
        }
      }
    });

  sheet.deleteRow(record._row);

  return {
    success: true,
    message: "Achievement deleted."
  };
}


/***************************************************************
 * 11. ADMIN — UPLOAD PHOTO OR CERTIFICATE
 *
 * Expected data:
 * {
 *   id: "ACH-...",
 *   fileName: "certificate.pdf",
 *   mimeType: "application/pdf",
 *   base64: "..."
 *   fileType: "PHOTO" or "CERTIFICATE"
 * }
 ***************************************************************/

function adminUploadAchievementFile(data) {
  requireAdmin_();

  if (!data || !data.id || !data.base64 || !data.fileName) {
    throw new Error("Missing upload information.");
  }

  const record = findRecord_(data.id);

  if (!record) {
    throw new Error("Achievement record not found.");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf"
  ];

  const mimeType = String(data.mimeType || "").toLowerCase();

  if (!allowedTypes.includes(mimeType)) {
    throw new Error("Only JPG, PNG, WEBP and PDF files are allowed.");
  }

  const bytes = Utilities.base64Decode(data.base64);

  if (bytes.length > CONFIG.MAX_FILE_SIZE_MB * 1024 * 1024) {
    throw new Error("File size exceeds the 10 MB limit.");
  }

  const fileType = String(data.fileType || "").toUpperCase();

  if (fileType === "PHOTO" && !mimeType.startsWith("image/")) {
    throw new Error("Please upload an image for the photograph.");
  }

  if (fileType === "CERTIFICATE" &&
      !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new Error("Unsupported certificate format.");
  }

  if (!["PHOTO", "CERTIFICATE"].includes(fileType)) {
    throw new Error("Invalid file type.");
  }

  const safeName = String(data.fileName)
    .replace(/[^\w.\- ]/g, "_")
    .substring(0, 120);

  const blob = Utilities.newBlob(bytes, mimeType, safeName);
  const file = getFolder_().createFile(blob);

  // Public display/download requires link-view access.
  file.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  const sheet = getAchievementsSheet_();
  const row = record._row;

  if (fileType === "PHOTO") {
    if (record.PHOTO_FILE_ID) {
      try {
        DriveApp.getFileById(String(record.PHOTO_FILE_ID)).setTrashed(true);
      } catch (error) {}
    }

    sheet.getRange(row, 11).setValue(file.getId());
    sheet.getRange(row, 12).setValue(
      "https://drive.google.com/uc?export=view&id=" + file.getId()
    );

  } else {
    if (record.CERTIFICATE_FILE_ID) {
      try {
        DriveApp.getFileById(String(record.CERTIFICATE_FILE_ID)).setTrashed(true);
      } catch (error) {}
    }

    sheet.getRange(row, 13).setValue(file.getId());
    sheet.getRange(row, 14).setValue(file.getUrl());
  }

  sheet.getRange(row, 17).setValue(new Date());

  return {
    success: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    message: fileType + " uploaded successfully."
  };
}


/***************************************************************
 * 12. VALIDATION AND HELPERS
 ***************************************************************/

function validateAchievement_(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid achievement details.");
  }

  const requiredFields = [
    "personName",
    "school",
    "category",
    "achievement",
    "year"
  ];

  requiredFields.forEach(function (field) {
    if (!String(data[field] || "").trim()) {
      throw new Error("Please provide: " + field);
    }
  });

  const year = String(data.year).trim();

  if (!/^\d{4}$/.test(year)) {
    throw new Error("Enter the year in YYYY format.");
  }

  const currentYear = new Date().getFullYear();

  if (Number(year) < 1900 || Number(year) > currentYear + 1) {
    throw new Error("Please enter a valid achievement year.");
  }
}


function cleanText_(value) {
  return String(value || "").trim().substring(0, 2000);
}


function findRecord_(id) {
  const records = getAllRecords_();

  return records.find(function (record) {
    return String(record.ID) === String(id);
  }) || null;
}
