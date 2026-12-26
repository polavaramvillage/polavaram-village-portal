
/* =========================================================
   POLAVARAM VILLAGE PORTAL
   WARD MEMBER SERVICE
========================================================= */

const WM_WORKFLOW_CONFIG = {
  SPREADSHEET_ID: "1eM-tgtIHILsmJCk9jE-l5tU3Ukbvxj6-hFUPCxfGG8U",
  GRIEVANCE_SHEET: "Grievances",
  WORKFLOW_SHEET: "Ward Member Workflow"
};

const WM_WORKFLOW_HEADERS = [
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

/* =========================================================
   1. WORKFLOW SHEET
========================================================= */

function getWardWorkflowSheet_() {
  const ss = SpreadsheetApp.openById(
    WM_WORKFLOW_CONFIG.SPREADSHEET_ID
  );

  let sheet = ss.getSheetByName(
    WM_WORKFLOW_CONFIG.WORKFLOW_SHEET
  );

  if (!sheet) {
    sheet = ss.insertSheet(
      WM_WORKFLOW_CONFIG.WORKFLOW_SHEET
    );

    sheet.getRange(
      1, 1, 1, WM_WORKFLOW_HEADERS.length
    ).setValues([WM_WORKFLOW_HEADERS]);

    sheet.setFrozenRows(1);
  }

  const headers = sheet.getRange(
    1, 1, 1, WM_WORKFLOW_HEADERS.length
  ).getValues()[0];

  WM_WORKFLOW_HEADERS.forEach(function(header, index) {
    if (String(headers[index]).trim() !== header) {
      throw new Error(
        "Ward Member Workflow headers do not match the expected structure."
      );
    }
  });

  return sheet;
}

/* =========================================================
   2. FIND GRIEVANCE
========================================================= */

function findWardGrievance_(complaintId) {
  const ss = SpreadsheetApp.openById(
    WM_WORKFLOW_CONFIG.SPREADSHEET_ID
  );

  const sheet = ss.getSheetByName(
    WM_WORKFLOW_CONFIG.GRIEVANCE_SHEET
  );

  if (!sheet) {
    throw new Error("Grievances sheet not found.");
  }

  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][0] || "").trim() === complaintId
    ) {
      return {
        row: i + 1,
        values: values[i]
      };
    }
  }

  return null;
}

/* =========================================================
   3. PRESIDENT: ASSIGN COMPLAINT
========================================================= */

