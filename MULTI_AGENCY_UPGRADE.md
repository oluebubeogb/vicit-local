# Vicit multi-agency upgrade

## Roles

> **v33:** Super Admin II and Super Gate Officer are removed (see v33 updates). Current roles: Super Admin, Agency Admin, Staff, Gate Officer.

- **Super Admin** — environment-seeded deployment owner. Can create agencies, Super Admin IIs and Super Gate Officers; appoint and suspend platform operators; create agency Staff, Gate Officers and Agency Admins; view cross-agency activity; Super Gate Officers are automatically on every agency checkpoint.
- **Super Admin II** — appointed only by the Super Admin. Has only the explicit platform permissions selected at appointment. Cannot appoint another Super Admin II or change the Super Admin account.
- **Agency Admin** — retains the existing Vicit administrator experience and is restricted to their own agency's data.
- **Gate Officer** — belongs to one agency and can operate only checkpoints assigned within that agency.
- **Super Gate Officer** — can view cross-agency gate activity and is automatically on every checkpoint and gate across all agencies (same as the Super Admin); no per-checkpoint assignment is needed.

## Platform screens

- `/platform` — agency creation, platform operator management, global gate officer assignments and agency staff/gate/admin onboarding.
- `/locations` — agency locations, ordered gates, and local gate-officer assignment.
- `/gate` — QR/passphrase lookup, checkpoint pass/deny, withheld/allowed particulars and optional image evidence.
- `/gate/visits` — agency-scoped or cross-agency visitor activity according to role and permissions.

## Checkpoint behavior

Gates are ordered within a Location. A visitor cannot pass a later active gate until each earlier active gate in that location has a `PASSED` event. Each event records the gate, officer, decision, timestamp, notes and particulars. `WITHHELD` particulars are displayed before `ALLOWED` particulars. Optional images are stored in `PHOTO_STORAGE_PATH/particulars`. The visitor's overall `ARRIVED` status is set only after the final active checkpoint passes. A later denial does not delete earlier checkpoint events.

## Gate pass protocol (v22)

One platform-wide setting, chosen by the Super Admin under **Platform → Gate pass protocol** (`PlatformSettings.gatePassProtocol`, default `NONE`). Gate 1 is the Main Gate (lowest sequence on the route); Gate 2 is the agency gate.

- **Option 1 · Plain tags (`PLAIN_TAGS`)** — the agency's own tags. Vicit does not generate them and they carry no QR code. The only scan is still the guest's registration QR, passphrase or no-phone photo match. At each gate the officer taps **Tag issued**; the tag number is optional. Gate 2 also records the exact destination (prefilled from the host).
- **Option 2 · Printed pass (`PRINTED_PASS`)** — after check-in at the Main Gate, Vicit generates a CR80 card (85.6 × 54 mm). It shows the agency logo, photo, name, host, agency, destination, valid-until and the **same registration QR**; no new QR is made. Gate 2 scans that QR, and no second card is printed. Each pass has Print and Download icons. Several guests can be printed or downloaded together from a visit or the Visits page as **one multi-page PDF** (one pass per page, not a zip).
- **Option 3 · No cards (`NONE`)** — the previous behaviour.

Each issued tag or pass is a `GatePassItem` row (one per guest per gate). Exit at a gate is refused **by the API** until every item issued there is marked **Returned**, or **Lost** with a reason. The final exit also needs every item closed, and the legacy exit endpoint and linked-visit mirroring respect the same rule. Items issued before the protocol changes still have to be closed at exit. The Visits page, the gate page (mobile checkpoints included), the agency dashboard and the platform overview show a **Tags / passes out** count with the list of unreturned items.

Audit actions: `GATE_PASS_PROTOCOL_CHANGED`, `TAG_ISSUED`, `TAG_RETURNED`, `TAG_LOST`, `PASS_ISSUED`, `PASS_RETURNED`, `PASS_LOST`, `PASS_PRINTED`, `PASS_DOWNLOADED`.

API: `GET/PATCH /gate/pass-protocol`, `POST /gate/pass-items`, `PATCH /gate/pass-items/:id` (`{status: RETURNED|LOST, reason}`), `GET /gate/pass-items/outstanding`, `POST /gate/pass-items/for-visitors`, `POST /gate/passes/preview`, `POST /gate/passes/pdf` (`{visitorIds, mode: print|download}` → `application/pdf`).

