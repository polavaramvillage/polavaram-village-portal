/************************************************************
 * POLAVARAM VILLAGE DEVELOPMENT
 * ADMIN BACKEND
 *
 * Existing:
 *  - Development Projects CRUD
 *  - Project photo upload
 *  - Admin identity verification
 *
 * New:
 *  - Employment Scheme Summary
 *  - Monthly Employment Reports
 *  - Employment Scheme Works
 *
 * All write operations require authorised admin access.
 ************************************************************/


const VD_CONFIG = {

  SPREADSHEET_ID:
    '1-Z6MUxgRvRVW6VsAqBEU72YVkWU1Amx_5JjQQBTS28A',

  SHEET_NAME:
    'Development Projects',

  ADMIN_EMAIL:
    'pvmadmin6@gmail.com',

  PHOTO_FOLDER_NAME:
    'Polavaram Village Development Photos',

  PHOTO_FOLDER_PROPERTY:
    'VD_PHOTO_FOLDER_ID',

  MAX_PHOTO_SIZE:
    10 * 1024 * 1024,

  ALLOWED_MIME_TYPES: [
    'image/jpeg',
    'image/png',
    'image/webp'
  ],

  HEADERS: [
    'Project ID',
    'Project Name',
    'Description',
    'Location',
    'Status',
    'Progress',
    'Start Date',
    'Completion Date',
    'Budget',
    'Photo URL',
    'Published',
    'Created At',
    'Updated At'
  ],

  STATUSES: [
    'Planned',
    'Ongoing',
    'Completed',
    'On Hold'
  ],

  SCHEME_SHEETS: {

    SUMMARY: 'Employment Summary',

    MONTHLY: 'Employment Monthly Reports',

    WORKS: 'Employment Works'

  },

  SCHEME_HEADERS: {

    SUMMARY: [
      'Workers',
      'Person Days',
      'Expenditure',
      'Published',
      'Updated At'
    ],

    MONTHLY: [
      'Report ID',
      'Month',
      'Workers',
      'Legacy (unused)',
      'Person Days',
      'Expenditure',
      'Wage Status',
      'Published',
      'Created At',
      'Updated At'
    ],

    WORKS: [
      'Work ID',
      'Work Name',
      'Location',
      'Description',
      'Period',
      'Status',
      'Progress',
      'Published',
      'Created At',
      'Updated At'
    ]

  }

};


/* =========================================================
   SPREADSHEET ACCESS
========================================================= */


function getDevelopmentSpreadsheet_() {

  const id =
    PropertiesService.getScriptProperties()
      .getProperty('VD_SPREADSHEET_ID') ||
    VD_CONFIG.SPREADSHEET_ID;

  return SpreadsheetApp.openById(id);

}


function getDevelopmentSheet_() {

  const sheet =
    getDevelopmentSpreadsheet_()
      .getSheetByName(VD_CONFIG.SHEET_NAME);

  if (!sheet) {
    throw new Error(
      'Development Projects sheet was not found.'
    );
  }

  return sheet;

}


/* =========================================================
   ADMIN IDENTITY VERIFICATION
========================================================= */


function verifyDevelopmentManagementAccess_() {

  const activeEmail =
    String(
      Session.getActiveUser().getEmail() || ''
    ).toLowerCase();

  const configuredEmail =
    String(
      PropertiesService.getScriptProperties()
        .getProperty('VD_ADMIN_EMAIL') ||
      VD_CONFIG.ADMIN_EMAIL
    ).toLowerCase();

  if (
    !activeEmail ||
    activeEmail !== configuredEmail
  ) {

    throw new Error(
      'Access denied. Please sign in using the authorised administrator Google account.'
    );

  }

  return activeEmail;

}


function getManagementIdentity() {

  const email =
    verifyDevelopmentManagementAccess_();

  return {
    authorised: true,
    email: email
  };

}


function testDevelopmentManagementIdentity() {

  return getManagementIdentity();

}


/* =========================================================
   INITIAL SETUP
========================================================= */


/**
 * Existing setup function.
 * Safe to retain. Do not need to rerun if already configured.
 */
