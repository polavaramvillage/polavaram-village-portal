
/************************************************************
 * POLAVARAM VILLAGE PANCHAYAT
 * NEWS & ANNOUNCEMENTS — DEDICATED BACKEND
 *
 * Project: Polavaram News & Announcements
 *
 * Features:
 * - Admin / President authentication
 * - Six approved announcement categories
 * - Draft and Published status
 * - Create, update and delete
 * - PDF and image uploads
 * - Public published-announcement API
 * - Dedicated Google Spreadsheet and Drive folder
 *
 * Deployment:
 * Execute as: User accessing the web app
 * Access: Only authorised Google accounts for management.
 ************************************************************/


/* =========================================================
   CONFIGURATION
========================================================= */

const NEWS_CONFIG = {
  PROJECT_NAME: 'Polavaram News & Announcements',

  SPREADSHEET_PROPERTY: 'NEWS_SPREADSHEET_ID',
  FOLDER_PROPERTY: 'NEWS_ATTACHMENT_FOLDER_ID',

  SPREADSHEET_NAME: 'Polavaram News & Announcements',
  FOLDER_NAME: 'Polavaram News Attachments',

  DEFAULT_ADMIN_EMAIL: 'pvmadmin6@gmail.com',

  MAX_FILE_SIZE: 10 * 1024 * 1024,
  MAX_TITLE_LENGTH: 180,
  MAX_DESCRIPTION_LENGTH: 10000,

  CATEGORIES: {
    latest: 'Latest Announcements',
    'gram-sabha': 'Gram Sabha Meetings',
    'public-notices': 'Public Notices',
    schemes: 'Government Schemes',
    events: 'Events & Programmes',
    tenders: 'Tenders & Quotations'
  },

  HEADERS: [
    'Announcement ID',
    'Title',
    'Description',
    'Category',
    'Publication Date',
    'Status',
    'Attachment URL',
    'Attachment Name',
    'Attachment Type',
    'Created By',
    'Created At',
    'Updated At'
  ],

  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
};


/* =========================================================
   WEB APP ENTRY POINT
========================================================= */

function doGet(e) {
  const params = e && e.parameter ? e.parameter : {};

  /*
   * Public JSONP endpoint.
   * Only published announcements are returned.
   *
   * Example:
   * ?action=publicNews&callback=myCallback
   */

  if (params.action === 'publicNews') {
    return getPublicNewsJsonp_(params.callback);
  }

  /*
   * Admin dashboard.
   * The dashboard is served only after Google account
   * authorisation has been verified.
   */

  try {
    verifyNewsManagementAccess_();

    return HtmlService
      .createHtmlOutputFromFile('NewsManagement')
      .setTitle('Polavaram News & Announcements — Management')
      .setXFrameOptionsMode(
        HtmlService.XFrameOptionsMode.DEFAULT
      );

  } catch (error) {
    return HtmlService.createHtmlOutput(
      '<!DOCTYPE html><html><head>' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>News Admin Access</title></head>' +
      '<body style="font-family:Arial,sans-serif;max-width:650px;margin:60px auto;padding:25px;line-height:1.7">' +
      '<h2>News Management — Access Denied</h2>' +
      '<p>' + escapeHtml_(error.message || error) + '</p>' +
      '<p>Please sign in with an authorised Google account.</p>' +
      '</body></html>'
    ).setTitle('News Management — Access Denied');
  }
}


/* =========================================================
   HTML ESCAPING
========================================================= */

function escapeHtml_(value) {
  return String(value || '').replace(/[&<>"']/g, function (c) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c];
  });
}


/* =========================================================
   SCRIPT PROPERTY HELPERS
========================================================= */

function getNewsProperty_(key, fallback) {
  const value = PropertiesService
    .getScriptProperties()
    .getProperty(key);

  return value || fallback || '';
}


/* =========================================================
   ADMIN / PRESIDENT ACCESS
========================================================= */

/*
 * Configure these properties under:
 * Project Settings → Script Properties
 *
 * NEWS_ADMIN_EMAILS:
 * pvmadmin6@gmail.com
 *
 * NEWS_PRESIDENT_EMAILS:
 * president-google-email@gmail.com
 *
 * Separate multiple addresses with commas.
 */

