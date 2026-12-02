/* eslint-disable */
/**
 * v35 DHQ seed (idempotent; runs after prisma/seed.ts on every start, or `node prisma/seed-dhq.js`).
 *
 *  1. Gates — two synced pairs at "Defence Headquarters":
 *       checkpoint 1  North Gate + South Gate         (drive-in, external)
 *       checkpoint 2  Main Entrance + General Entrance (walk-in, building)
 *     Created once (when the agency has no gates, or only the untouched v33 defaults). Editable afterwards.
 *  2. Accounts — admin, 4 gate officers (locked to their gate), 2 staff. Passwords from SEED_USER_PASSWORD
 *     only (never hardcoded); skipped when it is empty. Existing accounts are never overwritten.
 *  3. Demo activity (SEED_DEMO_DATA=true) — about 26 handwritten staff requests typed in by the admin over
 *     the past 2 weeks + today, with AI-generated guest photos (not real people). Tagged isDemo; seeded
 *     once (Super Admin → Clear demo data removes it and it is not re-created).
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const p = new PrismaClient();
const NEVER_DOMAIN = 'beuden.com.ng';
const DOMAIN = (process.env.SEED_USER_DOMAIN || 'dhq.vicit').toLowerCase().trim();
const PHOTO_DIR = process.env.PHOTO_STORAGE_PATH || '/data/photos';
const ASSETS = path.join(__dirname, 'seed-assets');

const GATES = [
  { key: 'north', name: 'North Gate', code: 'NORTH', groupName: 'Drive-in gates', sequence: 0 },
  { key: 'south', name: 'South Gate', code: 'SOUTH', groupName: 'Drive-in gates', sequence: 0 },
  { key: 'main', name: 'Main Entrance', code: 'MAIN', groupName: 'Building entrances', sequence: 1 },
  { key: 'general', name: 'General Entrance', code: 'GENERAL', groupName: 'Building entrances', sequence: 1 },
];

const USERS = [
  { local: 'admin', role: 'ADMIN', fullName: 'Ibrahim Musa', rank: 'Lt Col', portfolio: 'Visitor Control Office', phone: '08031234501' },
  { local: 'met', role: 'GATE', fullName: 'Aliyu Danjuma', rank: 'Sgt', portfolio: 'Main Entrance', phone: '08031234502', gate: 'main' },
  { local: 'get', role: 'GATE', fullName: 'Grace Okon', rank: 'Cpl', portfolio: 'General Entrance', phone: '08031234503', gate: 'general' },
  { local: 'sgate', role: 'GATE', fullName: 'Emeka Nwosu', rank: 'Sgt', portfolio: 'South Gate', phone: '08031234504', gate: 'south' },
  { local: 'ngate', role: 'GATE', fullName: 'Bala Yusuf', rank: 'LCpl', portfolio: 'North Gate', phone: '08031234505', gate: 'north' },
  { local: 'staff1', role: 'STAFF', fullName: 'Chinedu Okafor', rank: 'Maj', portfolio: 'Defence Information', phone: '08109941752' },
  { local: 'staff2', role: 'STAFF', fullName: 'Funmilayo Adeyemi', rank: 'Mrs', portfolio: 'Defence Policy & Plans', phone: '08051234507' },
];

async function main() {
  const orgCode = (process.env.ORGANIZATION_CODE || '').toUpperCase().trim().slice(0, 16);
  const org = orgCode ? await p.organisation.findUnique({ where: { code: orgCode } }) : null;
  if (!org) { console.log('[seed-dhq] skipped: organisation not found (ORGANIZATION_CODE)'); return; }
  await brand(org);
  const gates = await seedGates(org.id);
  const users = await seedUsers(org.id, gates);
  if (String(process.env.SEED_DEMO_DATA || 'false').toLowerCase() === 'true' && users) await seedDemo(org, gates, users);
}

/** DHQ crest + colours as default branding (only fills empty / factory values). */
async function brand(org) {
  const data = {};
  if (!org.logoUrl) {
    const dir = path.join(PHOTO_DIR, 'logos');
    fs.mkdirSync(dir, { recursive: true });
    const src = path.join(ASSETS, 'dhq-crest.png');
    if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, 'dhq-crest.png')); data.logoUrl = '/branding/logo/dhq-crest.png'; }
  }
  if (!org.primaryColor || ['#2563eb', '#1f3a8a'].includes(String(org.primaryColor).toLowerCase())) data.primaryColor = '#1f3a8a';
  if (!org.secondaryColor || ['#1e40af', '#2b9fe0'].includes(String(org.secondaryColor).toLowerCase())) data.secondaryColor = '#2b9fe0';
  if (Object.keys(data).length) await p.organisation.update({ where: { id: org.id }, data });
  await p.platformSettings.upsert({ where: { id: 'platform' }, create: { id: 'platform', loginTitle: org.name }, update: {} });
  const rank = await p.agencyCustomField.findFirst({ where: { organisationId: org.id, key: 'rank' } });
  if (!rank) await p.agencyCustomField.create({ data: { organisationId: org.id, key: 'rank', label: 'Rank / title', type: 'text', sortOrder: 0 } }).catch(() => null);
}

