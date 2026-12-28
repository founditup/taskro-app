# Release acceptance matrix

Use distinct accounts and disposable fixtures in the target test environment. Record actual outcomes, commit, configuration, and migration versions. The matrix is a procedure, not a claim that these checks have passed on every deployment.

| Scenario | Expected observation | Negative/recovery check |
| --- | --- | --- |
| Customer submits request | Real task ID and admin-visible brief/stops | Demo does not masquerade as live submission |
| Price review | Customer sees current offer and can respond | Stale offer rejected/reloaded |
| Admin approval | Correct release/payment-pending state | Wrong membership cannot approve |
| Manual UPI receipt | Exact independently confirmed amount releases work | Duplicate/wrong amount rejected |
| Worker discovery | Eligible dispatchable task appears | Unapproved or unavailable work remains excluded |
| Competing claims | One assignment winner | Loser refreshes without overwriting |
| Work notes and proof | Assigned worker saves separate notes and evidence | Unrelated user cannot edit/read private evidence |
| Completion | Customer code verified server-side | Expired/incorrect/locked codes handled |
| Direct connection | Accepted parties exchange messages/media | Pending or blocked connection denied |
| Voice/video call | Separate call screen and correct teardown | Reject, cancel, timeout, permission/network failure |
| Maps | Suggestion resolves to correct ordered saved stops | Failed lookup cannot silently save an invalid pin |
| Account/recovery | Correct audience and redirects after sign-in/reset | No role escalation or stale account cache |
| CMS | Published content reaches customer view | Preview/unpublished content stays separate |
| Analytics | Charts reconcile with known authorized records | Empty/error states show no invented values |
| API documentation | Guides, specs, and Scalar pages load | No credentials or production request execution |

Native checks require actual platform evidence; a web export cannot close those rows for Android or iOS. Payment record checks do not certify bank settlement or worker payout.