function verifyNewsManagementAccess_() {
  const activeEmail = String(
    Session.getActiveUser().getEmail() || ''
  ).trim().toLowerCase();

  const effectiveEmail = String(
    Session.getEffectiveUser().getEmail() || ''
  ).trim().toLowerCase();

  /*
   * ActiveUser is required for this deployment.
   * Do not use EffectiveUser as an authentication fallback:
   * it can identify the deployment owner rather than visitor.
   */

  if (!activeEmail) {
    throw new Error(
      'Google could not verify your account. Deploy the web app to execute as the user accessing it and sign in with an authorised Google account.'
    );
  }

  const adminEmails = String(
    getNewsProperty_(
      'NEWS_ADMIN_EMAILS',
      NEWS_CONFIG.DEFAULT_ADMIN_EMAIL
    )
  )
    .split(',')
    .map(function (email) {
      return email.trim().toLowerCase();
    })
    .filter(Boolean);

  const presidentEmails = String(
    getNewsProperty_('NEWS_PRESIDENT_EMAILS', '')
  )
    .split(',')
    .map(function (email) {
      return email.trim().toLowerCase();
    })
    .filter(Boolean);

  if (adminEmails.includes(activeEmail)) {
    return {
      email: activeEmail,
      role: 'ADMIN'
    };
  }

  if (presidentEmails.includes(activeEmail)) {
    return {
      email: activeEmail,
      role: 'PRESIDENT'
    };
  }

  throw new Error(
    'Access denied. This Google account is not authorised to manage News & Announcements.'
  );
}


function getNewsManagementIdentity() {
  const user = verifyNewsManagementAccess_();

  return {
    authorised: true,
    email: user.email,
    role: user.role
  };
}


/* =========================================================
   INITIAL SETUP
========================================================= */

/*
 * Run this function manually once from the Apps Script editor.
 *
 * It creates:
 * 1. A dedicated Google Spreadsheet.
 * 2. The News & Announcements sheet.
 * 3. A dedicated Google Drive attachment folder.
 *
 * It stores the IDs in Script Properties.
 */

function setupNewsAnnouncements() {
  const user = verifyNewsManagementAccess_();
  const properties = PropertiesService.getScriptProperties();

  let spreadsheet = null;

  const savedSpreadsheetId = properties.getProperty(
    NEWS_CONFIG.SPREADSHEET_PROPERTY
  );

  if (savedSpreadsheetId) {
    try {
      spreadsheet = SpreadsheetApp.openById(
        savedSpreadsheetId
      );
    } catch (error) {
      spreadsheet = null;
    }
  }

  if (!spreadsheet) {
    spreadsheet = SpreadsheetApp.create(
      NEWS_CONFIG.SPREADSHEET_NAME
    );

    properties.setProperty(
      NEWS_CONFIG.SPREADSHEET_PROPERTY,
      spreadsheet.getId()
    );
  }

  let sheet = spreadsheet.getSheetByName(
    'News & Announcements'
  );

  if (!sheet) {
    const sheets = spreadsheet.getSheets();

    if (
      sheets.length === 1 &&
      sheets[0].getLastRow() === 0 &&
      sheets[0].getName() === 'Sheet1'
    ) {
      sheet = sheets[0];
      sheet.setName('News & Announcements');
    } else {
      sheet = spreadsheet.insertSheet(
        'News & Announcements'
      );
    }
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(
      1,
      1,
      1,
      NEWS_CONFIG.HEADERS.length
    ).setValues([NEWS_CONFIG.HEADERS]);

    sheet.setFrozenRows(1);

    sheet.getRange(
      1,
      1,
      1,
      NEWS_CONFIG.HEADERS.length
    )
      .setFontWeight('bold')
      .setBackground('#075b25')
      .setFontColor('#ffffff');

    sheet.autoResizeColumns(
      1,
      NEWS_CONFIG.HEADERS.length
    );
  } else {
    const currentHeaders = sheet.getRange(
      1,
      1,
      1,
      NEWS_CONFIG.HEADERS.length
    ).getDisplayValues()[0];

    if (
      JSON.stringify(currentHeaders) !==
      JSON.stringify(NEWS_CONFIG.HEADERS)
    ) {
      throw new Error(
        'The existing News sheet has unexpected headers. No existing data was changed.'
      );
    }
  }

  let folder = null;

  const savedFolderId = properties.getProperty(
    NEWS_CONFIG.FOLDER_PROPERTY
  );

  if (savedFolderId) {
    try {
      folder = DriveApp.getFolderById(savedFolderId);
    } catch (error) {
      folder = null;
    }
  }

  if (!folder) {
    const folders = DriveApp.getFoldersByName(
      NEWS_CONFIG.FOLDER_NAME
    );

    folder = folders.hasNext()
      ? folders.next()
      : DriveApp.createFolder(
          NEWS_CONFIG.FOLDER_NAME
        );

    properties.setProperty(
      NEWS_CONFIG.FOLDER_PROPERTY,
      folder.getId()
    );
  }

  return {
    success: true,
    message: 'News & Announcements setup completed.',
    spreadsheetName: spreadsheet.getName(),
    spreadsheetUrl: spreadsheet.getUrl(),
    spreadsheetId: spreadsheet.getId(),
    sheetName: sheet.getName(),
    attachmentFolder: folder.getName(),
    attachmentFolderId: folder.getId(),
    signedInAs: user.email,
    role: user.role
  };
}