async function seedGates(orgId) {
  let loc = await p.location.findFirst({ where: { organisationId: orgId }, orderBy: { createdAt: 'asc' }, include: { gates: { include: { _count: { select: { visits: true } } } } } });
  const v33 = loc && loc.gates.length && loc.gates.every((g) => ['MAIN-N', 'MAIN-S', 'AGENCY'].includes(g.code) && g._count.visits === 0);
  if (v33) {
    // Replace the untouched v33 defaults (North/South Main Gate + Agency Gate) with the DHQ layout.
    const ids = loc.gates.map((g) => g.id);
    await p.gatePassItem.deleteMany({ where: { gateId: { in: ids } } });
    await p.gate.deleteMany({ where: { id: { in: ids } } });
    await p.location.update({ where: { id: loc.id }, data: { name: 'Defence Headquarters' } });
    loc.gates = [];
  }
  if (!loc) loc = { ...(await p.location.create({ data: { name: 'Defence Headquarters', code: 'HQ', organisationId: orgId } })), gates: [] };
  if (!loc.gates.length) {
    for (const g of GATES) await p.gate.create({ data: { name: g.name, code: g.code, groupName: g.groupName, sequence: g.sequence, locationId: loc.id, particularsCheckEnabled: true } });
    console.log('[seed-dhq] gates: North + South Gate (drive-in), Main + General Entrance (walk-in)');
  }
  const all = await p.gate.findMany({ where: { locationId: loc.id } });
  const out = { locationId: loc.id };
  for (const g of GATES) out[g.key] = all.find((x) => x.code === g.code) || null;
  return out;
}

async function seedUsers(orgId, gates) {
  const pw = String(process.env.SEED_USER_PASSWORD || '').trim();
  if (!pw) { console.log('[seed-dhq] accounts skipped: SEED_USER_PASSWORD is empty'); return null; }
  if (pw.length < 6) { console.log('[seed-dhq] accounts skipped: SEED_USER_PASSWORD must be at least 6 characters'); return null; }
  const hash = await bcrypt.hash(pw, 12);
  const out = {};
  let created = 0;
  for (const u of USERS) {
    const email = `${u.local}@${DOMAIN}`;
    if (email.endsWith(NEVER_DOMAIN)) continue;
    let user = await p.user.findUnique({ where: { email } });
    if (!user) {
      user = await p.user.create({ data: { email, passwordHash: hash, fullName: u.fullName, role: u.role, portfolio: u.portfolio, phone: u.phone, organisationId: orgId, mustChangePassword: false, isActive: true, customFields: { rank: u.rank } } });
      created++;
    }
    if (u.gate && gates[u.gate] && user.role === 'GATE') {
      const has = await p.gateOfficerAssignment.count({ where: { userId: user.id } });
      if (!has) await p.gateOfficerAssignment.create({ data: { userId: user.id, gateId: gates[u.gate].id } });
    }
    out[u.local] = user;
  }
  console.log(`[seed-dhq] accounts ready (${created} new) @${DOMAIN}`);
  return out;
}

