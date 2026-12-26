
/************************************************************
 * POLAVARAM VILLAGE – OCCASION WISHES SYSTEM
 *
 * Separate Google Apps Script project
 * Time zone: Asia/Kolkata
 *
 * Features:
 * - Create, view, edit and delete occasions
 * - Activate / deactivate occasions
 * - Secure admin access
 * - Admin HTML interface
 * - Public active-occasion JSON API
 ************************************************************/

const CONFIG = {
  PROJECT_NAME: 'Polavaram Occasion Wishes',
  SHEET_NAME: 'Occasions',
  TIME_ZONE: 'Asia/Kolkata',

  HEADERS: [
    'OCCASION_ID',
    'OCCASION_NAME',
    'TITLE_EN',
    'TITLE_TE',
    'MESSAGE_EN',
    'MESSAGE_TE',
    'IMAGE_URL',
    'START_DATE',
    'END_DATE',
    'DISPLAY_TYPE',
    'STATUS',
    'CREATED_AT',
    'UPDATED_AT'
  ]
};


/* =========================================================
   1. INITIAL SETUP
========================================================= */

function setupOccasionSystem() {
  const properties = PropertiesService.getScriptProperties();

  let spreadsheetId = properties.getProperty(
    'OCCASION_SPREADSHEET_ID'
  );

  let spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create(
      'Polavaram Village – Occasion Records'
    );

    properties.setProperty(
      'OCCASION_SPREADSHEET_ID',
      spreadsheet.getId()
    );
  }

  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.getSheets()[0];
    sheet.setName(CONFIG.SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(
      1,
      1,
      1,
      CONFIG.HEADERS.length
    ).setValues([CONFIG.HEADERS]);

    sheet.setFrozenRows(1);

    sheet.getRange(
      1,
      1,
      1,
      CONFIG.HEADERS.length
    ).setFontWeight('bold');

    sheet.autoResizeColumns(
      1,
      CONFIG.HEADERS.length
    );
  } else {
    const existingHeaders = sheet.getRange(
      1,
      1,
      1,
      CONFIG.HEADERS.length
    ).getValues()[0];

    const headersMatch = CONFIG.HEADERS.every(
      (header, index) => existingHeaders[index] === header
    );

    if (!headersMatch) {
      throw new Error(
        'The existing sheet headers do not match the expected structure. ' +
        'Please check the Occasions sheet before continuing.'
      );
    }
  }

  spreadsheet.setSpreadsheetTimeZone(CONFIG.TIME_ZONE);

  return {
    success: true,
    message: 'Occasion system is ready.',
    spreadsheetUrl: spreadsheet.getUrl()
  };
}


/* =========================================================
   2. ADMIN CONFIGURATION
========================================================= */

/**
 * Run manually from the Apps Script editor.
 * Replace or add authorized administrator email addresses.
 */
function configureOccasionAdmins() {
  const adminEmails = [
    'pvmadmin6@gmail.com'
  ];

  const cleanedEmails = adminEmails
    .map(email => String(email).trim().toLowerCase())
    .filter(Boolean);

  if (
    cleanedEmails.length === 0 ||
    cleanedEmails.some(email =>
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )
  ) {
    throw new Error(
      'Please provide valid administrator email addresses.'
    );
  }

  PropertiesService.getScriptProperties().setProperty(
    'OCCASION_ADMIN_EMAILS',
    JSON.stringify(cleanedEmails)
  );

  return {
    success: true,
    message: 'Admin email configuration saved.'
  };
}


/**
 * Verifies the signed-in Google account.
 *
 * Admin deployment must execute as the user accessing
 * the web app so the actual user's email can be checked.
 */