function assignComplaintToWardMember(
  complaintId,
  wardNumber,
  username
) {
  verifyAdminAccess();

  complaintId = String(complaintId || "").trim();
  username = String(username || "").trim().toLowerCase();
  wardNumber = Number(wardNumber);

  if (!complaintId) {
    throw new Error("Complaint ID is required.");
  }

  if (
    !Number.isInteger(wardNumber) ||
    wardNumber < 1 ||
    wardNumber > 10
  ) {
    throw new Error("Select a valid ward.");
  }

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
    const grievance = findWardGrievance_(complaintId);

    if (!grievance) {
      throw new Error("Complaint not found.");
    }

    const grievanceSheet = SpreadsheetApp.openById(WM_WORKFLOW_CONFIG.SPREADSHEET_ID)
      .getSheetByName(WM_WORKFLOW_CONFIG.GRIEVANCE_SHEET);
    const grievanceHeaders = getHeaderMap_(grievanceSheet);
    const wardCol = grievanceHeaders["Ward Number"];
    const complaintWard = Number(
      String(grievance.values[wardCol - 1] || "").replace(/\D/g, "")
    );

    if (complaintWard !== wardNumber) {
      throw new Error(
        "Selected Ward does not match the complaint's recorded ward."
      );
    }

    const accountSheet = getWardMemberAccountsSheet_();
    const accounts = accountSheet.getDataRange().getValues();

    let activeAccount = false;

    for (let i = 1; i < accounts.length; i++) {
      if (
        String(accounts[i][0] || "").trim().toLowerCase() === username &&
        Number(accounts[i][1]) === wardNumber &&
        accounts[i][4] === true &&
        accounts[i][2] &&
        accounts[i][3]
      ) {
        activeAccount = true;
        break;
      }
    }

    if (!activeAccount) {
      throw new Error(
        "This Ward Member account is not active or has no configured password."
      );
    }

    const workflowSheet = getWardWorkflowSheet_();
    const rows = workflowSheet.getDataRange().getValues();

    let workflowRow = -1;

    for (let i = 1; i < rows.length; i++) {
      if (
        String(rows[i][0] || "").trim() === complaintId
      ) {
        workflowRow = i + 1;
        break;
      }
    }

    const now = new Date();

    if (workflowRow === -1) {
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

      syncWardWorkToGrievance_(complaintId, "Not Started", "");
    } else {
      const old = rows[workflowRow - 1];

      workflowSheet.getRange(
        workflowRow, 1, 1, 13
      ).setValues([[
        complaintId,
        wardNumber,
        username,
        "Confirmed",
        old[4] || "Not Started",
        old[5] || "",
        "",
        "",
        "",
        "",
        "",
        "",
        now
      ]]);

      syncWardWorkToGrievance_(
        complaintId,
        old[4] || "Not Started",
        old[5] || ""
      );
    }

    // Notify only the manually selected Ward Member. The notification
    // is created after the President confirms the assignment.
    try {
      createInAppNotification_({
        recipientRole: "WARD_MEMBER",
        recipientUsername: username,
        type: "COMPLAINT_ASSIGNED",
        complaintId: complaintId,
        title: "New complaint assigned",
        message: "The President assigned complaint " + complaintId + " to your ward."
      });
    } catch (notificationError) {
      console.error("Ward Member notification could not be saved: " + notificationError.message);
    }

    return {
      success: true,
      message: "Complaint assigned and confirmed successfully.",
      complaintId: complaintId,
      wardNumber: wardNumber,
      username: username
    };

  } finally {
    lock.releaseLock();
  }
}

/* =========================================================
   4. PRESIDENT: VIEW ASSIGNMENTS
========================================================= */

function getPresidentWardAssignments() {
  verifyAdminAccess();

  const sheet = getWardWorkflowSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { success: true, assignments: [], totalRows: 0 };
  }

  // Resolve columns by header name instead of relying on fixed positions.
  const headerValues = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const headerMap = {};
  headerValues.forEach(function(value, index) {
    const key = String(value || '').trim().toLowerCase();
    if (key) headerMap[key] = index;
  });

  const required = [
    'complaint id', 'assigned ward', 'assigned username',
    'assignment status', 'work status', 'work remarks',
    'resolution requested at', 'president decision'
  ];
  const missing = required.filter(function(name) {
    return headerMap[name] === undefined;
  });
  if (missing.length) {
    throw new Error('Ward Member Workflow is missing required columns: ' + missing.join(', '));
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();
  const assignments = [];

  rows.forEach(function(row) {
    const complaintId = String(row[headerMap['complaint id']] || '').trim();
    if (!complaintId) return;

    assignments.push({
      complaintId: complaintId,
      wardNumber: row[headerMap['assigned ward']],
      username: String(row[headerMap['assigned username']] || '').trim(),
      assignmentStatus: String(row[headerMap['assignment status']] || '').trim(),
      workStatus: String(row[headerMap['work status']] || '').trim(),
      workRemarks: String(row[headerMap['work remarks']] || '').trim(),
      resolutionRequestedAt: (function(value) {
        if (!value) return '';
        if (value instanceof Date && !isNaN(value.getTime())) {
          return Utilities.formatDate(
            value,
            Session.getScriptTimeZone() || 'Asia/Kolkata',
            'dd-MM-yyyy HH:mm:ss'
          );
        }
        return String(value);
      })(row[headerMap['resolution requested at']]),
      presidentDecision: String(row[headerMap['president decision']] || '').trim()
    });
  });

  return {
    success: true,
    assignments: assignments,
    totalRows: lastRow - 1,
    returnedCount: assignments.length,
    spreadsheetId: WM_WORKFLOW_CONFIG.SPREADSHEET_ID,
    sheetName: WM_WORKFLOW_CONFIG.WORKFLOW_SHEET
  };
}

