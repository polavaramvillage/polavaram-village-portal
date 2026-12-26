
/* =========================================================
   POLAVARAM VILLAGE PORTAL
   WARD MEMBER AUTHENTICATION
   Ward 1 to Ward 10
========================================================= */

const WM_AUTH_CONFIG = {
  SPREADSHEET_ID: "1eM-tgtIHILsmJCk9jE-l5tU3Ukbvxj6-hFUPCxfGG8U",
  ACCOUNT_SHEET: "Ward Member Accounts",
  SESSION_PREFIX: "WM_SESSION_",
  LOGIN_PREFIX: "WM_LOGIN_",
  SESSION_DURATION_SECONDS: 21600,
  MAX_LOGIN_ATTEMPTS: 5,
  LOGIN_LOCK_SECONDS: 900,
  PBKDF2_ITERATIONS: 12000
};

const WM_ACCOUNT_HEADERS = [
  "Username",
  "Ward Number",
  "Password Salt",
  "Password Hash",
  "Active",
  "Created At",
  "Updated At"
];

/* =========================================================
   1. ACCOUNT SHEET
========================================================= */

function getWardMemberAccountsSheet_() {
  const ss = SpreadsheetApp.openById(
    WM_AUTH_CONFIG.SPREADSHEET_ID
  );

  let sheet = ss.getSheetByName(
    WM_AUTH_CONFIG.ACCOUNT_SHEET
  );

  if (!sheet) {
    sheet = ss.insertSheet(
      WM_AUTH_CONFIG.ACCOUNT_SHEET
    );

    sheet.getRange(
      1, 1, 1, WM_ACCOUNT_HEADERS.length
    ).setValues([WM_ACCOUNT_HEADERS]);

    sheet.setFrozenRows(1);
  }

  const headers = sheet.getRange(
    1, 1, 1, WM_ACCOUNT_HEADERS.length
  ).getValues()[0];

  for (let i = 0; i < WM_ACCOUNT_HEADERS.length; i++) {
    if (String(headers[i]).trim() !== WM_ACCOUNT_HEADERS[i]) {
      throw new Error(
        "Ward Member Accounts sheet headers do not match the expected structure."
      );
    }
  }

  return sheet;
}

/* =========================================================
   2. INITIALIZE TEN ACCOUNTS
========================================================= */

function initializeWardMemberAccounts() {
  verifyAdminAccess();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getWardMemberAccountsSheet_();
    const values = sheet.getDataRange().getValues();

    const existing = new Set(
      values.slice(1).map(row =>
        String(row[0] || "").trim().toLowerCase()
      )
    );

    const now = new Date();
    const newRows = [];

    for (let ward = 1; ward <= 10; ward++) {
      const username = "ward" + ward;

      if (!existing.has(username)) {
        newRows.push([
          username,
          ward,
          "",
          "",
          false,
          now,
          now
        ]);
      }
    }

    if (newRows.length) {
      sheet.getRange(
        sheet.getLastRow() + 1,
        1,
        newRows.length,
        WM_ACCOUNT_HEADERS.length
      ).setValues(newRows);
    }

    return {
      success: true,
      accountsCreated: newRows.length,
      totalWardAccounts: 10
    };

  } finally {
    lock.releaseLock();
  }
}

/* =========================================================
   3. PASSWORD HASHING
========================================================= */

function wardMemberDerivePasswordHash_(password, salt) {
  const passwordBytes = Utilities.newBlob(
    password,
    "text/plain"
  ).getBytes();

  const saltBytes = Utilities.newBlob(
    salt,
    "text/plain"
  ).getBytes();

  const block = saltBytes.concat([0, 0, 0, 1]);

  let u = Utilities.computeHmacSha256Signature(
    block,
    passwordBytes
  );

  const result = u.slice();

  for (
    let i = 1;
    i < WM_AUTH_CONFIG.PBKDF2_ITERATIONS;
    i++
  ) {
    u = Utilities.computeHmacSha256Signature(
      u,
      passwordBytes
    );

    for (let j = 0; j < result.length; j++) {
      result[j] = result[j] ^ u[j];
    }
  }

  return Utilities.base64Encode(result);
}

function wardMemberConstantTimeCompare_(a, b) {
  a = String(a || "");
  b = String(b || "");

  let difference = a.length ^ b.length;
  const maxLength = Math.max(a.length, b.length);

  for (let i = 0; i < maxLength; i++) {
    difference |=
      (a.charCodeAt(i) || 0) ^
      (b.charCodeAt(i) || 0);
  }

  return difference === 0;
}