function setupVillageDevelopment() {

  const ss =
    SpreadsheetApp.openById(
      VD_CONFIG.SPREADSHEET_ID
    );

  let sheet =
    ss.getSheetByName(
      VD_CONFIG.SHEET_NAME
    );

  if (!sheet) {

    sheet =
      ss.insertSheet(
        VD_CONFIG.SHEET_NAME
      );

  }

  if (sheet.getLastRow() === 0) {

    sheet
      .getRange(
        1,
        1,
        1,
        VD_CONFIG.HEADERS.length
      )
      .setValues([
        VD_CONFIG.HEADERS
      ]);

    sheet.setFrozenRows(1);

    sheet
      .getRange(
        1,
        1,
        1,
        VD_CONFIG.HEADERS.length
      )
      .setFontWeight('bold');

  }

  const properties =
    PropertiesService.getScriptProperties();

  properties.setProperty(
    'VD_SPREADSHEET_ID',
    VD_CONFIG.SPREADSHEET_ID
  );

  properties.setProperty(
    'VD_ADMIN_EMAIL',
    VD_CONFIG.ADMIN_EMAIL
  );

  return 'Village Development setup completed.';

}


/**
 * Create scheme tabs if they do not exist.
 * Does not modify the existing Development Projects tab.
 */
function ensureEmploymentSchemeSheets_() {

  const ss =
    getDevelopmentSpreadsheet_();

  Object.keys(
    VD_CONFIG.SCHEME_SHEETS
  ).forEach(function (key) {

    const sheetName =
      VD_CONFIG.SCHEME_SHEETS[key];

    const headers =
      VD_CONFIG.SCHEME_HEADERS[key];

    let sheet =
      ss.getSheetByName(sheetName);

    if (!sheet) {

      sheet =
        ss.insertSheet(sheetName);

    }

    if (sheet.getLastRow() === 0) {

      sheet
        .getRange(
          1,
          1,
          1,
          headers.length
        )
        .setValues([headers]);

      sheet.setFrozenRows(1);

      sheet
        .getRange(
          1,
          1,
          1,
          headers.length
        )
        .setFontWeight('bold');

    }

  });

  return {
    success: true,
    message: 'Employment Scheme sheets are ready.'
  };

}


function getEmploymentSchemeSheet_(key) {

  const sheetName =
    VD_CONFIG.SCHEME_SHEETS[key];

  if (!sheetName) {
    throw new Error('Invalid Employment Scheme sheet.');
  }

  const ss =
    getDevelopmentSpreadsheet_();

  let sheet =
    ss.getSheetByName(sheetName);

  if (!sheet) {

    ensureEmploymentSchemeSheets_();

    sheet =
      ss.getSheetByName(sheetName);

  }

  if (!sheet) {
    throw new Error(
      'Unable to access sheet: ' + sheetName
    );
  }

  return sheet;

}


/* =========================================================
   PHOTO UPLOAD
========================================================= */


function getDevelopmentPhotoFolder_() {

  const properties =
    PropertiesService.getScriptProperties();

  const savedId =
    properties.getProperty(
      VD_CONFIG.PHOTO_FOLDER_PROPERTY
    );

  if (savedId) {

    try {

      return DriveApp.getFolderById(savedId);

    } catch (error) {

      properties.deleteProperty(
        VD_CONFIG.PHOTO_FOLDER_PROPERTY
      );

    }

  }

  const folders =
    DriveApp.getFoldersByName(
      VD_CONFIG.PHOTO_FOLDER_NAME
    );

  const folder =
    folders.hasNext()
      ? folders.next()
      : DriveApp.createFolder(
          VD_CONFIG.PHOTO_FOLDER_NAME
        );

  properties.setProperty(
    VD_CONFIG.PHOTO_FOLDER_PROPERTY,
    folder.getId()
  );

  return folder;

}