Migration: `20261117090000_v22_gate_pass_protocol` (applied by `prisma migrate deploy` on start). The new backend dependency `pdfkit` is installed by `npm install` in the Docker build.

### v23 updates

- **Printed pass redesign (CR80):** the agency logo and name sit top-left with a large “Visitor” top-right, above a thin rule. The left column has the photo, the name (long names shrink to fit two lines) and the host's department or the agency. A thin divider separates it from Host, Destination (a chip with a building icon), Valid until and the registration QR (same value) at the bottom right. The v22 footer is kept. The agency colour is used only for the corner swooshes, the rule, the divider and the chip tint; text is navy. The PDF and the on-screen preview share the same geometry. Photos stored as WebP still print as initials, because the backend has no image converter.
- **Invite emails:** a guest with an email is always emailed, whatever is in the phone field; only guests without an email are no phone / no-contact. Delivery failures are now returned as `emailsFailed` (create and approve) and shown on the invite screen with a **Resend email** button (`POST /invites/:id/resend-emails`, for the host, an agency admin or the Super Admin). Failures are also written to the `INVITE_GUESTS_NOTIFIED` audit entry.

### v24 updates

- **Photo review before QR:** on the guest link (single and group invites, per guest), the captured photo is shown with **Retake** and **Proceed to QR code**. `POST /visitors/:token/:visitorId/photo/preview` only stages the photo; the QR is generated and emailed by `POST /visitors/:token/:visitorId/photo/confirm`. The old one-step `POST .../photo` still works for cached pages: it stages and confirms in one call.
- **Retake after QR:** the same link lets a guest retake, review and proceed again. Only the photo changes. The QR value, pass token and stored QR image stay the same, and the QR email is sent again. Each retake updates `photoTakenAt` / `photoRetakes`, adds “Photo retaken” to the visit timeline, writes a `PHOTO_RETAKEN` audit entry and sends the host an in-app note.
- **Lock:** the backend refuses a (re)take once the guest has arrived or passed any checkpoint, or the visit is cancelled, denied, exited or expired. Expired means past the later of the link expiry and the end of the visit day. The link shows “Your photo can no longer be changed - please see the gate officer.”
- Migration `20261117200000_v24_photo_retake` adds `Visitor.photoTakenAt` and `Visitor.photoRetakes`.

### v25 updates

- **Locations & gates editing.** Agency Admins (own agency) and the Super Admin (any agency, picked at the top of the page or via `/locations?orgId=`) can edit a location (name, code, address) and a gate (name, code, admissions, particulars check, daily limit) with the pencil icon. It opens the same overlay as Add. Changes are audited as `LOCATION_UPDATED` and `GATE_UPDATED`.
- **Remove a gate officer.** Every assigned officer has a "−" button with a "Remove <name> from <gate>?" confirmation. Only the assignment is removed; past checkpoint records stay. Audited as `GATE_OFFICER_UNASSIGNED`.
- **Allow Super Admins to invite visitors** (Branding → Visitor invites, default ON). When OFF, Invite is hidden for Super Admin and Super Admin II, and the API refuses new invites from them. Their earlier invites stay in Visits, history and audit.
- **Profile header builder** (Branding, Super Admin only, one template set for all agencies). It covers the dashboard greeting, the host profile card (`/u/<id>`) and the My profile header. Placeholders: `[fullname] [firstname] [lastname] [email] [phone] [role] [agency] [agencycode] [department]`, plus one per agency custom field (for example `[rank]`). Empty placeholders are dropped together with their separator, so no raw tokens or dangling separators are shown. The defaults reproduce the previous layout. Unit test: `npm run test:profile-template` (frontend).
- Migration `20261118090000_v25_invite_toggle_profile_templates` adds `PlatformSettings.superAdminCanInvite` (default true) and `PlatformSettings.profileTemplates` (JSON, null = defaults).

### v26 updates

- The **Gate pass** setting moved from the Platform page to Branding (Super Admin). The API and behaviour are unchanged.
- Shorter wording: Plain tags, Printed pass, No cards. Officer hints on the gate and Visits pages are shortened too. The printed card text is unchanged.
- No migration.

