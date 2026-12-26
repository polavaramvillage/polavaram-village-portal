
/* =========================================================
   POLAVARAM VILLAGE PORTAL
   PRESIDENT — WARD MEMBER SERVICE

   Functions:
   1. Get Ward Workflow Sheet
   2. Find Grievance
   3. Get Ward Member Accounts Sheet
   4. Assign Complaint to Ward Member
   5. View All Ward Member Assignments

   Access: President/Admin only
========================================================= */


/* =========================================================
   1. CONFIGURATION
========================================================= */

const PRESIDENT_WM_CONFIG = {
  SPREADSHEET_ID: "1eM-tgtIHILsmJCk9jE-l5tU3Ukbvxj6-hFUPCxfGG8U",
  WORKFLOW_SHEET: "Ward Member Workflow",
  GRIEVANCE_SHEET: "Grievances",
  ACCOUNT_SHEET: "Ward Member Accounts"
};


const PRESIDENT_WM_HEADERS = [
  "Complaint ID",
  "Assigned Ward",
  "Assigned Username",
  "Assignment Status",
  "Work Status",
  "Work Remarks",
  "Resolution Requested At",
  "President Decision",
  "Citizen Phone Confirmation",
  "President Confirmation",
  "Closure Approved By",
  "Closure Timestamp",
  "Last Updated"
];


const PRESIDENT_WM_ACCOUNT_HEADERS = [
  "Username",
  "Ward Number",
  "Password Salt",
  "Password Hash",
  "Active",
  "Created At",
  "Updated At"
];


/* =========================================================
   2. GET WARD WORKFLOW SHEET
========================================================= */

function getWardWorkflowSheet_() {

  const ss = SpreadsheetApp.openById(
    PRESIDENT_WM_CONFIG.SPREADSHEET_ID
  );

  const sheet = ss.getSheetByName(
    PRESIDENT_WM_CONFIG.WORKFLOW_SHEET
  );

  if (!sheet) {
    throw new Error(
      "Ward Member Workflow sheet not found."
    );
  }

  if (sheet.getLastColumn() < PRESIDENT_WM_HEADERS.length) {
    throw new Error(
      "Ward Member Workflow sheet is missing required columns."
    );
  }

  const headers = sheet.getRange(
    1,
    1,
    1,
    PRESIDENT_WM_HEADERS.length
  ).getValues()[0];

  PRESIDENT_WM_HEADERS.forEach(function(header, index) {

    if (String(headers[index] || "").trim() !== header) {

      throw new Error(
        "Ward Member Workflow headers do not match the expected structure."
      );

    }

  });

  return sheet;
}


/* =========================================================
   3. FIND GRIEVANCE
========================================================= */

function presidentFindWardGrievance_(complaintId) {

  const ss = SpreadsheetApp.openById(
    PRESIDENT_WM_CONFIG.SPREADSHEET_ID
  );

  const sheet = ss.getSheetByName(
    PRESIDENT_WM_CONFIG.GRIEVANCE_SHEET
  );

  if (!sheet) {
    throw new Error("Grievances sheet not found.");
  }

  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {

    const currentId = String(
      values[i][0] || ""
    ).trim();

    if (currentId === complaintId) {

      return {
        row: i + 1,
        values: values[i]
      };

    }

  }

  return null;
}


/* =========================================================
   4. GET WARD MEMBER ACCOUNTS SHEET
========================================================= */

function presidentGetWardMemberAccountsSheet_() {

  const ss = SpreadsheetApp.openById(
    PRESIDENT_WM_CONFIG.SPREADSHEET_ID
  );

  const sheet = ss.getSheetByName(
    PRESIDENT_WM_CONFIG.ACCOUNT_SHEET
  );

  if (!sheet) {
    throw new Error(
      "Ward Member Accounts sheet not found."
    );
  }

  if (sheet.getLastColumn() < PRESIDENT_WM_ACCOUNT_HEADERS.length) {
    throw new Error(
      "Ward Member Accounts sheet is missing required columns."
    );
  }

  const headers = sheet.getRange(
    1,
    1,
    1,
    PRESIDENT_WM_ACCOUNT_HEADERS.length
  ).getValues()[0];

  PRESIDENT_WM_ACCOUNT_HEADERS.forEach(function(header, index) {

    if (String(headers[index] || "").trim() !== header) {

      throw new Error(
        "Ward Member Accounts headers do not match the expected structure."
      );

    }

  });

  return sheet;
}