function uploadDevelopmentPhoto(fileData) {

  verifyDevelopmentManagementAccess_();

  if (
    !fileData ||
    !fileData.base64 ||
    !fileData.fileName
  ) {

    throw new Error(
      'Please select a photo to upload.'
    );

  }

  const mimeType =
    String(
      fileData.mimeType || ''
    ).toLowerCase();

  if (
    !VD_CONFIG.ALLOWED_MIME_TYPES.includes(
      mimeType
    )
  ) {

    throw new Error(
      'Only JPG, JPEG, PNG and WEBP images are allowed.'
    );

  }

  const base64 =
    String(fileData.base64)
      .replace(/^data:[^,]+,/, '');

  const bytes =
    Utilities.base64Decode(base64);

  if (
    bytes.length >
    VD_CONFIG.MAX_PHOTO_SIZE
  ) {

    throw new Error(
      'Photo size must not exceed 10 MB.'
    );

  }

  if (!bytes.length) {

    throw new Error(
      'The selected photo is empty.'
    );

  }

  const safeName =
    String(fileData.fileName)
      .replace(/[\\/:*?"<>|#%{}~&]/g, '_')
      .substring(0, 120);

  const blob =
    Utilities.newBlob(
      bytes,
      mimeType,
      safeName
    );

  const folder =
    getDevelopmentPhotoFolder_();

  const file =
    folder.createFile(blob);

  file.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  return {
    success: true,
    fileId: file.getId(),
    photoUrl:
      'https://drive.google.com/uc?export=view&id=' +
      file.getId()
  };

}


/* =========================================================
   DEVELOPMENT PROJECT VALIDATION
========================================================= */


function validateProject_(data) {

  if (!data) {
    throw new Error(
      'Project information is missing.'
    );
  }

  const required = [
    'name',
    'description',
    'location',
    'status',
    'progress',
    'startDate',
    'completionDate',
    'budget',
    'photoUrl'
  ];

  required.forEach(function (field) {

    if (
      data[field] === undefined ||
      data[field] === null ||
      String(data[field]).trim() === ''
    ) {

      throw new Error(
        'Please complete all mandatory project fields.'
      );

    }

  });

  const status =
    String(data.status);

  const progress =
    Number(data.progress);

  const budget =
    Number(data.budget);

  if (
    !VD_CONFIG.STATUSES.includes(status)
  ) {

    throw new Error(
      'Invalid project status.'
    );

  }

  if (
    !Number.isInteger(progress) ||
    progress < 0 ||
    progress > 100
  ) {

    throw new Error(
      'Progress must be a whole number between 0 and 100.'
    );

  }

  if (
    !Number.isFinite(budget) ||
    budget < 0
  ) {

    throw new Error(
      'Enter a valid budget amount.'
    );

  }

  const startDate =
    new Date(data.startDate);

  const completionDate =
    new Date(data.completionDate);

  if (
    isNaN(startDate.getTime()) ||
    isNaN(completionDate.getTime())
  ) {

    throw new Error(
      'Please enter valid project dates.'
    );

  }

  if (completionDate < startDate) {

    throw new Error(
      'Completion date cannot be earlier than start date.'
    );

  }

  if (
    !/^https:\/\/drive\.google\.com\//i.test(
      String(data.photoUrl)
    )
  ) {

    throw new Error(
      'Please upload a valid project photo.'
    );

  }

  return {

    name: String(data.name).trim(),

    description:
      String(data.description).trim(),

    location:
      String(data.location).trim(),

    status: status,

    progress:
      status === 'Completed'
        ? 100
        : progress,

    startDate: startDate,

    completionDate: completionDate,

    budget: budget,

    photoUrl:
      String(data.photoUrl).trim(),

    published:
      data.published === true

  };

}


/* =========================================================
   CREATE DEVELOPMENT PROJECT
========================================================= */


function createDevelopmentProject(data) {

  verifyDevelopmentManagementAccess_();

  const project =
    validateProject_(data);

  const sheet =
    getDevelopmentSheet_();

  const now =
    new Date();

  const projectId =
    'VD-' +
    Utilities.getUuid()
      .substring(0, 8)
      .toUpperCase();

  const row = [

    projectId,
    project.name,
    project.description,
    project.location,
    project.status,
    project.progress,
    project.startDate,
    project.completionDate,
    project.budget,
    project.photoUrl,
    project.published,
    now,
    now

  ];

  sheet.appendRow(row);

  return {
    success: true,
    message: 'Project added successfully.',
    projectId: projectId
  };

}


/* =========================================================
   UPDATE DEVELOPMENT PROJECT
========================================================= */


function updateDevelopmentProject(
  projectId,
  data
) {

  verifyDevelopmentManagementAccess_();

  const project =
    validateProject_(data);

  const sheet =
    getDevelopmentSheet_();

  const values =
    sheet.getDataRange().getValues();

  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    if (
      String(values[i][0]) ===
      String(projectId)
    ) {

      const createdAt =
        values[i][11] || new Date();

      sheet
        .getRange(i + 1, 1, 1, 13)
        .setValues([[

          projectId,
          project.name,
          project.description,
          project.location,
          project.status,
          project.progress,
          project.startDate,
          project.completionDate,
          project.budget,
          project.photoUrl,
          project.published,
          createdAt,
          new Date()

        ]]);

      return {
        success: true,
        message: 'Project updated successfully.'
      };

    }

  }

  throw new Error('Project not found.');

}