### v27 updates

- **Gate officers show their gates.** On the Admin users list (All / Admin / Staff / Gate) and in the Super Admin agency workspace, each gate officer has chips under their name for their assigned gates and checkpoints. The first stop of a site is a *gate* and later stops are *checkpoints*. Chips are grouped by site, and "+N more" appears on mobile. "No gate assigned" shows when the officer has none. Super Gate Officers show "All gates & checkpoints".
- **Assign while creating or editing.** When the role is Gate officer, the create card and the edit screen show a "Gates & checkpoints" dropdown grouped by site (own agency + shared sites). Agency admins see their own agency; the Super Admin sees the selected agency.
- The API accepts `gateIds` on `POST /users`, `PATCH /users/:id` and `PATCH /platform/people/:id`; `GET /users` and `GET /platform/agencies` return `gateAssignments`. Ids are validated (same agency or shared site, gate officers only) before anything is saved. Changes are audited as `GATE_OFFICER_ASSIGNED` / `GATE_OFFICER_UNASSIGNED`, the same as the Locations page. Changing a gate officer to another role removes their assignments. Past checkpoint records are never touched.
- No migration.

### v28 updates

- **Gate 1 for agencies with several sites.** When an invite names no site, the gate-pass "Gate 1" now follows the guest's own route. It uses the site of their first checkpoint, then the site of a pass already issued, then the site the officer works at (the gate being operated, or the officer's only assigned site). If none of these is known, it falls back to the agency's oldest site (not the lowest sequence across all sites). This is used for printed-pass preview/print/issue, the per-guest `passGateId` on gate lookups, and therefore exit blocking on the gate page and the Visits page. Plain tags are still recorded at the gate where they are issued.
- **Shared sites on Locations.** On another agency's shared site, an agency admin can now assign their own gate officers and remove them with "−". The removal is audited as `GATE_OFFICER_UNASSIGNED` with `sharedSite: true`. Other agencies' officers stay locked. The owning agency still manages everyone on its gates.
- No migration.

### v29 updates