/* =========================================================
   5. PRESIDENT: ASSIGN COMPLAINT TO WARD MEMBER
========================================================= */

function assignComplaintToWardMember(
  complaintId,
  wardNumber,
  username
) {

  // Only the configured President/Admin can assign complaints.
  verifyAdminAccess();

  complaintId = String(
    complaintId || ""
  ).trim();

  username = String(
    username || ""
  ).trim().toLowerCase();

  wardNumber = Number(wardNumber);


  // Validate complaint ID.
  if (!complaintId) {
    throw new Error("Complaint ID is required.");
  }


  // Validate ward number.
  if (
    !Number.isInteger(wardNumber) ||
    wardNumber < 1 ||
    wardNumber > 10
  ) {

    throw new Error("Select a valid ward.");

  }


  // Validate username and ward mapping.
  if (
    !/^ward([1-9]|10)$/.test(username) ||
    Number(username.replace("ward", "")) !== wardNumber
  ) {

    throw new Error(
      "Selected Ward Member does not match the selected ward."
    );

  }


  const lock = LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    /* -----------------------------------------
       A. FIND THE COMPLAINT
    ----------------------------------------- */

    const grievance = presidentFindWardGrievance_(
      complaintId
    );

    if (!grievance) {
      throw new Error("Complaint not found.");
    }


    /* -----------------------------------------
       B. VERIFY COMPLAINT WARD

       Grievances column F = Ward Number
    ----------------------------------------- */

    const complaintWard = Number(
      String(
        grievance.values[5] || ""
      ).replace(/\D/g, "")
    );

    if (complaintWard !== wardNumber) {

      throw new Error(
        "Selected Ward does not match the complaint's recorded ward."
      );

    }


    /* -----------------------------------------
       C. VERIFY WARD MEMBER ACCOUNT
    ----------------------------------------- */

    const accountSheet =
      presidentGetWardMemberAccountsSheet_();

    const accounts = accountSheet
      .getDataRange()
      .getValues();

    let activeAccount = false;

    for (let i = 1; i < accounts.length; i++) {

      const accountUsername = String(
        accounts[i][0] || ""
      ).trim().toLowerCase();

      const accountWard = Number(
        accounts[i][1]
      );

      const passwordSalt = accounts[i][2];
      const passwordHash = accounts[i][3];
      const isActive = accounts[i][4] === true;


      if (
        accountUsername === username &&
        accountWard === wardNumber &&
        isActive &&
        passwordSalt &&
        passwordHash
      ) {

        activeAccount = true;
        break;

      }

    }

    if (!activeAccount) {

      throw new Error(
        "This Ward Member account is inactive or has no configured password."
      );

    }


    /* -----------------------------------------
       D. CHECK EXISTING WORKFLOW RECORD
    ----------------------------------------- */

    const workflowSheet = getWardWorkflowSheet_();

    const rows = workflowSheet
      .getDataRange()
      .getValues();

    for (let i = 1; i < rows.length; i++) {

      const existingComplaintId = String(
        rows[i][0] || ""
      ).trim();

      if (existingComplaintId === complaintId) {

        throw new Error(
          "This complaint already has a Ward Member workflow record. Existing progress and resolution details have been preserved."
        );

      }

    }


    /* -----------------------------------------
       E. CREATE ASSIGNMENT
    ----------------------------------------- */

    const now = new Date();

    workflowSheet.appendRow([

      complaintId,

      wardNumber,

      username,

      "Confirmed",

      "Not Started",

      "",

      "",

      "",

      "",

      "",

      "",

      "",

      now

    ]);


    SpreadsheetApp.flush();


    /* -----------------------------------------
       F. RETURN SUCCESS
    ----------------------------------------- */

    return {

      success: true,

      message:
        "Complaint assigned and confirmed successfully.",

      complaintId: complaintId,

      wardNumber: wardNumber,

      username: username,

      assignmentStatus: "Confirmed"

    };


  } finally {

    lock.releaseLock();

  }

}