/* =========================================================
   SPREADSHEET ACCESS
========================================================= */

function getNewsSpreadsheet_() {
  const id = PropertiesService
    .getScriptProperties()
    .getProperty(NEWS_CONFIG.SPREADSHEET_PROPERTY);

  if (!id) {
    throw new Error(
      'News spreadsheet is not configured. Run setupNewsAnnouncements first.'
    );
  }

  return SpreadsheetApp.openById(id);
}


function getNewsSheet_() {
  const sheet = getNewsSpreadsheet_()
    .getSheetByName('News & Announcements');

  if (!sheet) {
    throw new Error(
      'News & Announcements sheet was not found. Run setupNewsAnnouncements.'
    );
  }

  return sheet;
}


function getNewsAttachmentFolder_() {
  const id = PropertiesService
    .getScriptProperties()
    .getProperty(NEWS_CONFIG.FOLDER_PROPERTY);

  if (!id) {
    throw new Error(
      'News attachment folder is not configured.'
    );
  }

  return DriveApp.getFolderById(id);
}


/* =========================================================
   DATA VALIDATION
========================================================= */

function validateNewsAnnouncement_(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Announcement information is missing.');
  }

  const title = String(data.title || '').trim();
  const description = String(data.description || '').trim();
  const category = String(data.category || '').trim();
  const publicationDate = String(
    data.publicationDate || ''
  ).trim();

  const status = String(
    data.status || 'DRAFT'
  ).trim().toUpperCase();

  if (
    !title ||
    title.length > NEWS_CONFIG.MAX_TITLE_LENGTH
  ) {
    throw new Error(
      'Enter a title of 1 to 180 characters.'
    );
  }

  if (
    !description ||
    description.length > NEWS_CONFIG.MAX_DESCRIPTION_LENGTH
  ) {
    throw new Error(
      'Enter announcement details of up to 10,000 characters.'
    );
  }

  if (!Object.prototype.hasOwnProperty.call(
    NEWS_CONFIG.CATEGORIES,
    category
  )) {
    throw new Error('Select one of the six approved categories.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(publicationDate)) {
    throw new Error('Enter a valid publication date.');
  }

  const date = new Date(publicationDate + 'T00:00:00Z');

  if (
    isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== publicationDate
  ) {
    throw new Error('The publication date is invalid.');
  }

  if (!['DRAFT', 'PUBLISHED'].includes(status)) {
    throw new Error('Invalid announcement status.');
  }

  const attachmentUrl = String(
    data.attachmentUrl || ''
  ).trim();

  const attachmentName = String(
    data.attachmentName || ''
  ).trim();

  const attachmentType = String(
    data.attachmentType || ''
  ).trim().toLowerCase();

  if (attachmentUrl) {
    if (
      !/^https:\/\/drive\.google\.com\//i.test(
        attachmentUrl
      )
    ) {
      throw new Error('Invalid attachment URL.');
    }

    if (!NEWS_CONFIG.ALLOWED_MIME_TYPES.includes(
      attachmentType
    )) {
      throw new Error('Invalid attachment file type.');
    }
  } else if (attachmentName || attachmentType) {
    throw new Error('Attachment information is incomplete.');
  }

  return {
    title: title,
    description: description,
    category: category,
    publicationDate: publicationDate,
    status: status,
    attachmentUrl: attachmentUrl,
    attachmentName: attachmentName,
    attachmentType: attachmentType
  };
}