/* =========================================================
   4. PASSWORD SETUP / RESET
========================================================= */

function setWardMemberPassword(username, password) {
  verifyAdminAccess();

  username = String(username || "")
    .trim()
    .toLowerCase();

  password = String(password || "");

  if (!/^ward([1-9]|10)$/.test(username)) {
    throw new Error("Invalid Ward Member username.");
  }

  if (password.length < 12 || password.length > 128) {
    throw new Error(
      "Password must contain between 12 and 128 characters."
    );
  }

  const wardNumber = Number(username.replace("ward", ""));

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getWardMemberAccountsSheet_();
    const values = sheet.getDataRange().getValues();

    let accountRow = -1;

    for (let i = 1; i < values.length; i++) {
      if (
        String(values[i][0] || "").trim().toLowerCase() === username
      ) {
        accountRow = i + 1;
        break;
      }
    }

    if (accountRow === -1) {
      throw new Error(
        "Ward Member account not found. Initialize accounts first."
      );
    }

    const salt =
      Utilities.getUuid() + Utilities.getUuid();

    const passwordHash =
      wardMemberDerivePasswordHash_(password, salt);

    const now = new Date();

    sheet.getRange(accountRow, 2, 1, 6).setValues([[
      wardNumber,
      salt,
      passwordHash,
      true,
      values[accountRow - 1][5] || now,
      now
    ]]);

    // Revoke existing sessions for this account.
    wardMemberRevokeUserSessions_(username);

    return {
      success: true,
      message: "Password configured successfully.",
      username: username,
      wardNumber: wardNumber
    };

  } finally {
    lock.releaseLock();
  }
}

/* =========================================================
   5. TOKEN HELPERS
========================================================= */

function wardMemberHashToken_(token) {
  return Utilities.base64Encode(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      token
    )
  );
}

function wardMemberLoginLockKey_(username) {
  return WM_AUTH_CONFIG.LOGIN_PREFIX + username;
}

function wardMemberSessionKey_(token) {
  return WM_AUTH_CONFIG.SESSION_PREFIX +
    wardMemberHashToken_(token);
}

/* =========================================================
   6. REVOKE ACCOUNT SESSIONS
========================================================= */

function wardMemberRevokeUserSessions_(username) {
  const cache = CacheService.getScriptCache();
  const key = "WM_USER_SESSIONS_" + username;

  const stored = cache.get(key);

  if (!stored) return;

  let tokens = [];

  try {
    tokens = JSON.parse(stored);
  } catch (error) {
    cache.remove(key);
    return;
  }

  tokens.forEach(tokenHash => {
    cache.remove(WM_AUTH_CONFIG.SESSION_PREFIX + tokenHash);
  });

  cache.remove(key);
}

/* =========================================================
   7. LOGIN
========================================================= */

function loginWardMember(username, password) {
  username = String(username || "")
    .trim()
    .toLowerCase();

  password = String(password || "");

  if (!/^ward([1-9]|10)$/.test(username)) {
    throw new Error("Invalid username or password.");
  }

  if (!password || password.length > 128) {
    throw new Error("Invalid username or password.");
  }

  const cache = CacheService.getScriptCache();
  const attemptKey = wardMemberLoginLockKey_(username);

  const attempts = Number(cache.get(attemptKey) || 0);

  if (attempts >= WM_AUTH_CONFIG.MAX_LOGIN_ATTEMPTS) {
    throw new Error(
      "Too many failed attempts. Please try again after 15 minutes."
    );
  }

  const sheet = getWardMemberAccountsSheet_();
  const values = sheet.getDataRange().getValues();

  let account = null;

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][0] || "").trim().toLowerCase() === username
    ) {
      account = values[i];
      break;
    }
  }

  if (
    !account ||
    account[4] !== true ||
    !account[2] ||
    !account[3]
  ) {
    wardMemberRecordFailedLogin_(username);
    throw new Error("Invalid username or password.");
  }

  const suppliedHash = wardMemberDerivePasswordHash_(
    password,
    String(account[2])
  );

  if (!wardMemberConstantTimeCompare_(
    suppliedHash,
    String(account[3])
  )) {
    wardMemberRecordFailedLogin_(username);
    throw new Error("Invalid username or password.");
  }

  cache.remove(attemptKey);

  const wardNumber = Number(account[1]);

  if (
    !Number.isInteger(wardNumber) ||
    wardNumber < 1 ||
    wardNumber > 10 ||
    wardNumber !== Number(username.replace("ward", ""))
  ) {
    throw new Error("Account configuration is invalid.");
  }

  const token =
    Utilities.getUuid() + Utilities.getUuid();

  const tokenHash = wardMemberHashToken_(token);

  const session = {
    username: username,
    wardNumber: wardNumber,
    expiresAt: Date.now() +
      WM_AUTH_CONFIG.SESSION_DURATION_SECONDS * 1000
  };

  const sessionKey =
    WM_AUTH_CONFIG.SESSION_PREFIX + tokenHash;

  const userSessionKey =
    "WM_USER_SESSIONS_" + username;

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    let userTokens = [];

    try {
      userTokens = JSON.parse(
        cache.get(userSessionKey) || "[]"
      );
    } catch (error) {
      userTokens = [];
    }

    // Keep at most three active sessions per account.
    while (userTokens.length >= 3) {
      const oldest = userTokens.shift();
      cache.remove(
        WM_AUTH_CONFIG.SESSION_PREFIX + oldest
      );
    }

    userTokens.push(tokenHash);

    cache.put(
      sessionKey,
      JSON.stringify(session),
      WM_AUTH_CONFIG.SESSION_DURATION_SECONDS
    );

    cache.put(
      userSessionKey,
      JSON.stringify(userTokens),
      WM_AUTH_CONFIG.SESSION_DURATION_SECONDS
    );

  } finally {
    lock.releaseLock();
  }

  return {
    success: true,
    token: token,
    username: username,
    wardNumber: wardNumber,
    expiresAt: session.expiresAt
  };
}

