# Staff QR attendance

> v33: the `GLOBAL_*` roles and in-app calls (TURN) described below were removed.

## Who gets a staff QR
Every signed-in person (Super Admin, Super Admin II / `GLOBAL_ADMIN`, Super Gate Officer / `GLOBAL_GATE`, Agency Admin, Gate Officer, Staff) can open **My Staff QR** on `/profile`.

## PIN
- First open: sleek overlay to choose + confirm a **4-digit PIN** (bcrypt-hashed server-side).
- Every later view/download: PIN required again (no persistent unlock beyond the open overlay session).
- 5 wrong attempts → 15-minute lockout.
- Reset: `/profile` → “Reset PIN with password”, or an Agency Admin / Super Admin can clear a user’s PIN via `POST /users/:id/clear-staff-pin`.

## Badge download
Landscape **1600×800** PNG: left half QR, right half live camera photo + name + agency only.
Photo must be captured with the device camera (no file upload). Stored under `/data/photos/staff-badges`.

## Gate scanning
Staff QR payload is `{"s":"<opaqueToken>"}` (also accepts `/staff/<token>`).
Day boundary: `APP_TIMEZONE` or `Africa/Lagos`.
- **First scan that day** → arrival
- **Later scans that day** → set / refresh exit time

## Roles terminology
DB enums unchanged (`GLOBAL_ADMIN`, `GLOBAL_GATE`). UI labels:
- Global Admin → **Super Admin II**
- Global Gate Officer → **Super Gate Officer**

## Migration
`backend/prisma/migrations/20261110013000_staff_qr_and_attendance` — applied automatically by `docker-entrypoint.sh` via `npx prisma migrate deploy`.

## Voice calls: TURN server

Ring voice (gate and dispatch) uses WebRTC. STUN is always on; for calls that fail on strict networks, configure a TURN relay on the backend:

- `TURN_URL` — one URI, or several comma-separated (for example `turn:turn.example.com:3478?transport=udp,turn:turn.example.com:3478?transport=tcp,turns:turn.example.com:5349?transport=tcp`)
- `TURN_USERNAME`
- `TURN_CREDENTIAL`

See the main README section **Voice calls: TURN server** for the full setup, including a standalone coturn project and how to test relay candidates.