/* =========================================================
   5. WARD MEMBER: GET ASSIGNED COMPLAINTS
========================================================= */

function getWardMemberDashboard(token) {
  const session = requireWardMemberSession_(token);

  const ss = SpreadsheetApp.openById(
    WM_WORKFLOW_CONFIG.SPREADSHEET_ID
  );

  const grievanceSheet = ss.getSheetByName(
    WM_WORKFLOW_CONFIG.GRIEVANCE_SHEET
  );

  if (!grievanceSheet) {
    throw new Error("Grievances sheet not found.");
  }

  const workflowSheet = getWardWorkflowSheet_();

  const grievanceRows = grievanceSheet.getDataRange().getValues();
  const workflowRows = workflowSheet.getDataRange().getValues();

  const complaintMap = {};

  for (let i = 1; i < grievanceRows.length; i++) {
    const row = grievanceRows[i];
    const id = String(row[0] || "").trim();

    if (id) complaintMap[id] = row;
  }

  const complaints = [];

  for (let i = 1; i < workflowRows.length; i++) {
    const work = workflowRows[i];

    const complaintId = String(work[0] || "").trim();
    const assignedWard = Number(work[1]);
    const assignedUsername = String(work[2] || "")
      .trim().toLowerCase();
    const assignmentStatus = String(work[3] || "")
      .trim().toLowerCase();

    if (
      assignedWard !== session.wardNumber ||
      assignedUsername !== session.username ||
      assignmentStatus !== "confirmed"
    ) {
      continue;
    }

    const complaint = complaintMap[complaintId];
    if (!complaint) continue;

    complaints.push({
      complaintId: complaintId,
      submittedDate: complaint[1] instanceof Date
  ? Utilities.formatDate(
      complaint[1],
      Session.getScriptTimeZone(),
      "dd-MM-yyyy"
    )
  : String(complaint[1] || ""),
      requestType: complaint[2],
      category: complaint[6],
      location: complaint[7],
      description: complaint[8],
      hasPhoto: Boolean(complaint[9]),
      complaintStatus: complaint[11],
      adminRemarks: complaint[12],
      workStatus: work[4] || "Not Started",
      workRemarks: work[5] || "",
      resolutionRequestedAt: work[6] instanceof Date
  ? Utilities.formatDate(
      work[6],
      Session.getScriptTimeZone(),
      "dd-MM-yyyy HH:mm:ss"
    )
  : String(work[6] || ""),
      presidentDecision: work[7] || ""
    });
  }

  return {
    success: true,
    username: session.username,
    wardNumber: session.wardNumber,
    complaints: complaints
  };
}

/* =========================================================
   SYNC WARD WORK PROGRESS TO THE MAIN GRIEVANCE RECORD
   Keeps the separate Ward Member Workflow sheet intact while
   exposing the latest work fields in the Grievances sheet.
========================================================= */

function syncWardWorkToGrievance_(complaintId, workStatus, workRemarks) {
  const ss = SpreadsheetApp.openById(
    WM_WORKFLOW_CONFIG.SPREADSHEET_ID
  );

  const grievanceSheet = ss.getSheetByName(
    WM_WORKFLOW_CONFIG.GRIEVANCE_SHEET
  );

  if (!grievanceSheet) {
    throw new Error("Grievances sheet not found.");
  }

  ensureHeaders_(grievanceSheet);
  const headerMap = getHeaderMap_(grievanceSheet);

  const idColumn = headerMap["Complaint ID"];
  const statusColumn = headerMap["Work Status"];
  const remarksColumn = headerMap["Work Remarks"];

  if (!idColumn || !statusColumn || !remarksColumn) {
    throw new Error("Work Status or Work Remarks columns are missing.");
  }

  const lastRow = grievanceSheet.getLastRow();
  if (lastRow < 2) {
    throw new Error("No grievance records are available.");
  }

  const ids = grievanceSheet
    .getRange(2, idColumn, lastRow - 1, 1)
    .getDisplayValues();

  const targetId = String(complaintId || "").trim().toUpperCase();

  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || "").trim().toUpperCase() === targetId) {
      const rowNumber = i + 2;
      grievanceSheet.getRange(rowNumber, statusColumn).setValue(workStatus);
      grievanceSheet.getRange(rowNumber, remarksColumn)
        .setValue(safeCell_(workRemarks));
      SpreadsheetApp.flush();
      return true;
    }
  }

  throw new Error("Matching grievance record not found for work-progress sync.");
}