/* =========================================================
   CREATE / UPDATE ANNOUNCEMENT
========================================================= */

function saveNewsAnnouncement(data) {
  const user = verifyNewsManagementAccess_();
  const item = validateNewsAnnouncement_(data);

  const sheet = getNewsSheet_();
  const lock = LockService.getScriptLock();

  lock.waitLock(20000);

  try {
    const values = sheet.getDataRange().getValues();
    const now = new Date();

    const id = String(data.id || '').trim();

    if (id) {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === id) {
          const createdAt = values[i][10] || now;

          sheet.getRange(
            i + 1,
            1,
            1,
            NEWS_CONFIG.HEADERS.length
          ).setValues([[
            id,
            item.title,
            item.description,
            item.category,
            item.publicationDate,
            item.status,
            item.attachmentUrl,
            item.attachmentName,
            item.attachmentType,
            values[i][9] || user.email,
            createdAt,
            now
          ]]);

          return {
            success: true,
            id: id,
            status: item.status,
            message: 'Announcement updated successfully.'
          };
        }
      }

      throw new Error('Announcement not found.');
    }

    const newId = 'NEWS-' +
      Utilities.getUuid().substring(0, 8).toUpperCase();

    sheet.appendRow([
      newId,
      item.title,
      item.description,
      item.category,
      item.publicationDate,
      item.status,
      item.attachmentUrl,
      item.attachmentName,
      item.attachmentType,
      user.email,
      now,
      now
    ]);

    return {
      success: true,
      id: newId,
      status: item.status,
      message: item.status === 'PUBLISHED'
        ? 'Announcement published successfully.'
        : 'Announcement saved as draft.'
    };

  } finally {
    lock.releaseLock();
  }
}


/* =========================================================
   ADMIN ANNOUNCEMENT LIST
========================================================= */

function getAllNewsAnnouncements() {
  verifyNewsManagementAccess_();

  const values = getNewsSheet_()
    .getDataRange()
    .getValues();

  if (values.length <= 1) {
    return [];
  }

  return values.slice(1)
    .filter(row => row[0])
    .map(row => ({
      id: String(row[0]),
      title: String(row[1]),
      description: String(row[2]),
      category: String(row[3]),
      publicationDate: formatNewsDate_(row[4]),
      status: String(row[5]),
      attachmentUrl: String(row[6] || ''),
      attachmentName: String(row[7] || ''),
      attachmentType: String(row[8] || ''),
      createdBy: String(row[9] || '')
    }))
    .sort((a, b) =>
      b.publicationDate.localeCompare(a.publicationDate)
    );
}


/* =========================================================
   PUBLIC ANNOUNCEMENT LIST
========================================================= */

function getPublicNewsAnnouncements() {
  const values = getNewsSheet_()
    .getDataRange()
    .getValues();

  if (values.length <= 1) {
    return [];
  }

  return values.slice(1)
    .filter(row =>
      row[0] &&
      String(row[5]).toUpperCase() === 'PUBLISHED'
    )
    .map(row => ({
      id: String(row[0]),
      title: String(row[1]),
      description: String(row[2]),
      category: String(row[3]),
      categoryLabel:
        NEWS_CONFIG.CATEGORIES[String(row[3])] || '',
      publicationDate: formatNewsDate_(row[4]),
      status: 'PUBLISHED',
      attachmentUrl: String(row[6] || ''),
      attachmentName: String(row[7] || ''),
      attachmentType: String(row[8] || '')
    }))
    .sort((a, b) =>
      b.publicationDate.localeCompare(a.publicationDate)
    );
}


function formatNewsDate_(value) {
  if (!value) return '';

  if (value instanceof Date) {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      'yyyy-MM-dd'
    );
  }

  return String(value).trim();
}


