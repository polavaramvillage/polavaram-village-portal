
/************************************************************
 * POLAVARAM VILLAGE GALLERY — SEPARATE BACKEND
 * Uses a separate Apps Script project.
 * Does not modify the existing Management portal.
 ************************************************************/

const GALLERY_CONFIG = {
  SPREADSHEET_ID: '1-Z6MUxgRvRVW6VsAqBEU72YVkWU1Amx_5JjQQBTS28A',
  ADMIN_EMAIL: 'pvmadmin6@gmail.com',
  SHEET_NAME: 'Village Gallery',
  FOLDER_NAME: 'Polavaram Village Gallery',
  FOLDER_PROPERTY: 'GALLERY_FOLDER_ID',
  MAX_FILE_SIZE: 10 * 1024 * 1024,
  ALLOWED_TYPES: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm'
  ],
  HEADERS: [
    'ID',
    'FILE_NAME',
    'MEDIA_TYPE',
    'MIME_TYPE',
    'FILE_ID',
    'STATUS',
    'CREATED_AT'
  ]
};


/* =========================================================
   ROUTING
   Default: protected Gallery Admin page.
   ?mode=public: public read-only JSON / JSONP endpoint.
========================================================= */

function doGet(e) {
  const mode = e && e.parameter ? e.parameter.mode : '';

  if (mode === 'public') {
    return getPublicGalleryResponse_(e);
  }

  try {
    verifyGalleryAdmin_();

    return HtmlService
      .createHtmlOutputFromFile('gallery-admin')
      .setTitle('Polavaram Village — Gallery Admin');
  } catch (error) {
    return HtmlService.createHtmlOutput(
      '<h2>Gallery Access Error</h2><pre>' +
      String(error.message || error) +
      '</pre>'
    ).setTitle('Gallery Access Error');
  }
}


/* =========================================================
   ADMIN SECURITY
========================================================= */

function verifyGalleryAdmin_() {
  const activeEmail = String(
    Session.getActiveUser().getEmail() || ''
  ).toLowerCase().trim();

  const authorisedEmail = String(
    GALLERY_CONFIG.ADMIN_EMAIL
  ).toLowerCase().trim();

  if (!activeEmail || activeEmail !== authorisedEmail) {
    throw new Error(
      'Access denied. Sign in using the authorised administrator Google account.'
    );
  }

  return activeEmail;
}


function getGalleryAdminIdentity() {
  const email = verifyGalleryAdmin_();

  return {
    authorised: true,
    email: email
  };
}


/* =========================================================
   SHEET AND DRIVE FOLDER
========================================================= */

function getGallerySheet_() {
  const spreadsheet = SpreadsheetApp.openById(
    GALLERY_CONFIG.SPREADSHEET_ID
  );

  let sheet = spreadsheet.getSheetByName(
    GALLERY_CONFIG.SHEET_NAME
  );

  if (!sheet) {
    sheet = spreadsheet.insertSheet(
      GALLERY_CONFIG.SHEET_NAME
    );

    sheet.getRange(
      1,
      1,
      1,
      GALLERY_CONFIG.HEADERS.length
    ).setValues([GALLERY_CONFIG.HEADERS]);

    sheet.setFrozenRows(1);
  }

  return sheet;
}


function getGalleryFolder_() {
  const properties = PropertiesService.getScriptProperties();
  const savedId = properties.getProperty(
    GALLERY_CONFIG.FOLDER_PROPERTY
  );

  if (savedId) {
    try {
      return DriveApp.getFolderById(savedId);
    } catch (error) {
      properties.deleteProperty(
        GALLERY_CONFIG.FOLDER_PROPERTY
      );
    }
  }

  const folders = DriveApp.getFoldersByName(
    GALLERY_CONFIG.FOLDER_NAME
  );

  const folder = folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder(GALLERY_CONFIG.FOLDER_NAME);

  properties.setProperty(
    GALLERY_CONFIG.FOLDER_PROPERTY,
    folder.getId()
  );

  return folder;
}


/* =========================================================
   MEDIA DATA
========================================================= */

function galleryRowToObject_(row) {
  const fileId = String(row[4] || '');
  const mediaType = String(row[2] || '');

  const imageUrl =
    'https://drive.google.com/thumbnail?id=' +
    encodeURIComponent(fileId) +
    '&sz=w1200';

  return {
    id: String(row[0] || ''),
    fileName: String(row[1] || ''),
    mediaType: mediaType,
    mimeType: String(row[3] || ''),
    fileId: fileId,

    url: mediaType === 'video'
      ? 'https://drive.google.com/file/d/' +
        encodeURIComponent(fileId) + '/preview'
      : imageUrl,

    status: String(row[5] || ''),
    createdAt: row[6] instanceof Date
      ? row[6].toISOString()
      : String(row[6] || '')
  };
}