/* =========================================================
   6. WARD MEMBER: UPDATE PROGRESS
========================================================= */

function updateWardMemberProgress(token, complaintId, remarks) {
  const session = requireWardMemberSession_(token);

  complaintId = String(complaintId || "").trim();
  remarks = String(remarks || "").trim();

  if (!complaintId) {
    throw new Error("Complaint ID is required.");
  }

  if (!remarks || remarks.length > 2000) {
    throw new Error(
      "Enter work remarks (maximum 2,000 characters)."
    );
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getWardWorkflowSheet_();
    const rows = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];

      if (
        String(row[0]).trim() === complaintId &&
        Number(row[1]) === session.wardNumber &&
        String(row[2]).trim().toLowerCase() === session.username &&
        String(row[3]).trim().toLowerCase() === "confirmed"
      ) {
        const currentStatus = String(row[4] || "").trim();

        if (
          currentStatus === "Resolution Requested" ||
          currentStatus === "Closed"
        ) {
          throw new Error(
            "Progress cannot be changed after a resolution request."
          );
        }

        sheet.getRange(i + 1, 5, 1, 3).setValues([[
          "In Progress",
          remarks,
          ""
        ]]);

        sheet.getRange(i + 1, 13).setValue(new Date());

        syncWardWorkToGrievance_(complaintId, "In Progress", remarks);

        return {
          success: true,
          message: "Work progress updated."
        };
      }
    }

    throw new Error(
      "Complaint not found or not assigned to your account."
    );

  } finally {
    lock.releaseLock();
  }
}

/* =========================================================
   7. WARD MEMBER: REQUEST RESOLUTION
========================================================= */

function requestWardMemberResolution(token, complaintId, remarks) {
  const session = requireWardMemberSession_(token);

  complaintId = String(complaintId || "").trim();
  remarks = String(remarks || "").trim();

  if (!complaintId) {
    throw new Error("Complaint ID is required.");
  }

  if (!remarks || remarks.length > 2000) {
    throw new Error(
      "Enter resolution details (maximum 2,000 characters)."
    );
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getWardWorkflowSheet_();
    const rows = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];

      if (
        String(row[0]).trim() === complaintId &&
        Number(row[1]) === session.wardNumber &&
        String(row[2]).trim().toLowerCase() === session.username &&
        String(row[3]).trim().toLowerCase() === "confirmed"
      ) {
        const currentStatus = String(row[4] || "").trim();

        if (
          currentStatus === "Resolution Requested" ||
          currentStatus === "Closed"
        ) {
          throw new Error(
            "A resolution request has already been submitted."
          );
        }

        const now = new Date();

        sheet.getRange(i + 1, 5, 1, 4).setValues([[
          "Resolution Requested",
          remarks,
          now,
          "Pending"
        ]]);

        sheet.getRange(i + 1, 13).setValue(now);

        syncWardWorkToGrievance_(complaintId, "Resolution Requested", remarks);

        return {
          success: true,
          message: "Resolution submitted for President approval."
        };
      }
    }

    throw new Error(
      "Complaint not found or not assigned to your account."
    );

  } finally {
    lock.releaseLock();
  }
}

function testPresidentAssignmentFunction() {
  Logger.log("Project ID: " + ScriptApp.getScriptId());
  Logger.log(
    "getPresidentWardAssignments: " +
    typeof getPresidentWardAssignments
  );
}