/* =========================================================
   PUBLIC JSONP ENDPOINT
========================================================= */

/*
 * This endpoint is for static website pages such as:
 * news.html and home.html.
 *
 * JSONP is used because ordinary cross-origin fetch requests
 * to Apps Script web apps are subject to browser CORS rules.
 *
 * Example:
 * /exec?action=publicNews&callback=receivePolavaramNews
 *
 * Only published records are returned.
 */

function getPublicNewsJsonp_(callback) {
  const callbackName = String(callback || '');

  if (
    !/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callbackName) ||
    callbackName.length > 100
  ) {
    return ContentService
      .createTextOutput('Invalid callback')
      .setMimeType(ContentService.MimeType.TEXT);
  }

  try {
    const result = getPublicNewsAnnouncements();

    const payload = JSON.stringify({
      success: true,
      announcements: result
    });

    return ContentService
      .createTextOutput(
        callbackName + '(' + payload + ');'
      )
      .setMimeType(ContentService.MimeType.JAVASCRIPT);

  } catch (error) {
    const payload = JSON.stringify({
      success: false,
      message: 'Unable to load announcements.'
    });

    return ContentService
      .createTextOutput(
        callbackName + '(' + payload + ');'
      )
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
}


/* =========================================================
   DELETE ANNOUNCEMENT
========================================================= */

function deleteNewsAnnouncement(announcementId) {
  verifyNewsManagementAccess_();

  const id = String(announcementId || '').trim();

  if (!id) {
    throw new Error('Announcement ID is missing.');
  }

  const sheet = getNewsSheet_();
  const lock = LockService.getScriptLock();

  lock.waitLock(20000);

  try {
    const values = sheet.getDataRange().getValues();

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === id) {
        sheet.deleteRow(i + 1);

        return {
          success: true,
          message: 'Announcement deleted successfully.'
        };
      }
    }

    throw new Error('Announcement not found.');

  } finally {
    lock.releaseLock();
  }
}


/* =========================================================
   ATTACHMENT UPLOAD
========================================================= */

function uploadNewsAttachment(fileData) {
  verifyNewsManagementAccess_();

  if (
    !fileData ||
    !fileData.base64 ||
    !fileData.fileName
  ) {
    throw new Error('Select a PDF or image to upload.');
  }

  const mimeType = String(
    fileData.mimeType || ''
  ).toLowerCase();

  if (!NEWS_CONFIG.ALLOWED_MIME_TYPES.includes(mimeType)) {
    throw new Error(
      'Only PDF, JPG, PNG and WEBP files are allowed.'
    );
  }

  const base64 = String(fileData.base64)
    .replace(/^data:[^,]+,/, '');

  const bytes = Utilities.base64Decode(base64);

  if (!bytes.length) {
    throw new Error('The selected file is empty.');
  }

  if (bytes.length > NEWS_CONFIG.MAX_FILE_SIZE) {
    throw new Error('File size must not exceed 10 MB.');
  }

  const safeName = String(fileData.fileName)
    .replace(/[\\/:*?"<>|#%{}~&]/g, '_')
    .substring(0, 120);

  const blob = Utilities.newBlob(
    bytes,
    mimeType,
    safeName
  );

  const folder = getNewsAttachmentFolder_();
  const file = folder.createFile(blob);

  /*
   * News attachments are intended for public visitors.
   * Anyone with the link can view the attachment.
   * Do not upload confidential or personal documents.
   */

  file.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  return {
    success: true,
    fileId: file.getId(),
    fileName: safeName,
    mimeType: mimeType,
    fileUrl: file.getUrl(),
    downloadUrl:
      'https://drive.google.com/uc?export=download&id=' +
      file.getId()
  };
}


/* =========================================================
   DIAGNOSTICS
========================================================= */

function testNewsManagementIdentity() {
  const result = getNewsManagementIdentity();

  Logger.log(JSON.stringify(result, null, 2));

  return result;
}


function testNewsSetup() {
  const result = setupNewsAnnouncements();

  Logger.log(JSON.stringify(result, null, 2));

  return result;
}


function testPublicNews() {
  const result = getPublicNewsAnnouncements();

  Logger.log(JSON.stringify(result, null, 2));

  return result;
}