function verifyOccasionAdmin_() {
  const properties = PropertiesService.getScriptProperties();

  const configured = properties.getProperty(
    'OCCASION_ADMIN_EMAILS'
  );

  if (!configured) {
    throw new Error(
      'Admin access is not configured.'
    );
  }

  const allowedEmails = JSON.parse(configured);

  const currentEmail = String(
    Session.getActiveUser().getEmail() || ''
  ).trim().toLowerCase();

  if (!currentEmail) {
    throw new Error(
      'Unable to identify your Google account. ' +
      'Please use the admin deployment configured to execute as the accessing user.'
    );
  }

  if (!allowedEmails.includes(currentEmail)) {
    throw new Error(
      'Access denied. Your Google account is not an authorized administrator.'
    );
  }

  return true;
}


/* =========================================================
   3. SHEET ACCESS
========================================================= */

function getOccasionSheet_() {
  const id = PropertiesService.getScriptProperties()
    .getProperty('OCCASION_SPREADSHEET_ID');

  if (!id) {
    throw new Error(
      'Run setupOccasionSystem() first.'
    );
  }

  const spreadsheet = SpreadsheetApp.openById(id);

  const sheet = spreadsheet.getSheetByName(
    CONFIG.SHEET_NAME
  );

  if (!sheet) {
    throw new Error(
      'Occasions sheet was not found.'
    );
  }

  return sheet;
}


/* =========================================================
   4. DATA HELPERS
========================================================= */

function getOccasionColumnMap_() {
  const map = {};

  CONFIG.HEADERS.forEach((header, index) => {
    map[header] = index;
  });

  return map;
}


function validateOccasionData_(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid occasion information.');
  }

  const requiredFields = [
    'occasionName',
    'titleEn',
    'messageEn',
    'startDate',
    'endDate'
  ];

  requiredFields.forEach(field => {
    if (!String(data[field] || '').trim()) {
      throw new Error(
        'Please provide: ' + field
      );
    }
  });

  const start = parseOccasionDate_(data.startDate);
  const end = parseOccasionDate_(data.endDate);

  if (!start || !end) {
    throw new Error('Invalid start or end date.');
  }

  if (start.getTime() >= end.getTime()) {
    throw new Error(
      'End date and time must be later than start date and time.'
    );
  }

  const displayType = String(
    data.displayType || 'BANNER'
  ).toUpperCase();

  if (!['BANNER', 'POPUP'].includes(displayType)) {
    throw new Error(
      'Display type must be BANNER or POPUP.'
    );
  }

  const status = String(
    data.status || 'ACTIVE'
  ).toUpperCase();

  if (!['ACTIVE', 'INACTIVE'].includes(status)) {
    throw new Error(
      'Status must be ACTIVE or INACTIVE.'
    );
  }

  const imageUrl = String(data.imageUrl || '').trim();

  if (imageUrl) {
  const isValidImageUrl = /^https?:\/\/[^\s]+$/i.test(imageUrl);

  if (!isValidImageUrl) {
    throw new Error('Invalid image URL.');
  }
}
  return {
    occasionName: String(data.occasionName).trim(),
    titleEn: String(data.titleEn).trim(),
    titleTe: String(data.titleTe || '').trim(),
    messageEn: String(data.messageEn).trim(),
    messageTe: String(data.messageTe || '').trim(),
    imageUrl: imageUrl,
    startDate: start,
    endDate: end,
    displayType: displayType,
    status: status
  };
}


/**
 * Accepts a Date object or YYYY-MM-DDTHH:mm.
 * Interprets local datetime values using Asia/Kolkata.
 */
function parseOccasionDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value;
  }

  const text = String(value || '').trim();

  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
  );

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (
    month < 1 || month > 12 ||
    day < 1 || day > 31 ||
    hour < 0 || hour > 23 ||
    minute < 0 || minute > 59
  ) {
    return null;
  }

  const iso = Utilities.formatString(
    '%04d-%02d-%02d %02d:%02d',
    year,
    month,
    day,
    hour,
    minute
  );

  try {
    const date = Utilities.parseDate(
      iso,
      CONFIG.TIME_ZONE,
      'yyyy-MM-dd HH:mm'
    );

    const check = Utilities.formatDate(
      date,
      CONFIG.TIME_ZONE,
      'yyyy-MM-dd HH:mm'
    );

    return check === iso ? date : null;

  } catch (error) {
    return null;
  }
}


