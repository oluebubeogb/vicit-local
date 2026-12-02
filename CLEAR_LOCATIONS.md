# One-time: clear all locations and gates

Deletes **every** location, its gates, gate–officer assignments, and checkpoint visit history that references those gates. Also nulls soft references (`Invite.locationId`, `Visitor.gateId`, `RingCall.gateId`). **Does not** delete officers or other users.

## Run (from `backend/`)

Requires `DATABASE_URL` (same as the API) and an explicit safety flag:

```bash
cd backend
CLEAR_LOCATIONS=YES npx ts-node --transpile-only scripts/clear-locations-and-gates.ts
```

Or:

```bash
cd backend
CLEAR_LOCATIONS=YES npm run clear:locations
```

Without `CLEAR_LOCATIONS=YES` the script exits immediately and changes nothing.

**Warning:** irreversible. Do not run against production unless you intend to wipe the locations tree.
