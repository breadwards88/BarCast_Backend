const {onCall, HttpsError} = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();

const roles = new Set(["admin", "manager", "subManager"]);
const rolePriority = ["admin", "manager", "subManager"];

/**
 * Checks whether a callable request carries an admin role.
 * @param {Object} request The callable request.
 * @return {boolean} Whether the caller is an admin.
 */
function isAdmin(request) {
  const claims = request.auth && request.auth.token;
  return Boolean(claims && (
    claims.role === "admin" ||
    (Array.isArray(claims.roles) && claims.roles.includes("admin"))
  ));
}

/**
 * Reads elevated roles from current or legacy custom claims.
 * @param {Object} claims Firebase Authentication custom claims.
 * @return {Array<string>} The user's elevated roles.
 */
function getAssignedRoles(claims) {
  if (Array.isArray(claims.roles)) {
    return rolePriority.filter((role) => claims.roles.includes(role));
  }
  return roles.has(claims.role) ? [claims.role] : [];
}

exports.listAccounts = onCall(async (request) => {
  if (!isAdmin(request)) {
    throw new HttpsError(
        "permission-denied",
        "Only admins can manage accounts.",
    );
  }

  const {pageToken} = request.data || {};
  if (pageToken !== undefined && typeof pageToken !== "string") {
    throw new HttpsError(
        "invalid-argument",
        "The page token must be a string.",
    );
  }

  const result = await admin.auth().listUsers(100, pageToken);
  return {
    accounts: result.users
        .filter((user) => user.uid !== request.auth.uid)
        .map((user) => ({
          uid: user.uid,
          email: user.email || null,
          creationTime: user.metadata.creationTime || null,
          roles: ["user", ...getAssignedRoles(user.customClaims || {})],
        })),
    nextPageToken: result.pageToken || null,
  };
});

exports.setUserRole = onCall(async (request) => {
  if (!isAdmin(request)) {
    throw new HttpsError("permission-denied", "Only admins can assign roles.");
  }

  const {uid, role, action} = request.data || {};
  if (
    typeof uid !== "string" ||
    uid.trim().length === 0 ||
    (!roles.has(role) && role !== "user") ||
    (action !== undefined && action !== "grant" && action !== "revoke")
  ) {
    throw new HttpsError(
        "invalid-argument",
        "Provide a user uid, valid role, and optional grant or revoke action.",
    );
  }

  if (uid === request.auth.uid) {
    throw new HttpsError(
        "failed-precondition",
        "Use another admin account to change your own role.",
    );
  }

  const user = await admin.auth().getUser(uid);
  const assignedRoles = getAssignedRoles(user.customClaims || {});
  let nextRoles;

  if (action === "grant") {
    if (role === "user") {
      nextRoles = [];
    } else {
      nextRoles = rolePriority.filter(
          (item) => assignedRoles.includes(item) || item === role,
      );
    }
  } else if (action === "revoke") {
    if (role === "user") {
      throw new HttpsError(
          "failed-precondition",
          "Every account retains the default user role.",
      );
    }
    nextRoles = assignedRoles.filter((item) => item !== role);
  } else {
    nextRoles = role === "user" ? [] : [role];
  }

  const primaryRole =
    rolePriority.find((item) => nextRoles.includes(item)) || "user";
  await admin.auth().setCustomUserClaims(uid, {
    ...user.customClaims,
    role: primaryRole,
    roles: nextRoles,
  });

  return {uid, role: primaryRole, roles: ["user", ...nextRoles]};
});