function wardMemberRecordFailedLogin_(username) {
  const cache = CacheService.getScriptCache();
  const key = wardMemberLoginLockKey_(username);

  const attempts = Number(cache.get(key) || 0) + 1;

  cache.put(
    key,
    String(attempts),
    WM_AUTH_CONFIG.LOGIN_LOCK_SECONDS
  );
}

/* =========================================================
   8. VALIDATE SESSION
========================================================= */

function requireWardMemberSession_(token) {
  token = String(token || "");

  if (!token || token.length > 256) {
    throw new Error(
      "Your session is invalid. Please log in again."
    );
  }

  const cache = CacheService.getScriptCache();
  const sessionKey = wardMemberSessionKey_(token);
  const stored = cache.get(sessionKey);

  if (!stored) {
    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  let session;

  try {
    session = JSON.parse(stored);
  } catch (error) {
    cache.remove(sessionKey);
    throw new Error("Invalid session. Please log in again.");
  }

  if (
    !session.username ||
    !session.wardNumber ||
    !session.expiresAt ||
    Date.now() > Number(session.expiresAt)
  ) {
    cache.remove(sessionKey);
    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  const sheet = getWardMemberAccountsSheet_();
  const values = sheet.getDataRange().getValues();

  let accountActive = false;

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][0] || "").trim().toLowerCase() ===
        session.username &&
      values[i][4] === true &&
      Number(values[i][1]) === Number(session.wardNumber)
    ) {
      accountActive = true;
      break;
    }
  }

  if (!accountActive) {
    cache.remove(sessionKey);
    throw new Error("This Ward Member account is inactive.");
  }

  return {
    username: session.username,
    wardNumber: Number(session.wardNumber),
    expiresAt: Number(session.expiresAt)
  };
}

/* =========================================================
   9. FRONTEND SESSION INFORMATION
========================================================= */

function getWardMemberSessionInfo(token) {
  const session = requireWardMemberSession_(token);

  return {
    success: true,
    username: session.username,
    wardNumber: session.wardNumber,
    expiresAt: session.expiresAt
  };
}

/* =========================================================
   10. LOGOUT
========================================================= */

function logoutWardMember(token) {
  token = String(token || "");

  if (!token || token.length > 256) {
    return { success: true };
  }

  const cache = CacheService.getScriptCache();
  const tokenHash = wardMemberHashToken_(token);
  const sessionKey =
    WM_AUTH_CONFIG.SESSION_PREFIX + tokenHash;

  const stored = cache.get(sessionKey);

  if (stored) {
    try {
      const session = JSON.parse(stored);
      const userKey =
        "WM_USER_SESSIONS_" + session.username;

      let tokens = JSON.parse(
        cache.get(userKey) || "[]"
      );

      tokens = tokens.filter(item => item !== tokenHash);

      if (tokens.length) {
        cache.put(
          userKey,
          JSON.stringify(tokens),
          WM_AUTH_CONFIG.SESSION_DURATION_SECONDS
        );
      } else {
        cache.remove(userKey);
      }

    } catch (error) {
      // Continue with token revocation.
    }
  }

  cache.remove(sessionKey);

  return {
    success: true,
    message: "Logged out successfully."
  };
}
