const {onCall, HttpsError} = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();

const roles = new Set(["admin", "user", "manager", "subManager"]);

exports.setUserRole = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "admin") {
    throw new HttpsError("permission-denied", "Only admins can assign roles.");
  }

  const {uid, role} = request.data || {};
  if (typeof uid !== "string" || uid.length === 0 || !roles.has(role)) {
    throw new HttpsError(
        "invalid-argument",
        "Provide a user uid and a valid role.",
    );
  }

  if (uid === request.auth.uid) {
    throw new HttpsError(
        "failed-precondition",
        "Use another admin account to change your own role.",
    );
  }

  const user = await admin.auth().getUser(uid);
  await admin.auth().setCustomUserClaims(uid, {
    ...user.customClaims,
    role,
  });

  return {uid, role};
});