// ---------------------------------------------------------------- demo activity
const FACES = ['guest-01.jpg', 'guest-02.jpg', 'guest-03.jpg', 'guest-04.jpg', 'guest-05.jpg', 'guest-06.jpg', 'guest-07.jpg', 'guest-08.jpg', 'guest-09.jpg'];
const MEN = [0, 1, 2, 4, 6, 8];
const WOMEN = [3, 5, 7];
const GUESTS_M = ['Olumide Bakare', 'Sani Abdullahi', 'Chukwuma Eze', 'Tunde Ogunleye', 'Garba Lawal', 'Ikechukwu Obi', 'Yakubu Haruna', 'Segun Afolabi', 'Nnamdi Okeke', 'Musa Idris', 'Kunle Adebayo', 'Ahmed Bello'];
const GUESTS_F = ['Ngozi Umeh', 'Aisha Mohammed', 'Folake Ojo', 'Hauwa Sule', 'Chioma Nwankwo', 'Bisi Alade', 'Zainab Usman', 'Ifeoma Chukwu'];
const PURPOSES = ['Contract briefing — ICT upgrade', 'Courtesy call', 'Joint exercise planning meeting', 'Procurement document submission', 'Media interview', 'Security clearance interview', 'Medical outreach planning', 'Cyber security workshop', 'Logistics coordination', 'Retirement benefits enquiry', 'Defence attaché liaison', 'Audit verification visit'];
const PLATES = ['ABJ-482-KT', 'KUJ-119-AA', 'LND-730-XY', 'BWR-215-GH', 'GWA-904-JK', 'ABC-321-FC', 'KWL-660-TR'];
const COMMENTS = ['Escorted to Block C by duty NCO.', 'Vehicle searched, clear.', 'Guest waited 10 min for host.', 'ID card sighted (NIN).', 'Laptop logged at gate.', 'Host confirmed by phone.'];