/* =========================================================
   6. PRESIDENT: VIEW ALL WARD MEMBER ASSIGNMENTS
========================================================= */

function getPresidentWardAssignments() {

  verifyAdminAccess();

  const sheet = getWardWorkflowSheet_();

  const rows = sheet.getDataRange().getValues();

  const result = [];

  for (let i = 1; i < rows.length; i++) {

    const row = rows[i];

    const complaintId = String(row[0] || "").trim();

    if (!complaintId) {
      continue;
    }

    // Convert Date values into strings.
    let resolutionRequestedAt = "";

    if (row[6] instanceof Date) {
      resolutionRequestedAt = Utilities.formatDate(
        row[6],
        Session.getScriptTimeZone(),
        "dd/MM/yyyy HH:mm:ss"
      );
    } else {
      resolutionRequestedAt = String(row[6] || "");
    }

    let lastUpdated = "";

    if (row[12] instanceof Date) {
      lastUpdated = Utilities.formatDate(
        row[12],
        Session.getScriptTimeZone(),
        "dd/MM/yyyy HH:mm:ss"
      );
    } else {
      lastUpdated = String(row[12] || "");
    }

    result.push({

      complaintId: complaintId,

      wardNumber: String(row[1] || ""),
      ward: String(row[1] || ""),
      assignedWard: String(row[1] || ""),

      username: String(row[2] || ""),
      assignedUsername: String(row[2] || ""),

      assignmentStatus: String(row[3] || ""),
      workStatus: String(row[4] || ""),
      workRemarks: String(row[5] || ""),

      resolutionRequestedAt: resolutionRequestedAt,
      presidentDecision: String(row[7] || ""),

      citizenPhoneConfirmation: String(row[8] || ""),
      presidentConfirmation: String(row[9] || ""),
      closureApprovedBy: String(row[10] || ""),
      closureTimestamp: row[11] instanceof Date
        ? Utilities.formatDate(
            row[11],
            Session.getScriptTimeZone(),
            "dd/MM/yyyy HH:mm:ss"
          )
        : String(row[11] || ""),

      lastUpdated: lastUpdated

    });

  }

  return {
    success: true,
    assignments: result
  };

}




  


/* =========================================================
   7. TEST FUNCTION AVAILABILITY
========================================================= */

function testPresidentWardMemberService() {

  Logger.log(
    "Project ID: " + ScriptApp.getScriptId()
  );

  Logger.log(
    "getPresidentWardAssignments: " +
    typeof getPresidentWardAssignments
  );

  Logger.log(
    "assignComplaintToWardMember: " +
    typeof assignComplaintToWardMember
  );

  Logger.log(
    "getWardWorkflowSheet_: " +
    typeof getWardWorkflowSheet_
  );

  Logger.log(
    "verifyAdminAccess: " +
    typeof verifyAdminAccess
  );

}

function testPresidentAssignmentRead() {

  verifyAdminAccess();

  const sheet = getWardWorkflowSheet_();

  const data = sheet.getDataRange().getDisplayValues();

  Logger.log("Spreadsheet ID: " +
    PRESIDENT_WM_CONFIG.SPREADSHEET_ID);

  Logger.log("Sheet name: " + sheet.getName());

  Logger.log("Last row: " + sheet.getLastRow());

  Logger.log("Data rows: " + (data.length - 1));

  Logger.log("Workflow data: " +
    JSON.stringify(data.slice(1)));

  const result = getPresidentWardAssignments();

  Logger.log("Function response: " +
    JSON.stringify(result));
}
