
/************************************************************
 * POLAVARAM VILLAGE PUBLIC INFORMATION API
 *
 * Project 2: Public Read-Only API
 *
 * Public actions:
 *  1. publicProjects
 *  2. publicVillageData
 *  3. publicEmploymentSummary
 *  4. publicEmploymentMonthlyReports
 *  5. publicEmploymentWorks
 *
 * Only published records are returned.
 * No create, update or delete operations.
 ************************************************************/


const PUBLIC_API_CONFIG = {

  SPREADSHEET_ID:
    '1-Z6MUxgRvRVW6VsAqBEU72YVkWU1Amx_5JjQQBTS28A',

  PROJECTS_SHEET:
    'Development Projects',

  SUMMARY_SHEET:
    'Employment Summary',

  MONTHLY_SHEET:
    'Employment Monthly Reports',

  WORKS_SHEET:
    'Employment Works',

  CALLBACK_PARAMETER:
    'callback',

  ACTION_PARAMETER:
    'action'

};


/* =========================================================
   MAIN API ENTRY POINT
========================================================= */


function doGet(e) {

  try {

    const params =
      e && e.parameter
        ? e.parameter
        : {};

    const action =
      params[PUBLIC_API_CONFIG.ACTION_PARAMETER];

    let response;


    switch (action) {

      case 'publicProjects':

        const projects =
          getPublishedProjects_();

        response = {
          success: true,
          count: projects.length,
          projects: projects
        };

        break;


      case 'publicVillageData':

        response =
          getPublicVillageData_();

        break;


      case 'publicEmploymentSummary':

        response = {
          success: true,
          summary: getPublishedSchemeSummary_()
        };

        break;


      case 'publicEmploymentMonthlyReports':

        const monthlyReports =
          getPublishedMonthlyReports_();

        response = {
          success: true,
          count: monthlyReports.length,
          monthlyReports: monthlyReports
        };

        break;


      case 'publicEmploymentWorks':

        const works =
          getPublishedEmploymentWorks_();

        response = {
          success: true,
          count: works.length,
          works: works
        };

        break;


      default:

        response = {
          success: false,
          message: 'Invalid API action.'
        };

    }


    const callback =
      params[PUBLIC_API_CONFIG.CALLBACK_PARAMETER];


    if (callback) {

      if (
        !/^[a-zA-Z_$][a-zA-Z0-9_$]*(\.[a-zA-Z_$][a-zA-Z0-9_$]*)*$/
          .test(callback)
      ) {

        return createJsonResponse_({
          success: false,
          message: 'Invalid callback name.'
        });

      }

      return ContentService
        .createTextOutput(
          callback +
          '(' +
          JSON.stringify(response) +
          ');'
        )
        .setMimeType(
          ContentService.MimeType.JAVASCRIPT
        );

    }


    return createJsonResponse_(response);


  } catch (error) {

    return createJsonResponse_({

      success: false,

      message:
        error && error.message
          ? error.message
          : 'Unable to retrieve public information.'

    });

  }

}


/* =========================================================
   SPREADSHEET ACCESS
========================================================= */


function getPublicSpreadsheet_() {

  return SpreadsheetApp.openById(
    PUBLIC_API_CONFIG.SPREADSHEET_ID
  );

}


function getPublicSheet_(sheetName) {

  const sheet =
    getPublicSpreadsheet_()
      .getSheetByName(sheetName);

  if (!sheet) {

    throw new Error(
      'Required spreadsheet tab not found: ' +
      sheetName
    );

  }

  return sheet;

}


/* =========================================================
   PUBLIC DEVELOPMENT PROJECTS
========================================================= */


function getPublishedProjects_() {

  const sheet =
    getPublicSheet_(
      PUBLIC_API_CONFIG.PROJECTS_SHEET
    );

  const values =
    sheet.getDataRange().getValues();


  if (values.length <= 1) {
    return [];
  }


  return values
    .slice(1)

    .filter(function (row) {

      return (
        row[0] &&
        row[10] === true
      );

    })

    .map(function (row) {

      return {

        id:
          String(row[0] || ''),

        name:
          String(row[1] || ''),

        description:
          String(row[2] || ''),

        location:
          String(row[3] || ''),

        status:
          String(row[4] || ''),

        progress:
          Number(row[5] || 0),

        startDate:
          formatPublicDate_(row[6]),

        completionDate:
          formatPublicDate_(row[7]),

        budget:
          Number(row[8] || 0),

        photoUrl:
          String(row[9] || '')

      };

    });

}


/* =========================================================
   COMPLETE PUBLIC VILLAGE DATA
========================================================= */


function getPublicVillageData_() {

  const scheme =
    getPublishedSchemeSummary_();

  const monthlyReports =
    getPublishedMonthlyReports_();

  const works =
    getPublishedEmploymentWorks_();


  return {

    success: true,

    scheme: scheme,

    monthlyReports: monthlyReports,

    works: works,

    lastUpdated:
      scheme.lastUpdated || ''

  };

}