/* =========================================================
   DELETE DEVELOPMENT PROJECT
========================================================= */


function deleteDevelopmentProject(projectId) {

  verifyDevelopmentManagementAccess_();

  const sheet =
    getDevelopmentSheet_();

  const values =
    sheet.getDataRange().getValues();

  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    if (
      String(values[i][0]) ===
      String(projectId)
    ) {

      sheet.deleteRow(i + 1);

      return {
        success: true,
        message: 'Project deleted successfully.'
      };

    }

  }

  throw new Error('Project not found.');

}


/* =========================================================
   PROJECT DATA HELPERS
========================================================= */


function projectFromRow_(row) {

  return {

    id: String(row[0] || ''),

    name: String(row[1] || ''),

    description: String(row[2] || ''),

    location: String(row[3] || ''),

    status: String(row[4] || ''),

    progress: Number(row[5] || 0),

    startDate: formatDate_(row[6]),

    completionDate: formatDate_(row[7]),

    budget: Number(row[8] || 0),

    photoUrl: String(row[9] || ''),

    published: row[10] === true

  };

}


function formatDate_(value) {

  if (!value) return '';

  const date =
    value instanceof Date
      ? value
      : new Date(value);

  if (isNaN(date.getTime())) {
    return '';
  }

  return Utilities.formatDate(
    date,
    Session.getScriptTimeZone(),
    'yyyy-MM-dd'
  );

}


/* =========================================================
   PROJECT LIST FUNCTIONS
========================================================= */


function getAllDevelopmentProjects() {

  verifyDevelopmentManagementAccess_();

  const values =
    getDevelopmentSheet_()
      .getDataRange()
      .getValues();

  if (values.length <= 1) {
    return [];
  }

  return values
    .slice(1)
    .filter(function (row) {
      return row[0];
    })
    .map(projectFromRow_);

}


function getPublicDevelopmentProjects() {

  const values =
    getDevelopmentSheet_()
      .getDataRange()
      .getValues();

  if (values.length <= 1) {
    return [];
  }

  return values
    .slice(1)
    .filter(function (row) {
      return row[0] && row[10] === true;
    })
    .map(projectFromRow_);

}


function getPublicDevelopmentSummary() {

  const projects =
    getPublicDevelopmentProjects();

  return {

    total: projects.length,

    ongoing:
      projects.filter(function (project) {
        return project.status === 'Ongoing';
      }).length,

    completed:
      projects.filter(function (project) {
        return project.status === 'Completed';
      }).length

  };

}


/* =========================================================
   EMPLOYMENT SCHEME VALIDATION HELPERS
========================================================= */


function validateNonNegativeNumber_(
  value,
  fieldName
) {

  if (
    value === '' ||
    value === null ||
    value === undefined
  ) {

    throw new Error(
      fieldName + ' is required.'
    );

  }

  const number =
    Number(value);

  if (
    !Number.isFinite(number) ||
    number < 0
  ) {

    throw new Error(
      fieldName + ' must be a valid non-negative number.'
    );

  }

  return number;

}


function validateRequiredText_(
  value,
  fieldName,
  maxLength
) {

  const text =
    String(value || '').trim();

  if (!text) {

    throw new Error(
      fieldName + ' is required.'
    );

  }

  if (
    maxLength &&
    text.length > maxLength
  ) {

    throw new Error(
      fieldName +
      ' cannot exceed ' +
      maxLength +
      ' characters.'
    );

  }

  return text;

}


function validatePublished_(value) {

  return value === true;

}


function makeSchemeId_(prefix) {

  return (
    prefix +
    '-' +
    Utilities.getUuid()
      .substring(0, 8)
      .toUpperCase()
  );

}


/* =========================================================
   EMPLOYMENT SCHEME SUMMARY
========================================================= */


/**
 * Admin-only summary retrieval.
 */


/**
 * Admin-only summary retrieval.
 */