/* =========================================================
   8. PRESIDENT: REVIEW WARD MEMBER RESOLUTION REQUEST
   Approval closes the complaint officially. Rejection returns
   the work item to In Progress for further action.
========================================================= */
function decideWardMemberResolution(complaintId, decision, presidentRemarks) {
  verifyAdminAccess();

  complaintId = String(complaintId || '').trim().toUpperCase();
  decision = String(decision || '').trim().toUpperCase();
  presidentRemarks = String(presidentRemarks || '').trim();

  if (!complaintId) throw new Error('Complaint ID is required.');
  if (decision !== 'APPROVED' && decision !== 'REJECTED') {
    throw new Error('Decision must be APPROVED or REJECTED.');
  }
  if (presidentRemarks.length > 2000) {
    throw new Error('President remarks cannot exceed 2,000 characters.');
  }
  if (decision === 'REJECTED' && !presidentRemarks) {
    throw new Error('Enter a reason when rejecting a resolution request.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const workflow = getWardWorkflowSheet_();
    const values = workflow.getDataRange().getValues();
    let workflowRow = -1;
    let workflowData;

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || '').trim().toUpperCase() === complaintId) {
        workflowRow = i + 1;
        workflowData = values[i];
        break;
      }
    }
    if (workflowRow < 0) throw new Error('Ward Member workflow record not found.');
    if (String(workflowData[4] || '').trim() !== 'Resolution Requested' ||
        String(workflowData[7] || '').trim().toUpperCase() !== 'PENDING') {
      throw new Error('This complaint does not have a pending resolution request.');
    }

    const grievance = findWardGrievance_(complaintId);
    if (!grievance) throw new Error('Complaint record not found.');

    const ss = SpreadsheetApp.openById(WM_WORKFLOW_CONFIG.SPREADSHEET_ID);
    const grievanceSheet = ss.getSheetByName(WM_WORKFLOW_CONFIG.GRIEVANCE_SHEET);
    const headers = getHeaderMap_(grievanceSheet);
    const now = new Date();
    const actor = Session.getActiveUser().getEmail() || 'President';

    if (decision === 'APPROVED') {
      workflow.getRange(workflowRow, 5).setValue('Resolved');
      workflow.getRange(workflowRow, 8).setValue('Approved');
      workflow.getRange(workflowRow, 10).setValue(true);
      workflow.getRange(workflowRow, 11).setValue(actor);
      workflow.getRange(workflowRow, 12).setValue(now);

      grievanceSheet.getRange(grievance.row, headers['Status']).setValue('Resolved');
      if (presidentRemarks) {
        grievanceSheet.getRange(grievance.row, headers['Admin Remarks'])
          .setValue(safeCell_(presidentRemarks));
      }
    } else {
      workflow.getRange(workflowRow, 5).setValue('In Progress');
      workflow.getRange(workflowRow, 8).setValue('Rejected');
      workflow.getRange(workflowRow, 10).setValue(false);
      workflow.getRange(workflowRow, 11).setValue('');
      workflow.getRange(workflowRow, 12).setValue('');
      workflow.getRange(workflowRow, 6).setValue(presidentRemarks);
    }

    workflow.getRange(workflowRow, 13).setValue(now);
    grievanceSheet.getRange(grievance.row, headers['Last Updated'])
      .setValue(now).setNumberFormat('dd-MM-yyyy HH:mm:ss');
    SpreadsheetApp.flush();

    return {
      success: true,
      complaintId: complaintId,
      decision: decision,
      complaintStatus: decision === 'APPROVED' ? 'Resolved' : String(grievance.values[headers['Status'] - 1] || 'In Progress'),
      workStatus: decision === 'APPROVED' ? 'Resolved' : 'In Progress',
      message: decision === 'APPROVED'
        ? 'Resolution approved. Complaint marked Resolved.'
        : 'Resolution rejected. Complaint returned to In Progress.'
    };
  } finally {
    lock.releaseLock();
  }
}

function approveWardMemberResolution(complaintId, presidentRemarks) {
  return decideWardMemberResolution(complaintId, 'APPROVED', presidentRemarks);
}

function rejectWardMemberResolution(complaintId, presidentRemarks) {
  return decideWardMemberResolution(complaintId, 'REJECTED', presidentRemarks);
}