function formatOccasionDate_(value) {
  if (!(value instanceof Date) || isNaN(value.getTime())) {
    return '';
  }

  return Utilities.formatDate(
    value,
    CONFIG.TIME_ZONE,
    "yyyy-MM-dd'T'HH:mm"
  );
}
function rowToOccasion_(row, map) {
  return {
    occasionId: String(row[map.OCCASION_ID] || ''),
    occasionName: String(row[map.OCCASION_NAME] || ''),
    titleEn: String(row[map.TITLE_EN] || ''),
    titleTe: String(row[map.TITLE_TE] || ''),
    messageEn: String(row[map.MESSAGE_EN] || ''),
    messageTe: String(row[map.MESSAGE_TE] || ''),
    imageUrl: String(row[map.IMAGE_URL] || ''),

    startDate: formatOccasionDate_(
      row[map.START_DATE]
    ),

    endDate: formatOccasionDate_(
      row[map.END_DATE]
    ),

    displayType: String(row[map.DISPLAY_TYPE] || ''),
    status: String(row[map.STATUS] || ''),

    createdAt: formatAuditDate_(row[map.CREATED_AT]),
    updatedAt: formatAuditDate_(row[map.UPDATED_AT])
  };
}


function formatAuditDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(
      value,
      CONFIG.TIME_ZONE,
      'dd-MM-yyyy HH:mm:ss'
    );
  }

  return String(value || '');
}


/* =========================================================
   5. CREATE OCCASION
========================================================= */

function createOccasion(data) {
  verifyOccasionAdmin_();

  const occasion = validateOccasionData_(data);
  const sheet = getOccasionSheet_();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const now = new Date();

    const row = [
      Utilities.getUuid(),
      occasion.occasionName,
      occasion.titleEn,
      occasion.titleTe,
      occasion.messageEn,
      occasion.messageTe,
      occasion.imageUrl,
      occasion.startDate,
      occasion.endDate,
      occasion.displayType,
      occasion.status,
      now,
      now
    ];

    sheet.appendRow(row);

    return {
      success: true,
      message: 'Occasion created successfully.',
      occasionId: row[0]
    };

  } finally {
    lock.releaseLock();
  }
}


/* =========================================================
   6. LIST OCCASIONS – ADMIN
========================================================= */

/**
 * Returns an array because occasion-admin.html
 * expects an array in its success handler.
 */
function listOccasionsAdmin() {
  verifyOccasionAdmin_();

  const sheet = getOccasionSheet_();
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const map = getOccasionColumnMap_();

  return values.slice(1)
    .filter(row => row[map.OCCASION_ID])
    .map(row => rowToOccasion_(row, map));
}


/* =========================================================
   7. UPDATE OCCASION
========================================================= */

function updateOccasion(occasionId, data) {
  verifyOccasionAdmin_();

  if (!occasionId) {
    throw new Error('Occasion ID is required.');
  }

  const occasion = validateOccasionData_(data);
  const sheet = getOccasionSheet_();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const values = sheet.getDataRange().getValues();
    const map = getOccasionColumnMap_();

    for (let i = 1; i < values.length; i++) {
      if (
        String(values[i][map.OCCASION_ID]) ===
        String(occasionId)
      ) {
        const rowNumber = i + 1;
        const now = new Date();

        sheet.getRange(
          rowNumber,
          1,
          1,
          CONFIG.HEADERS.length
        ).setValues([[
          occasionId,
          occasion.occasionName,
          occasion.titleEn,
          occasion.titleTe,
          occasion.messageEn,
          occasion.messageTe,
          occasion.imageUrl,
          occasion.startDate,
          occasion.endDate,
          occasion.displayType,
          occasion.status,
          values[i][map.CREATED_AT],
          now
        ]]);

        return {
          success: true,
          message: 'Occasion updated successfully.'
        };
      }
    }

    throw new Error('Occasion not found.');

  } finally {
    lock.releaseLock();
  }
}


