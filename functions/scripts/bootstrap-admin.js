const admin = require("firebase-admin");

const uid = process.argv[2];
if (typeof uid !== "string" || uid.length === 0) {
  throw new Error("Usage: npm run bootstrap-admin -- <firebase-auth-uid>");
}

admin.initializeApp();

/**
 * Assigns the first admin role using trusted local Admin SDK credentials.
 */
async function bootstrapAdmin() {
  const user = await admin.auth().getUser(uid);
  await admin.auth().setCustomUserClaims(uid, {
    ...user.customClaims,
    role: "admin",
  });
  console.log(`Granted admin role to ${uid}.`);
}

bootstrapAdmin();
