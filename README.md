# BarCast Backend

## Firestore roles and access

Firestore authorization is enforced in `firestore.rules`. Roles are stored as
Firebase Authentication custom claims (`roles`), not in client-editable profile
documents. Existing single-role (`role`) claims remain supported. Every signed-in
account has the basic `user` role; elevated roles are stored in the `roles` list.

| Role | Permissions |
| --- | --- |
| `admin` | Read, write, and delete any Firestore document; assign roles through the callable function. |
| `user` | Create, read, update, and delete their own `plans` and `vibeReports`; read bars and events. |
| `manager` | Edit assigned bars and events, manage their `subManagerUids`, and delete events. |
| `subManager` | Edit bars and events for bars whose `subManagerUids` contains their UID. |

Neither managers nor sub-managers can delete bars. Sub-managers cannot delete
events or change staff assignments. Only admins can manage the `managerUids`
array; managers can manage the `subManagerUids` array on bars assigned to them.
Plans and vibe reports must include an `ownerUid` field matching the owner's
Firebase Authentication UID. Events must include a `barId` matching the
corresponding bar document ID. All authenticated users can read bars and events.

Admins can view other accounts through the `listAccounts` callable function and
grant or revoke roles through `setUserRole` with `{uid, role, action}` where
`action` is `grant` or `revoke`. The legacy `{uid, role}` form still replaces
the account's elevated role. A user's role must be `manager` or `subManager`
before a bar assignment can grant access. Admins populate `managerUids`;
managers can populate `subManagerUids` on bars assigned to them.

## Initial admin setup

Run this once from a trusted machine with Application Default Credentials
authorized for the Firebase project (for example, after `gcloud auth
application-default login`):

```powershell
npm --prefix functions run bootstrap-admin -- <firebase-auth-uid>
```

The script uses the Firebase Admin SDK locally and does not expose a public
bootstrap endpoint. Deploy Firestore rules and functions with:

```powershell
firebase deploy --only firestore:rules,functions
```

After a role is changed, the affected user must refresh their Firebase ID token
before the new custom claim is reflected in Firestore requests.