/* =========================================================
   8. ACTIVATE / DEACTIVATE OCCASION
========================================================= */

function setOccasionStatus(occasionId, status) {
  verifyOccasionAdmin_();

  if (!occasionId) {
    throw new Error('Occasion ID is required.');
  }

  const newStatus = String(status || '').toUpperCase();

  if (!['ACTIVE', 'INACTIVE'].includes(newStatus)) {
    throw new Error('Invalid occasion status.');
  }

  const sheet = getOccasionSheet_();
  const values = sheet.getDataRange().getValues();
  const map = getOccasionColumnMap_();

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][map.OCCASION_ID]) ===
      String(occasionId)
    ) {
      sheet.getRange(
        i + 1,
        map.STATUS + 1
      ).setValue(newStatus);

      sheet.getRange(
        i + 1,
        map.UPDATED_AT + 1
      ).setValue(new Date());

      return {
        success: true,
        message: 'Occasion status updated.'
      };
    }
  }

  throw new Error('Occasion not found.');
}


/* =========================================================
   9. DELETE OCCASION
========================================================= */

function deleteOccasion(occasionId) {
  verifyOccasionAdmin_();

  if (!occasionId) {
    throw new Error('Occasion ID is required.');
  }

  const sheet = getOccasionSheet_();
  const values = sheet.getDataRange().getValues();
  const map = getOccasionColumnMap_();

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][map.OCCASION_ID]) ===
      String(occasionId)
    ) {
      sheet.deleteRow(i + 1);

      return {
        success: true,
        message: 'Occasion deleted successfully.'
      };
    }
  }

  throw new Error('Occasion not found.');
}


/* =========================================================
   10. PUBLIC ACTIVE OCCASION API
========================================================= */

function getActiveOccasion() {
  const sheet = getOccasionSheet_();
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return {
      success: true,
      occasion: null
    };
  }

  const map = getOccasionColumnMap_();
  const now = new Date();

  const active = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];

    if (
      String(row[map.STATUS]).toUpperCase() !== 'ACTIVE'
    ) {
      continue;
    }

    const start = parseOccasionDate_(row[map.START_DATE]);
    const end = parseOccasionDate_(row[map.END_DATE]);

    if (!start || !end || start >= end) {
      continue;
    }

    if (now >= start && now <= end) {
      active.push(rowToOccasion_(row, map));
    }
  }

  if (active.length === 0) {
    return {
      success: true,
      occasion: null
    };
  }

  // Return the first matching active occasion.
  const item = active[0];

  return {
    success: true,
    occasion: {
      id: item.occasionId,
      name: item.occasionName,
      titleEn: item.titleEn,
      titleTe: item.titleTe,
      messageEn: item.messageEn,
      messageTe: item.messageTe,
      imageUrl: item.imageUrl,
      displayType: item.displayType
    }
  };
}


/* =========================================================
   11. WEB APPLICATION ROUTING
========================================================= */

/**
 * Public URL:
 *   /exec
 *   Returns active occasion JSON.
 *
 * Admin URL:
 *   /exec?admin=1
 *   Returns admin HTML only after authorization.
 *
 * IMPORTANT:
 * Use separate deployments for public and admin access.
 */