async function seedDemo(org, gates, users) {
  if (await p.auditLog.findFirst({ where: { action: 'DEMO_DATA_SEEDED' } })) { console.log('[seed-dhq] demo data already seeded once (cleared data is not re-created)'); return; }
  if (!gates.north || !gates.south || !gates.main || !gates.general) { console.log('[seed-dhq] demo skipped: default gates were changed'); return; }
  const admin = users.admin, hosts = [users.staff1, users.staff2].filter(Boolean);
  const off = { north: users.ngate, south: users.sgate, main: users.met, general: users.get };
  if (!admin || !hosts.length || Object.values(off).some((u) => !u)) { console.log('[seed-dhq] demo skipped: accounts missing'); return; }
  fs.mkdirSync(PHOTO_DIR, { recursive: true });

  let seq = 0, mi = 0, fi = 0;
  const rnd = (n) => (seq * 7919 + n * 104729) % 9973; // deterministic variety
  const minutes = (d, m) => new Date(d.getTime() + m * 60000);
  const at = (daysAgo, h, m) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d; };
  const passphrase = () => { const w = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO', 'FOXTROT', 'GOLF', 'HOTEL']; return `${w[rnd(1) % 8]}-${w[rnd(2) % 8]}-${1000 + (rnd(3) % 9000)}`; };
  const photo = (vid, female) => {
    const idx = female ? WOMEN[fi++ % WOMEN.length] : MEN[mi++ % MEN.length];
    const name = `demo-${vid}.jpg`;
    const src = path.join(ASSETS, 'faces', FACES[idx]);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(PHOTO_DIR, name));
    return name;
  };
  const guestName = (female) => (female ? GUESTS_F[fi % GUESTS_F.length] : GUESTS_M[mi % GUESTS_M.length]);
  const log = (action, entity, entityId, userId, details, createdAt) => p.auditLog.create({ data: { action, entity, entityId, userId, details, createdAt, isDemo: true } });
  const pass = (visitorId, gateKey, direction, occurredAt, extra = {}) => p.gateVisit.create({ data: { visitorId, gateId: gates[gateKey].id, officerId: off[gateKey].id, decision: 'PASSED', direction, occurredAt, particularsChecked: true, ...extra } });

  /**
   * kind: 'done' (in + out), 'held' (item withheld at drive-in gate, returned at exit), 'onsite', 'onsite-held',
   *       'denied', 'expected', 'noshow'.
   */
  async function visit({ daysAgo, h, m, ago, kind, guests = 1, vehicle = false, inGate = 'north', walk = 'main', outWalk, outGate, comment }) {
    seq++;
    const host = hosts[seq % hosts.length];
    // Today's visits are placed relative to now (ago = hours before now; negative = later today).
    const start = ago !== undefined ? new Date(Date.now() - ago * 3600000) : at(daysAgo, h, m);
    const createdAt = minutes(start, -60 * 24 - (rnd(4) % 600));
    const status = kind === 'expected' ? 'ACTIVE' : kind === 'noshow' ? 'EXPIRED' : kind === 'denied' ? 'ACTIVE' : 'USED';
    const names = [];
    const females = [];
    for (let i = 0; i < guests; i++) { const f = (seq + i) % 3 === 0; females.push(f); names.push(guestName(f)); f ? fi++ : mi++; }
    const invite = await p.invite.create({ data: {
      token: crypto.randomBytes(24).toString('hex'), passphrase: passphrase(), status, purpose: PURPOSES[seq % PURPOSES.length], category: seq % 5 === 0 ? 'PERSONAL' : 'OFFICIAL',
      guestCount: guests, guestNames: names, expectedMode: vehicle ? 'VEHICLE' : 'PEDESTRIAN', expectedAt: start, expiresAt: minutes(start, 60 * 10),
      hostId: host.id, organisationId: org.id, locationId: gates.locationId, isOffline: true, approvedById: admin.id,
      vehiclePlate: vehicle ? PLATES[seq % PLATES.length] : null, isDemo: true, createdAt,
      ...(comment ? { gateComment: comment, gateCommentAt: minutes(start, 5), gateCommentById: off[inGate].id } : {}),
    } });
    await log('INVITE_CREATED', 'Invite', invite.id, admin.id, { handwrittenRequest: true, host: host.fullName, purpose: invite.purpose, demo: true }, createdAt);
    for (let i = 0; i < guests; i++) {
      // fi/mi were advanced while naming; rewind one step for the face so name and photo stay matched.
      females[i] ? fi-- : mi--;
      const v = await p.visitor.create({ data: { inviteId: invite.id, fullName: names[i], phone: `080${(10000000 + rnd(10 + i) * 997) % 100000000}`.slice(0, 11), status: 'INVITED' } });
      const ph = kind === 'expected' || kind === 'noshow' ? null : photo(v.id, females[i]);
      const tIn = minutes(start, i * 2);
      const data = ph ? { photoPath: ph, gatePhotoPath: ph, photoTakenAt: tIn, identityStatus: 'CONFIRMED', identityReviewedAt: tIn, identityReviewedById: off[inGate].id } : {};
      if (kind === 'expected' || kind === 'noshow') { await p.visitor.update({ where: { id: v.id }, data }); continue; }
      if (kind === 'denied') {
        await pass(v.id, inGate, 'ENTRY', tIn, { decision: 'DENIED', notes: 'Name not on the host\'s request; host unreachable.' });
        await p.visitor.update({ where: { id: v.id }, data: { ...data, status: 'DENIED', deniedAt: tIn, deniedReason: 'Name not on the host\'s request; host unreachable.', entryById: off[inGate].id } });
        await log('CHECKPOINT_DENIED', 'Visitor', v.id, off[inGate].id, { gate: gates[inGate].name, demo: true }, tIn);
        continue;
      }
      const g1 = await pass(v.id, inGate, 'ENTRY', tIn, { notes: vehicle ? `Vehicle ${invite.vehiclePlate} searched` : null });
      const held = (kind === 'held' || kind === 'onsite-held') && i === 0;
      if (held) await p.gateParticular.create({ data: { gateVisitId: g1.id, kind: 'WITHHELD', description: seq % 2 ? 'Laptop bag' : 'Camera (DSLR)', quantity: 1, createdById: off[inGate].id, createdAt: tIn } });
      const tWalk = minutes(tIn, 6 + (rnd(5) % 8));
      await pass(v.id, walk, 'ENTRY', tWalk);
      await log('CHECKPOINT_PASSED', 'Visitor', v.id, off[walk].id, { gate: gates[walk].name, demo: true }, tWalk);
      const inside = { ...data, status: 'ARRIVED', enteredAt: tWalk, entryById: off[walk].id, gateId: gates[walk].id, entryMode: vehicle ? 'VEHICLE' : 'PEDESTRIAN', vehiclePlate: vehicle ? invite.vehiclePlate : null, hostAvailabilityStatus: 'AVAILABLE' };
      if (kind === 'onsite' || kind === 'onsite-held') { await p.visitor.update({ where: { id: v.id }, data: inside }); continue; }
      // Exit: the walk-in pair first, then the drive-in pair (either gate of each pair).
      const tOut1 = minutes(tWalk, 60 + (rnd(6) % 150));
      const ow = outWalk || walk, og = held ? inGate : outGate || inGate;
      await pass(v.id, ow, 'EXIT', tOut1);
      const tOut2 = minutes(tOut1, 5 + (rnd(7) % 6));
      if (held) await p.gateParticular.updateMany({ where: { gateVisitId: g1.id }, data: { returnedAt: tOut2, returnedById: off[inGate].id, resolution: 'RETURNED', resolvedAt: tOut2, resolvedById: off[inGate].id } });
      await pass(v.id, og, 'EXIT', tOut2);
      await log('CHECKPOINT_PASSED', 'Visitor', v.id, off[og].id, { gate: gates[og].name, direction: 'EXIT', demo: true }, tOut2);
      await p.visitor.update({ where: { id: v.id }, data: { ...inside, status: 'EXITED', exitedAt: tOut2, exitById: off[og].id } });
    }
  }

  const plan = [
    { daysAgo: 14, h: 9, m: 10, kind: 'done', vehicle: true, inGate: 'north', walk: 'main', outGate: 'south', comment: COMMENTS[1] },
    { daysAgo: 13, h: 10, m: 25, kind: 'done', inGate: 'south', walk: 'general' },
    { daysAgo: 13, h: 14, m: 5, kind: 'held', vehicle: true, inGate: 'north', walk: 'main', comment: COMMENTS[4] },
    { daysAgo: 12, h: 8, m: 40, kind: 'done', guests: 2, vehicle: true, inGate: 'south', walk: 'main', outWalk: 'general', outGate: 'north' },
    { daysAgo: 11, h: 11, m: 0, kind: 'denied', inGate: 'south' },
    { daysAgo: 11, h: 12, m: 30, kind: 'done', inGate: 'north', walk: 'general', outGate: 'south', comment: COMMENTS[3] },
    { daysAgo: 10, h: 9, m: 55, kind: 'noshow' },
    { daysAgo: 10, h: 13, m: 15, kind: 'done', vehicle: true, inGate: 'north', walk: 'main', outWalk: 'general' },
    { daysAgo: 9, h: 10, m: 5, kind: 'done', guests: 2, inGate: 'south', walk: 'general', outGate: 'north', comment: COMMENTS[2] },
    { daysAgo: 8, h: 15, m: 20, kind: 'held', inGate: 'south', walk: 'general' },
    { daysAgo: 7, h: 9, m: 0, kind: 'done', vehicle: true, inGate: 'north', walk: 'main', outGate: 'south' },
    { daysAgo: 6, h: 11, m: 45, kind: 'done', inGate: 'north', walk: 'main', comment: COMMENTS[5] },
    { daysAgo: 6, h: 14, m: 30, kind: 'done', vehicle: true, inGate: 'south', walk: 'general', outWalk: 'main', outGate: 'north' },
    { daysAgo: 5, h: 10, m: 10, kind: 'done', guests: 3, vehicle: true, inGate: 'north', walk: 'main', outGate: 'south', comment: COMMENTS[0] },
    { daysAgo: 4, h: 9, m: 35, kind: 'done', inGate: 'south', walk: 'main' },
    { daysAgo: 4, h: 12, m: 50, kind: 'denied', inGate: 'north' },
    { daysAgo: 3, h: 13, m: 5, kind: 'done', vehicle: true, inGate: 'north', walk: 'general', outGate: 'south' },
    { daysAgo: 2, h: 10, m: 40, kind: 'done', guests: 2, inGate: 'south', walk: 'main', outWalk: 'general', outGate: 'north' },
    { daysAgo: 1, h: 9, m: 15, kind: 'held', vehicle: true, inGate: 'south', walk: 'main', comment: COMMENTS[4] },
    { daysAgo: 1, h: 14, m: 0, kind: 'done', inGate: 'north', walk: 'general', outGate: 'south' },
    { daysAgo: 0, ago: 6, kind: 'done', vehicle: true, inGate: 'north', walk: 'main', outGate: 'south', comment: COMMENTS[1] },
    { daysAgo: 0, ago: 3.5, kind: 'onsite', vehicle: true, inGate: 'south', walk: 'main', comment: COMMENTS[0] },
    { daysAgo: 0, ago: 2.5, kind: 'onsite-held', inGate: 'north', walk: 'general', comment: COMMENTS[4] },
    { daysAgo: 0, ago: 1.5, kind: 'onsite', guests: 2, inGate: 'north', walk: 'main' },
    { daysAgo: 0, ago: -2, kind: 'expected', vehicle: true },
    { daysAgo: 0, ago: -4, kind: 'expected' },
  ];
  for (const v of plan) await visit(v);
  await p.auditLog.create({ data: { action: 'DEMO_DATA_SEEDED', entity: 'Platform', details: { visits: plan.length } } });
  console.log(`[seed-dhq] demo activity: ${plan.length} visits (AI-generated guest photos, tagged isDemo)`);
}

main()
  .catch((e) => { console.error('[seed-dhq] failed:', e.message || e); process.exitCode = 0; })
  .finally(() => p.$disconnect());