function getEmploymentSchemeSummary() {

  verifyDevelopmentManagementAccess_();

  const sheet = getEmploymentSchemeSheet_('SUMMARY');

  const values = sheet.getDataRange().getValues();

  // Return an empty summary when no data row exists.
  if (values.length <= 1) {
    return {
      workers: '',
      personDays: '',
      expenditure: '',
      published: false,
      updatedAt: ''
    };
  }

  const row = values[1];

  // Convert Date values to strings before returning to the browser.
  const updatedAt = row[4] instanceof Date
    ? row[4].toISOString()
    : String(row[4] || '');

  return {
    workers: row[0] === '' ? '' : Number(row[0]),
    personDays: row[1] === '' ? '' : Number(row[1]),
    expenditure: row[2] === '' ? '' : Number(row[2]),
    published: row[3] === true,
    updatedAt: updatedAt
  };

}



/**
 * Save overall scheme summary.
 */
function saveEmploymentSchemeSummary(data) {

  verifyDevelopmentManagementAccess_();

  if (!data) {
    throw new Error('Summary information is missing.');
  }

  const workers =
    validateNonNegativeNumber_(
      data.workers,
      'Workers employed'
    );

  const personDays =
    validateNonNegativeNumber_(
      data.personDays,
      'Person-days generated'
    );

  const expenditure =
    validateNonNegativeNumber_(
      data.expenditure,
      'Total expenditure'
    );

  const published =
    validatePublished_(data.published);

  const sheet =
    getEmploymentSchemeSheet_('SUMMARY');

  const row = [
    workers,
    personDays,
    expenditure,
    published,
    new Date()
  ];

  if (sheet.getLastRow() < 2) {

    sheet
      .getRange(2, 1, 1, row.length)
      .setValues([row]);

  } else {

    sheet
      .getRange(2, 1, 1, row.length)
      .setValues([row]);

  }

  return {
    success: true,
    message: 'Employment Scheme summary saved successfully.'
  };

}


/* =========================================================
   MONTHLY EMPLOYMENT REPORTS
========================================================= */


/**
 * Admin-only monthly report list.
 */
function getEmploymentMonthlyReports() {

  verifyDevelopmentManagementAccess_();

  const sheet = getEmploymentSchemeSheet_('MONTHLY');

  const values = sheet.getDataRange().getValues();

  if (values.length <= 1) {
    return [];
  }

  return values
    .slice(1)
    .filter(function (row) {
      return row[0];
    })
    .map(function (row) {

      const createdAt = row[8] instanceof Date
        ? row[8].toISOString()
        : String(row[8] || '');

      const updatedAt = row[9] instanceof Date
        ? row[9].toISOString()
        : String(row[9] || '');

      return {
        id: String(row[0]),
        month: row[1] instanceof Date
  ? Utilities.formatDate(
      row[1],
      Session.getScriptTimeZone(),
      'MMMM yyyy'
    )
  : String(row[1] || ''),
        workers: Number(row[2] || 0),
        personDays: Number(row[4] || 0),
        expenditure: Number(row[5] || 0),
        wageStatus: String(row[6] || ''),
        published: row[7] === true,
        createdAt: createdAt,
        updatedAt: updatedAt
      };

    });

}


/**
 * Create or update a monthly report.
 */
function saveEmploymentMonthlyReport(data) {

  verifyDevelopmentManagementAccess_();

  if (!data) {
    throw new Error('Monthly report information is missing.');
  }

  const month =
    validateRequiredText_(
      data.month,
      'Report month',
      50
    );

  const workers =
    validateNonNegativeNumber_(
      data.workers,
      'Workers employed'
    );

  const personDays =
    validateNonNegativeNumber_(
      data.personDays,
      'Person-days generated'
    );

  const expenditure =
    validateNonNegativeNumber_(
      data.expenditure,
      'Monthly expenditure'
    );

  const wageStatus =
    validateRequiredText_(
      data.wageStatus,
      'Wage payment status',
      100
    );

  const published =
    validatePublished_(data.published);

  const sheet =
    getEmploymentSchemeSheet_('MONTHLY');

  const now =
    new Date();

  const reportId =
    String(data.id || '').trim();

  const values =
    sheet.getDataRange().getValues();

  if (reportId) {

    for (
      let i = 1;
      i < values.length;
      i++
    ) {

      if (
        String(values[i][0]) === reportId
      ) {

        const createdAt =
          values[i][8] || now;

        sheet
          .getRange(i + 1, 1, 1, 10)
          .setValues([[

            reportId,
            month,
            workers,
            '',
            personDays,
            expenditure,
            wageStatus,
            published,
            createdAt,
            now

          ]]);

        return {
          success: true,
          message: 'Monthly report updated successfully.',
          reportId: reportId
        };

      }

    }

    throw new Error('Monthly report not found.');

  }

  const newId =
    makeSchemeId_('EMR');

  sheet.appendRow([

    newId,
    month,
    workers,
    '',
    personDays,
    expenditure,
    wageStatus,
    published,
    now,
    now

  ]);

  return {
    success: true,
    message: 'Monthly report added successfully.',
    reportId: newId
  };

}