function doGet(e) {
  const parameters = e && e.parameter ? e.parameter : {};

  if (parameters.admin === '1') {
    try {
      verifyOccasionAdmin_();
      return HtmlService
        .createHtmlOutputFromFile('occasion-admin')
        .setTitle('Polavaram Village – Occasion Admin');
    } catch (error) {
      return HtmlService.createHtmlOutput(
        '<!DOCTYPE html>' +
        '<html><head><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>Admin Access Error</title></head>' +
        '<body style="font-family:Arial;padding:30px;color:#9b2929">' +
        '<h2>Admin Access Error</h2>' +
        '<p>' + escapeHtml_(error.message || error) + '</p>' +
        '</body></html>'
      ).setTitle('Admin Access Error');
    }
  }

  try {
    const result = getActiveOccasion();
    const callback = String(parameters.callback || '');

    if (callback) {
      if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(callback)) {
        return ContentService.createTextOutput('/* Invalid callback */')
          .setMimeType(ContentService.MimeType.JAVASCRIPT);
      }

      const json = JSON.stringify(result)
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');

      return ContentService.createTextOutput(callback + '(' + json + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    const failure = {
      success: false,
      occasion: null,
      message: String(error.message || error)
    };
    const callback = String(parameters.callback || '');

    if (callback && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(callback)) {
      return ContentService.createTextOutput(
        callback + '(' + JSON.stringify(failure) + ');'
      ).setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService.createTextOutput(JSON.stringify(failure))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

  
/* =========================================================
   12. HTML OUTPUT ESCAPING
========================================================= */

function escapeHtml_(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function testOccasionRecords() {
  verifyOccasionAdmin_();

  const sheet = getOccasionSheet_();
  const values = sheet.getDataRange().getValues();

  Logger.log("Spreadsheet: " + sheet.getParent().getName());
  Logger.log("Sheet: " + sheet.getName());
  Logger.log("Total rows: " + values.length);
  Logger.log("Occasion records: " + Math.max(0, values.length - 1));

  const records = listOccasionsAdmin();
  Logger.log("Records returned: " + records.length);
  Logger.log("Occasion names: " +
    records.map(record => record.occasionName).join(", "));
}

/* =========================================================
   13. OCCASION IMAGE UPLOAD
   Mobile Gallery + Computer File Upload
========================================================= */

const OCCASION_IMAGE_CONFIG = {
  FOLDER_NAME: "Polavaram Occasion Images",
  MAX_SIZE_BYTES: 5 * 1024 * 1024
};

function uploadOccasionImage(base64Data, mimeType, fileName) {
  verifyOccasionAdmin_();

  mimeType = String(mimeType || "").toLowerCase();
  fileName = String(fileName || "occasion-image").trim();

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(mimeType)) {
    throw new Error("Only JPG, PNG and WEBP images are allowed.");
  }

  if (!base64Data || typeof base64Data !== "string") {
    throw new Error("Image data is missing.");
  }

  const cleanBase64 = base64Data.replace(
    /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
    ""
  );

  const bytes = Utilities.base64Decode(cleanBase64);

  if (!bytes.length || bytes.length > OCCASION_IMAGE_CONFIG.MAX_SIZE_BYTES) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  const folder = getOccasionImageFolder_();
  const safeName = fileName.replace(/[^\w.\- ]/g, "_");

  const blob = Utilities.newBlob(bytes, mimeType, safeName);
  const file = folder.createFile(blob);

  file.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  return {
    success: true,
    fileId: file.getId(),
    imageUrl: "https://drive.google.com/uc?export=view&id=" +
      file.getId(),
    fileName: file.getName()
  };
}

function getOccasionImageFolder_() {
  const properties = PropertiesService.getScriptProperties();

  let folderId = properties.getProperty(
    "OCCASION_IMAGE_FOLDER_ID"
  );

  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (error) {
      properties.deleteProperty("OCCASION_IMAGE_FOLDER_ID");
    }
  }

  const folders = DriveApp.getFoldersByName(
    OCCASION_IMAGE_CONFIG.FOLDER_NAME
  );

  const folder = folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder(OCCASION_IMAGE_CONFIG.FOLDER_NAME);

  properties.setProperty(
    "OCCASION_IMAGE_FOLDER_ID",
    folder.getId()
  );

  return folder;
}