/* =========================================================
   EMPLOYMENT SUMMARY
========================================================= */


function getPublishedSchemeSummary_() {

  const sheet =
    getPublicSheet_(
      PUBLIC_API_CONFIG.SUMMARY_SHEET
    );

  const values =
    sheet.getDataRange().getValues();


  const emptySummary = {

    workers: '',

    personDays: '',

    expenditure: '',

    published: false,

    lastUpdated: ''

  };


  if (values.length <= 1) {
    return emptySummary;
  }


  const row = values[1];


  // Only published summary information is public.

  if (row[3] !== true) {
    return emptySummary;
  }


  return {

    workers:
      row[0] === ''
        ? ''
        : Number(row[0]),

    personDays:
      row[1] === ''
        ? ''
        : Number(row[1]),

    expenditure:
      row[2] === ''
        ? ''
        : Number(row[2]),

    published: true,

    lastUpdated:
      formatPublicDateTime_(row[4])

  };

}


/* =========================================================
   MONTHLY EMPLOYMENT REPORTS
========================================================= */


function getPublishedMonthlyReports_() {

  const sheet =
    getPublicSheet_(
      PUBLIC_API_CONFIG.MONTHLY_SHEET
    );

  const values =
    sheet.getDataRange().getValues();


  if (values.length <= 1) {
    return [];
  }


  return values
    .slice(1)

    .filter(function (row) {

      return (
        row[0] &&
        row[7] === true
      );

    })

    .map(function (row) {

      return {

        id:
          String(row[0] || ''),

        month:
          formatPublicMonth_(row[1]),

        workers:
          Number(row[2] || 0),

        personDays:
          Number(row[4] || 0),

        expenditure:
          Number(row[5] || 0),

        wageStatus:
          String(row[6] || ''),

        published: true

      };

    });

}


/* =========================================================
   VILLAGE EMPLOYMENT WORKS
========================================================= */


function getPublishedEmploymentWorks_() {

  const sheet =
    getPublicSheet_(
      PUBLIC_API_CONFIG.WORKS_SHEET
    );

  const values =
    sheet.getDataRange().getValues();


  if (values.length <= 1) {
    return [];
  }


  return values
    .slice(1)

    .filter(function (row) {

      return (
        row[0] &&
        row[7] === true
      );

    })

    .map(function (row) {

      return {

        id:
          String(row[0] || ''),

        name:
          String(row[1] || ''),

        location:
          String(row[2] || ''),

        description:
          String(row[3] || ''),

        period:
          String(row[4] || ''),

        status:
          String(row[5] || ''),

        progress:
          Number(row[6] || 0),

        published: true

      };

    });

}


/* =========================================================
   PUBLIC DATE FORMATTING
========================================================= */


function formatPublicDate_(value) {

  if (!value) {
    return '';
  }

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
   MONTH FORMATTING
========================================================= */


function formatPublicMonth_(value) {

  if (!value) {
    return '';
  }


  if (value instanceof Date) {

    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      'MMMM yyyy'
    );

  }


  const text =
    String(value).trim();


  // Already formatted text, such as April 2026.

  if (
    /^[A-Za-z]+\s+\d{4}$/.test(text)
  ) {
    return text;
  }


  const date =
    new Date(text);


  if (isNaN(date.getTime())) {
    return text;
  }


  return Utilities.formatDate(
    date,
    Session.getScriptTimeZone(),
    'MMMM yyyy'
  );

}


/* =========================================================
   DATE-TIME FORMATTING
========================================================= */


function formatPublicDateTime_(value) {

  if (!value) {
    return '';
  }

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
    "yyyy-MM-dd'T'HH:mm:ss"
  );

}


/* =========================================================
   JSON RESPONSE
========================================================= */


function createJsonResponse_(data) {

  return ContentService
    .createTextOutput(
      JSON.stringify(data)
    )
    .setMimeType(
      ContentService.MimeType.JSON
    );

}


/* =========================================================
   DEVELOPMENT PROJECT API TEST
========================================================= */


function testPublicProjectsAPI() {

  const projects =
    getPublishedProjects_();

  const result = {

    success: true,

    count: projects.length,

    projects: projects

  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;

}


/* =========================================================
   COMPLETE PUBLIC EMPLOYMENT API TEST
========================================================= */


function testPublicVillageDataAPI() {

  const data =
    getPublicVillageData_();

  const result = {

    success: true,

    summaryPublished:
      data.scheme.published,

    monthlyReportCount:
      data.monthlyReports.length,

    publishedWorkCount:
      data.works.length,

    data: data

  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;

}


/* =========================================================
   INDIVIDUAL EMPLOYMENT API TESTS
========================================================= */


function testPublicEmploymentSummary() {

  const result =
    getPublishedSchemeSummary_();

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;

}


function testPublicEmploymentMonthlyReports() {

  const result =
    getPublishedMonthlyReports_();

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;

}


function testPublicEmploymentWorks() {

  const result =
    getPublishedEmploymentWorks_();

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;

}