- **Custom fields on every user form.** Super Admin (agency workspace: add user, edit user, edit agency's first admin), agency admin (add and edit staff, admin and gate users) and My profile now all draw from the same agency field list. Open forms re-load the list when the window regains focus or when fields are changed on the same tab, so a newly added field appears without a code change or reload.
- **Required fields.** Creating a user still requires every required field (browser and API). Editing does not block on them: older accounts that lack a newly added required field can still be saved, and the form shows "Not filled yet: …" so the gap can be filled in.
- **My profile.** Custom fields are editable. Approvers' changes apply immediately; other users' changes go through profile-edit approval like other details.
- **Profile header builder.** Every active custom field across agencies appears as a placeholder chip, including newly added ones (the list re-loads on focus), and renders in the live preview from the sample user's value.
- **Portfolio is "Portfolio" everywhere.** The system field `portfolio` is now the `[portfolio]` placeholder (label "Portfolio"), and the attendance register filter, column and CSV/spreadsheet headers say "Portfolio". `[department]` is no longer a system placeholder, so a custom field named Department gets `[department]` and renders its dropdown value. Templates saved before v29 are converted on read: a system `[department]` becomes `[portfolio]`, and saving marks them `tokens: 2` so they are never converted again. Bulk CSV import reads portfolio from a `portfolio` (or `jobtitle`) column and no longer from `department`.
- Creating a new agency shows no custom fields because a brand-new agency has none yet. Add them in the agency workspace, then they appear everywhere. Agencies themselves have no custom fields.
- No migration.

### v31 updates

- **Group invites: every guest moves through the gates on their own.** Each guest card works out its own next gate from that guest's history only (`frontend/src/lib/guestRoute.ts`). The gate page no longer picks a shared gate from the union of companions' passes, so a late guest is processed at Gate 1 while the early ones are at Gate 2.
  - **Station:** a single-gate officer is fixed to their gate. Multi-gate officers and Super Gate pick "You are at …" once; it is remembered per user (`localStorage vicit_gate_station:<userId>`) and never snaps back. Super Gate only sees the guest's own agency gates; there is no fallback to another agency's gate.
  - **Per guest:** "Due here" / "Next: <gate>" on every card, a tracker with that guest's next gate highlighted, and "Next for this guest: <gate>" with a **Work at <gate>** button when the guest isn't due at your station. Pass is disabled for guests who aren't due.
  - **Group header:** mixed progress, e.g. "2 at Block B Desk · 1 not yet at Main Gate".
  - **Select all / Pass selected:** only guests due at your station, with one result line per guest. Processing from Visits uses the same page (`/gate?code=`).
  - **Safety net:** guests on the **same invite** are never linked or mirrored, even if they share an email or phone. Existing data is not changed.
- **Near-realtime host notifications.**
  - `GET /notifications/stream?token=<jwt>` (Server-Sent Events, same pattern as `/rings/stream`). Push stays as the backup.
  - New host alerts:
    - The guest is at a gate (personal QR scanned at the officer's station, once per gate).
    - The guest passed each intermediate gate, in and out, with the next gate named.
    - Arrived, with the final gate named.
    - Exited.
    - Denied or exit held, including linked visits from other invites, which were silent before.
    - Item withheld, returned, seized or resolved.
    - Tag or pass issued, returned or lost.
    - Overstay.
  - Existing alerts are unchanged: photo, retake, identity confirmation, waiting/availability, cancel/postpone/transfer, reminders and calls.
  - **Email:** gate progress is batched into one "Gate updates" email per invite every `HOST_DIGEST_SECONDS` (default 60). These are sent right away: denials, exits, overstay, identity confirmation, waiting requests, withheld items, seized/other item resolutions and lost tags/passes.
  - **Overstay:** one alert (in-app + email) per guest still ARRIVED `OVERSTAY_GRACE_MINUTES` (default 30) after the visit end time (`invite.expiresAt`). The check runs every `OVERSTAY_INTERVAL_SECONDS` (default 60); turn it off with `OVERSTAY_ALERTS=false`. Only visits that ended in the last 24 h are checked.
  - **Single API instance assumed:** the live stream and the 1-minute digest are in memory, the same as calls. A restart sends any pending digest on shutdown.
- **Double tune.** A two-note chime plays on each new in-app alert while the app is open; calls keep their ringtone. It uses the existing tap-to-unlock audio. Android push uses a double-buzz vibration (`[120, 80, 120]`). **My profile → Notification sound** switches it on or off per user (server-side, on by default). `PATCH /users/me/preferences { notificationSound }`.
- **Migration `20261118120000_v31_host_notifications`:** adds `User.notificationSound` (default true) and `Visitor.overstayNotifiedAt`. Guests who were already past their visit end at upgrade time are marked as notified, so the upgrade sends no burst of old overstay alerts.
- `GET /gate/lookup` accepts optional `atGateId` (the officer's station) for the "is at <gate>" alert.

### v32 updates

- **Gate entry points.** A gate can have several entry points at the same checkpoint (e.g. Main Gate → North Gate + South Gate).
  - Locations → **+** on a gate adds an entry point; **−** removes one (archived if it has history, blocked while tags/cards are out there). Editing a point renames it or the whole gate.
  - Each point keeps its own officers and logs. Clearing at any point counts for the gate; the other points can't clear the guest again ("Already cleared at North Gate"). A DB lock stops two officers clearing at the same moment.
  - Other points' screens refresh live (`gate-sync` on `/notifications/stream`). The gate header shows the point name with "Checkpoint N".
  - Exit works at any entry point.
- **Mark exited.** Officers/admins can mark a guest who left without scanning out (`POST /gate/visitors/:id/mark-exited { note }`). No auto-close. Tags, passes or RFID cards still out stay open and are flagged; host and admin are notified.
- **Paper requests.** Admin / Super Admin can create an invite for a host with no account: name + phone (+ office). Alerts go to the creating admin, who gives the host the passphrase. The phone is stored for a later SMS (`EXTERNAL_HOST_SMS=true` only logs the hook; nothing is sent).
- **Live photo at the gate.** A guest with no photo must be photographed with the gate camera before entry. For paper requests the gate photo is accepted directly.
- **Photo ID badge.** The printed CR80 pass shows logo, colours, photo, name, host, date, badge no. and QR. It is collected at exit.
- **RFID badges (option 4).** 13.56 MHz MIFARE cards with USB keyboard-wedge readers. Link the card at issue; a tap at any checkpoint opens the guest; returning frees the card. A card can't be out with two guests.
- **Single-agency mode.** `SINGLE_AGENCY_CODE=<code>` hides Super Admin II, agency creation, shared sites and other agencies. Branding comes from that agency.
- **Intranet.** See `INTRANET_DEPLOY.md`.
- **Migration `20261120090000_v32_entry_points_rfid_paper_hosts`** (additive): `Gate.groupName`; `Invite.hostName/hostPhone/hostOffice`; `Visitor.exitManual/exitNote`; `GatePassItem.rfidUid` with a unique index on issued cards; enum value `RFID_TAGS`.
- **New env:** `SINGLE_AGENCY_CODE`, `EXTERNAL_HOST_SMS` (`STUN_URL` removed again in v33).
- **API:** `DELETE /locations/gates/:gateId` (remove entry point), `POST /locations/:id/gates { pointOf }`, `PATCH /locations/gates/:id { groupName }`, `POST /gate/pass-items { rfidUid }`, `POST /gate/visitors/:id/mark-exited`, invite `hostName/hostPhone/hostOffice`.

### v33 updates (single agency, intranet)

- **Roles:** Super Admin, Agency Admin, Staff, Gate Officer. `GLOBAL_ADMIN` (Super Admin II) and `GLOBAL_GATE` (Super Gate Officer) are removed; existing users are converted to `ADMIN` / `GATE`.
- **Seed:** env Super Admin + one agency + default gates (Main Gate checkpoint 1 → North Main Gate, South Main Gate; Agency Gate checkpoint 2). The multi-agency demo seed (`seed:demo`) is gone. Single agency is the default (`SINGLE_AGENCY_CODE` falls back to `ORGANIZATION_CODE`).
- **Invite form:** Visit → Host → Guests. Host (admins only): rank and name, phone, office. Empty = you are the host; filled = paper request (v32 logic). No checkbox.
- **Photos:** no pre-visit/self-upload photos and no host confirmation. The gate officer photographs each guest before entry.
- **Mail:** off unless `MAIL_ENABLED=true`. Guest invite/QR emails removed.
- **Push:** off unless `ENABLE_PUSH=true`.
- **Calls:** in-app WebRTC calls removed; phone call (`tel:`) only.
- **Gate page:** "Visiting" card (rank + name, portfolio · phone · via creator, purpose) beside a visit comment box with the Phone call button. "You are currently at" is selectable only for officers on all gates; otherwise locked to their gate.
- **Fully local:** bundled Inter font, offline app shell in the service worker, offline banner.
- **Migration `20261122090000_v33_single_agency_intranet`:** drops `RingCall` and `DemoSeedRecord`; rebuilds the `Role` enum without `GLOBAL_*`; adds `Invite.gateComment`, `gateCommentAt`, `gateCommentById`.
- **Env added:** `MAIL_ENABLED` (default false). **Removed:** `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL`, `STUN_URL`. **Changed:** `ENABLE_PUSH` default false.
- **API added:** `PATCH /gate/invites/:inviteId/comment { comment }`. **Removed:** `/rings/*`, `GET /invites/public/:token`, `/invites/identity/pending`, `PATCH /invites/:id/visitors/:visitorId/identity`, `POST /invites/:id/resend-emails`, `POST /visitors/:id/photo`, `/photo/preview`, `/photo/confirm`, `POST /gate/identity-request`, `/platform/administrators`, `/platform/global-gate-officers`, `/platform/gates/:gateId/global-officers/:userId`.

### v34 updates (intranet HTTPS + DNS)

- **`docker-compose.intranet.yml`** (add-on; Coolify still uses `docker-compose.yml` alone):
  - **Caddy** on ports 80/443 with its own local CA. It serves `https://$INTRANET_HOST` (frontend) and `https://$INTRANET_API_HOST` (API, with live updates), redirects HTTP to HTTPS, and serves the root CA at `http://<host>/ca.crt`.
  - **Technitium DNS** (optional, `--profile dns`) on 53/udp+tcp and 5380.
- Files: `deploy/caddy/Caddyfile`, `scripts/export-ca.ps1` / `.sh`, guide `INTRANET_HTTPS_DNS.md`.
- **New env (intranet only):** `INTRANET_HOST`, `INTRANET_API_HOST`, `TECHNITIUM_ADMIN_PASSWORD`, `TECHNITIUM_SERVER_NAME`, `TECHNITIUM_FORWARDERS`, `TECHNITIUM_RECURSION`.
- `CORS_ORIGIN` entries are now trimmed (spaces and trailing slashes ignored).
- No migration.

### v35 updates (DHQ edition)

- **Branding:** DHQ colours by default (navy `#1f3a8a`, sky-blue `#2b9fe0`, cream page, a red/navy/sky band along the top). The DHQ crest is the sign-in mark, header logo, favicon and PWA icon. Everything stays editable in Branding.
- **Single agency:** agency pickers, the login agency grid, visit transfers, "all agencies" filters and Army/Navy/Air Force wording are removed or hidden. CSV import puts everyone in the one agency.
- **Gate pairs:** North + South Gate (drive-in, checkpoint 1) and Main + General Entrance (walk-in, checkpoint 2). Exit at either gate of the pair. Belongings withheld at a gate can only be released there, and exit at the other gate is blocked with "Belongings held at <gate>".
- **Feature switches** (Super Admin → Branding & settings → Features): Dispatch, Attendance, Contractors, all on by default. Off hides the menu and pages, and the API returns 403.
- **Seed** (`prisma/seed-dhq.js`, runs on every start):
  - Gates, plus accounts `admin@ met@ get@ sgate@ ngate@ staff1@ staff2@` at `dhq.vicit`. Passwords come from `SEED_USER_PASSWORD`; accounts are skipped when it is empty.
  - Demo activity (`SEED_DEMO_DATA=true`, seeded once): 26 visits with AI-generated guest photos (not real people), tagged `isDemo`.
  - Super Admin → Platform → **Clear demo data** deletes the demo visits, logs and photos and keeps users and gates.
- **Migration `20261127090000_v35_dhq_features_demo`** (additive):
  - `PlatformSettings.featureDispatch/featureAttendance/featureContractors`
  - `Invite.isDemo`, `AuditLog.isDemo`
  - DHQ default colours.
- **Env:** `SEED_USER_PASSWORD`, `SEED_DEMO_DATA`.
- **API:** `GET /platform/demo-data`, `POST /platform/demo-data/clear`, `PATCH /branding/platform { features }`.

## API additions

- `GET/POST /platform/agencies`
- `POST /platform/agencies/:agencyId/logo`
- `POST /platform/agencies/:agencyId/users`
- `GET /platform/people`, `GET /platform/audit`
- `GET /platform/gates`
- `PATCH /platform/administrators/:id/status`
- `GET /gate/checkpoints`, `POST /gate/checkpoint`, `GET /gate/history/:visitorId`
- `POST /gate/particular-image`
- `POST /locations/gates/:gateId/officers/:userId`, `PATCH /locations/gates/:gateId/order`
- `PATCH /locations/:id`, `PATCH /locations/gates/:gateId`, `GET /locations/officers` (Super Admin adds `?orgId=`)
- `GET /branding/platform/profile-builder`, `GET /branding/platform/profile-builder/sample/:userId`

## Deployment

1. Back up PostgreSQL and the existing `PHOTO_STORAGE_PATH` volume.
2. Deploy the updated backend and frontend. The backend entrypoint runs `prisma migrate deploy` and the environment seed.
3. Keep the existing `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ORGANIZATION` and `ORGANIZATION_CODE` values. The environment admin is now seeded as `SUPER_ADMIN`.
4. Confirm `PHOTO_STORAGE_PATH` is a persistent volume. Agency logos are stored in `PHOTO_STORAGE_PATH/logos`; particulars images are stored in `PHOTO_STORAGE_PATH/particulars`.
5. Sign out and sign back in with the environment admin. Open **Platform** from the bottom navigation.
6. Create agencies and their first Agency Admins. Configure each agency's locations and ordered gates. Assign local Gate Officers in **Locations & gates**. Super Gate Officers need no assignment — they are on every checkpoint automatically.

The new migration backfills existing gate order using gate creation time. Existing organisations remain intact; the environment organisation is retained as the original workspace/agency so existing records are not discarded.

## v30
- Gate scan page header shows the assigned gate name (bold) and "Checkpoint N" instead of "Gate control".