function getGalleryAdminMedia() {
  verifyGalleryAdmin_();

  const sheet = getGallerySheet_();
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) return [];

  const rows = sheet.getRange(
    2,
    1,
    lastRow - 1,
    GALLERY_CONFIG.HEADERS.length
  ).getValues();

  return rows.map(galleryRowToObject_);
}


/* =========================================================
   PUBLIC READ-ONLY ENDPOINT
========================================================= */

function getPublicGalleryMedia_() {
  const sheet = getGallerySheet_();
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) return [];

  const rows = sheet.getRange(
    2,
    1,
    lastRow - 1,
    GALLERY_CONFIG.HEADERS.length
  ).getValues();

  return rows
    .filter(function(row) {
      return String(row[5] || '').toLowerCase() === 'published';
    })
    .map(galleryRowToObject_);
}


function getPublicGalleryResponse_(e) {
  const result = {
    success: true,
    media: getPublicGalleryMedia_()
  };

  const callback = e && e.parameter
    ? String(e.parameter.callback || '')
    : '';

  if (callback) {
    if (!/^[a-zA-Z_$][0-9a-zA-Z_$\.]*$/.test(callback)) {
      throw new Error('Invalid callback name.');
    }

    return ContentService
      .createTextOutput(
        callback + '(' + JSON.stringify(result) + ');'
      )
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}


/* =========================================================
   ADMIN UPLOAD
========================================================= */

function uploadGalleryMedia(data) {
  verifyGalleryAdmin_();

  if (!data || !data.fileName || !data.mimeType || !data.data) {
    throw new Error('Please select a file to upload.');
  }

  const mimeType = String(data.mimeType).toLowerCase();

  if (GALLERY_CONFIG.ALLOWED_TYPES.indexOf(mimeType) === -1) {
    throw new Error('Unsupported file type.');
  }

  const base64 = String(data.data).replace(
    /^data:[^,]+,/,
    ''
  );

  const bytes = Utilities.base64Decode(base64);

  if (bytes.length > GALLERY_CONFIG.MAX_FILE_SIZE) {
    throw new Error('Maximum file size is 10 MB.');
  }

  const fileName = String(data.fileName)
    .replace(/[\\\/:*?"<>|]/g, '_')
    .trim();

  if (!fileName) {
    throw new Error('Invalid file name.');
  }

  const mediaType = mimeType.indexOf('video/') === 0
    ? 'video'
    : 'image';

  const blob = Utilities.newBlob(
    bytes,
    mimeType,
    fileName
  );

  const file = getGalleryFolder_().createFile(blob);

  file.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  const id = Utilities.getUuid();
  const createdAt = new Date();

  getGallerySheet_().appendRow([
    id,
    fileName,
    mediaType,
    mimeType,
    file.getId(),
    'Published',
    createdAt
  ]);

  return {
    success: true,
    message: 'Media uploaded successfully.',
    id: id
  };
}


/* =========================================================
   ADMIN DELETE
========================================================= */

function deleteGalleryMedia(mediaId) {
  verifyGalleryAdmin_();

  if (!mediaId) {
    throw new Error('Media ID is required.');
  }

  const sheet = getGallerySheet_();
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    throw new Error('Gallery is empty.');
  }

  const rows = sheet.getRange(
    2,
    1,
    lastRow - 1,
    GALLERY_CONFIG.HEADERS.length
  ).getValues();

  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(mediaId)) {
      const fileId = String(rows[i][4] || '');

      if (fileId) {
        DriveApp.getFileById(fileId).setTrashed(true);
      }

      sheet.deleteRow(i + 2);

      return {
        success: true,
        message: 'Media deleted successfully.'
      };
    }
  }

  throw new Error('Media not found.');
}


/* =========================================================
   ONE-TIME SETUP
========================================================= */

function setupVillageGallery() {
  verifyGalleryAdmin_();

  const folder = getGalleryFolder_();
  const sheet = getGallerySheet_();

  return {
    success: true,
    folder: folder.getName(),
    sheet: sheet.getName()
  };
}



function testGalleryAdminIdentity() {
  Logger.log(
    'ACTIVE EMAIL: ' + Session.getActiveUser().getEmail()
  );

  Logger.log(
    'EFFECTIVE EMAIL: ' + Session.getEffectiveUser().getEmail()
  );
}



function getGalleryAdminIdentity() {
  const email = verifyGalleryAdmin_();

  return {
    authorised: true,
    email: email
  };
}


function diagnoseGalleryImageAccess() {
  verifyGalleryAdmin_();

  const media = getPublicGalleryMedia_();

  media.forEach(function(item) {
    try {
      const file = DriveApp.getFileById(item.fileId);

      Logger.log({
        fileName: item.fileName,
        fileId: item.fileId,
        sharingAccess: String(file.getSharingAccess()),
        sharingPermission: String(file.getSharingPermission()),
        url: item.url
      });

    } catch (error) {
      Logger.log({
        fileName: item.fileName,
        fileId: item.fileId,
        error: String(error.message || error)
      });
    }
  });
}
