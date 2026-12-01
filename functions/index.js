const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

// Initialize the Admin SDK
admin.initializeApp();

// HTTP function to make a user an Admin
exports.makeAdmin = onRequest(async (req, res) => {
    const uid = req.query.uid;
    if (!uid) {
        res.status(400).send("Missing uid query parameter.");
        return;
    }
    try {
        // Set the custom admin claim
        await admin.auth().setCustomUserClaims(uid, { admin: true });
        res.status(200).send(`Successfully granted admin claim to user ${uid}`);
    } catch (error) {
        res.status(500).send(`Error granting claim: ${error}`);
    }
});