/**
 * Delete a monthly report.
 */
function deleteEmploymentMonthlyReport(reportId) {

  verifyDevelopmentManagementAccess_();

  const id =
    String(reportId || '').trim();

  if (!id) {
    throw new Error('Report ID is required.');
  }

  const sheet =
    getEmploymentSchemeSheet_('MONTHLY');

  const values =
    sheet.getDataRange().getValues();

  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    if (String(values[i][0]) === id) {

      sheet.deleteRow(i + 1);

      return {
        success: true,
        message: 'Monthly report deleted successfully.'
      };

    }

  }

  throw new Error('Monthly report not found.');

}


/* =========================================================
   EMPLOYMENT SCHEME WORKS
========================================================= */


/**
 * Admin-only work list.
 */
function getEmploymentWorks() {

  verifyDevelopmentManagementAccess_();

  const sheet =
    getEmploymentSchemeSheet_('WORKS');

  const values =
    sheet.getDataRange().getValues();

  if (values.length <= 1) {
    return [];
  }

  return values
    .slice(1)
    .filter(function (row) {
      return row[0];
    })
    .map(function (row) {

      return {

        id: String(row[0]),

        name: String(row[1] || ''),

        location: String(row[2] || ''),

        description: String(row[3] || ''),

        period: String(row[4] || ''),

        status: String(row[5] || ''),

        progress: Number(row[6] || 0),

        published: row[7] === true,

        createdAt: row[8] instanceof Date
  ? row[8].toISOString()
  : String(row[8] || ''),

updatedAt: row[9] instanceof Date
  ? row[9].toISOString()
  : String(row[9] || '')

        

      };

    });

}


/**
 * Create or update a village work record.
 */
function saveEmploymentWork(data) {

  verifyDevelopmentManagementAccess_();

  if (!data) {
    throw new Error('Work information is missing.');
  }

  const name =
    validateRequiredText_(
      data.name,
      'Work name',
      200
    );

  const location =
    validateRequiredText_(
      data.location,
      'Work location',
      200
    );

  const description =
    validateRequiredText_(
      data.description,
      'Work description',
      2000
    );

  const period =
    validateRequiredText_(
      data.period,
      'Work period',
      100
    );

  const status =
    validateRequiredText_(
      data.status,
      'Work status',
      50
    );

  const allowedStatuses = [
    'Planned',
    'In Progress',
    'Completed',
    'On Hold'
  ];

  if (!allowedStatuses.includes(status)) {

    throw new Error(
      'Please select a valid work status.'
    );

  }

  const progress =
    Number(data.progress);

  if (
    !Number.isInteger(progress) ||
    progress < 0 ||
    progress > 100
  ) {

    throw new Error(
      'Work progress must be a whole number between 0 and 100.'
    );

  }

  const published =
    validatePublished_(data.published);

  const sheet =
    getEmploymentSchemeSheet_('WORKS');

  const now =
    new Date();

  const workId =
    String(data.id || '').trim();

  const values =
    sheet.getDataRange().getValues();

  if (workId) {

    for (
      let i = 1;
      i < values.length;
      i++
    ) {

      if (
        String(values[i][0]) === workId
      ) {

        const createdAt =
          values[i][8] || now;

        sheet
          .getRange(i + 1, 1, 1, 10)
          .setValues([[

            workId,
            name,
            location,
            description,
            period,
            status,
            status === 'Completed'
              ? 100
              : progress,
            published,
            createdAt,
            now

          ]]);

        return {
          success: true,
          message: 'Village work updated successfully.',
          workId: workId
        };

      }

    }

    throw new Error('Village work record not found.');

  }

  const newId =
    makeSchemeId_('EMW');

  sheet.appendRow([

    newId,
    name,
    location,
    description,
    period,
    status,
    status === 'Completed'
      ? 100
      : progress,
    published,
    now,
    now

  ]);

  return {
    success: true,
    message: 'Village work added successfully.',
    workId: newId
  };

}


/**
 * Delete a village work record.
 */
function deleteEmploymentWork(workId) {

  verifyDevelopmentManagementAccess_();

  const id =
    String(workId || '').trim();

  if (!id) {
    throw new Error('Work ID is required.');
  }

  const sheet =
    getEmploymentSchemeSheet_('WORKS');

  const values =
    sheet.getDataRange().getValues();

  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    if (String(values[i][0]) === id) {

      sheet.deleteRow(i + 1);

      return {
        success: true,
        message: 'Village work deleted successfully.'
      };

    }

  }

  throw new Error('Village work record not found.');

}


/* =========================================================
   EMPLOYMENT SCHEME DIAGNOSTIC
========================================================= */


function testEmploymentSchemeBackend() {

  verifyDevelopmentManagementAccess_();

  ensureEmploymentSchemeSheets_();

  const ss =
    getDevelopmentSpreadsheet_();

  return {

    success: true,

    spreadsheet: ss.getName(),

    summarySheet:
      VD_CONFIG.SCHEME_SHEETS.SUMMARY,

    monthlySheet:
      VD_CONFIG.SCHEME_SHEETS.MONTHLY,

    worksSheet:
      VD_CONFIG.SCHEME_SHEETS.WORKS,

    message:
      'Employment Scheme backend is ready.'

  };

}


/* =========================================================
   GENERAL BACKEND DIAGNOSTIC
========================================================= */


function testDevelopmentBackend() {

  const sheet =
    getDevelopmentSheet_();

  return {

    success: true,

    spreadsheet:
      getDevelopmentSpreadsheet_().getName(),

    sheet:
      sheet.getName(),

    totalProjects:
      Math.max(0, sheet.getLastRow() - 1)

  };

}


/* =========================================================
   MANAGEMENT PORTAL
========================================================= */


function doGet() {

  try {

    verifyDevelopmentManagementAccess_();

    return HtmlService
      .createHtmlOutputFromFile('Management')
      .setTitle(
        'Polavaram Village Development Management'
      )
      .setXFrameOptionsMode(
        HtmlService.XFrameOptionsMode.DEFAULT
      );

  } catch (error) {

    return HtmlService.createHtmlOutput(
      '<h2>Access denied</h2>' +
      '<p>Please sign in using the authorised administrator Google account.</p>'
    ).setTitle('Access Denied');

  }

}


/* =========================================================
   GOOGLE DRIVE AUTHORISATION
========================================================= */


function authorizeDevelopmentDriveAccess() {

  verifyDevelopmentManagementAccess_();

  const folder =
    getDevelopmentPhotoFolder_();

  return {

    success: true,

    message:
      'Google Drive access authorised.',

    folderName:
      folder.getName(),

    folderId:
      folder.getId()

  };

}

function diagnoseEmploymentWorks() {
  const works = getEmploymentWorks();

  Logger.log('TOTAL WORKS: ' + works.length);
  Logger.log(JSON.stringify(works, null, 2));

  return works;
}

function diagnoseEmploymentSummary() {
  const summary = getEmploymentSchemeSummary();

  Logger.log('EMPLOYMENT SUMMARY:');
  Logger.log(JSON.stringify(summary, null, 2));

  return summary;
}

function testEmploymentSummary() {
  const result = getEmploymentSchemeSummary();
  Logger.log(JSON.stringify(result));
}

function testEmploymentWorks() {
  const result = getEmploymentWorks();
  Logger.log(JSON.stringify(result));
}


function testAdminIdentity() {
  const activeEmail = Session.getActiveUser().getEmail();

  const effectiveEmail = Session.getEffectiveUser().getEmail();

  const configuredEmail =
    PropertiesService.getScriptProperties()
      .getProperty('VD_ADMIN_EMAIL') ||
    VD_CONFIG.ADMIN_EMAIL;

  Logger.log('Active email: ' + activeEmail);
  Logger.log('Effective email: ' + effectiveEmail);
  Logger.log('Configured admin email: ' + configuredEmail);
}

function testEmploymentMonthlyReports() {
  const result = getEmploymentMonthlyReports();

  Logger.log('MONTHLY REPORT COUNT: ' + result.length);
  Logger.log('MONTHLY REPORT DATA: ' + JSON.stringify(result));
}






