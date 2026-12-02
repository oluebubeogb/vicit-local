# Intranet HTTPS + local DNS on a Windows PC (v34)

Run Vicit fully offline on one Windows PC with Docker Desktop, using friendly names and HTTPS (phones only open the camera on HTTPS):

- App: `https://dhq.vicit`
- API: `https://api.dhq.vicit`
- Root certificate download: `http://dhq.vicit/ca.crt` (or `http://<PC-IP>/ca.crt`)

Caddy (reverse proxy and local certificate authority) and an optional Technitium DNS server run in Docker next to the app. Coolify is unaffected: it keeps using `docker-compose.yml` alone.

## 1. Fixed IP for the PC

Give the PC a fixed LAN IP, e.g. `192.168.0.193`:
- **Best:** a DHCP reservation in the router for the PC's MAC address.
- **Or:** Windows Settings → Network → your adapter → IP assignment → Manual.

The examples below use `192.168.0.193`. Use your own IP.

## 2. Set `.env`

In the project folder (e.g. `C:\Users\USER\Desktop\migrate\vici`), set or change these in `.env`:

```
FRONTEND_URL=https://dhq.vicit
CORS_ORIGIN=https://dhq.vicit
NEXT_PUBLIC_API_URL=https://api.dhq.vicit
API_PUBLIC_URL=https://api.dhq.vicit
INTRANET_HOST=dhq.vicit
INTRANET_API_HOST=api.dhq.vicit
TECHNITIUM_ADMIN_PASSWORD=<a long password, only in .env>
MAIL_ENABLED=false
```

`NEXT_PUBLIC_API_URL` is built into the frontend, so **rebuild once** after changing it (the `--build` below).

**Remove `docker-compose.override.yml`** (the 3000/4000 ports). Caddy replaces it. When you pass `-f` files, Docker doesn't read the override file anyway.

## 3. Start

Open PowerShell in the project folder:

```
docker compose -f docker-compose.yml -f docker-compose.intranet.yml --profile dns up -d --build
```

- Without the Technitium DNS server (you use router DNS or hosts files instead), leave out `--profile dns`.
- Later restarts don't need `--build` unless the code or `NEXT_PUBLIC_API_URL` changes.
- Shortcut: add `COMPOSE_FILE=docker-compose.yml;docker-compose.intranet.yml` and `COMPOSE_PROFILES=dns` to `.env`. Then plain `docker compose up -d` works.

### Port 53 already in use (Windows)

If the `dns` container fails with "port 53 … already in use", Windows **Internet Connection Sharing** (service `SharedAccess`, which also powers Mobile hotspot) is usually holding it. In an **admin** PowerShell:

```
netstat -ano | findstr ":53 "
Stop-Service SharedAccess
Set-Service SharedAccess -StartupType Disabled
```

Then run the start command again. If another program shows in `netstat` (check the PID in Task Manager), stop it. Turning off Mobile hotspot on this PC has the same effect.

## 4. Windows Firewall

Admin PowerShell, once:

```
New-NetFirewallRule -DisplayName "Vicit HTTP"  -Direction Inbound -Protocol TCP -LocalPort 80  -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "Vicit HTTPS" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "Vicit DNS UDP" -Direction Inbound -Protocol UDP -LocalPort 53 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "Vicit DNS TCP" -Direction Inbound -Protocol TCP -LocalPort 53 -Action Allow -Profile Private
```

Set the network to **Private** (Settings → Network → your network → Private). Open port 5380 (Technitium admin) only if you will manage DNS from another PC.

## 5. Technitium DNS

1. On the PC open `http://localhost:5380`. Log in as `admin` with `TECHNITIUM_ADMIN_PASSWORD`. That password is applied only on the first start. If it was empty, the password is `admin`: change it straight away (top right → Change Password).
2. **Zones → Add Zone:** zone `vicit`, type **Primary**.
3. In the zone, **Add Record** twice:
   - Name `dhq`, type **A**, IPv4 `192.168.0.193`
   - Name `api.dhq`, type **A**, IPv4 `192.168.0.193`
4. **Settings → Proxy & Forwarders:**
   - Offline: leave forwarders empty. Only local names resolve.
   - With internet: add forwarders (e.g. `1.1.1.1`) so devices can also browse the web.
5. Test it from PowerShell: `nslookup dhq.vicit 192.168.0.193` should return `192.168.0.193`.

## 6. Point devices at the DNS

- **Router (recommended):** set the LAN DHCP **DNS server** to `192.168.0.193` (the PC), save, then reconnect devices to Wi-Fi.
- **Or per device:**
  - Windows: adapter → IPv4 → DNS `192.168.0.193`.
  - Android: Wi-Fi network → Edit → Advanced → IP settings **Static** → DNS 1 `192.168.0.193`.
  - iPhone: Wi-Fi (i) → Configure DNS → Manual → `192.168.0.193`.
- Android **Private DNS** must be **Off** (Settings → Network → Private DNS), or it skips the local DNS.

## 7. Install the root certificate (once per device)

Caddy creates its own certificate authority on the first start. It is stored in the `caddy_data` volume and valid for 10 years. Devices must trust it. Download it from `http://dhq.vicit/ca.crt` (or `http://192.168.0.193/ca.crt`).

To save a copy on the PC instead: `.\scripts\export-ca.ps1` gives `vicit-root-ca.crt`.

- **Windows:** double-click `vicit-root-ca.crt` → Install Certificate → **Local Machine** → "Place all certificates in the following store" → **Trusted Root Certification Authorities** → Finish. Restart the browser.
- **Android:** download it, then Settings → Security → More security settings → Encryption & credentials → **Install a certificate → CA certificate** → Install anyway → pick the file. Menus vary by brand; search Settings for "CA certificate".
- **iPhone/iPad:**
  1. Open `http://dhq.vicit/ca.crt` in **Safari** → Allow. The profile downloads.
  2. Settings → General → **VPN & Device Management** → the downloaded profile → Install.
  3. Settings → General → About → **Certificate Trust Settings** → turn on full trust for "Caddy Local Authority". Without this step iOS still shows a warning.

Then open `https://dhq.vicit`. It should show no warning, the gate camera works, and "Add to Home Screen" installs the app.

Keep the `caddy_data` volume. Deleting it (`docker compose down -v`) creates a new CA, and every device must install it again.

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `dhq.vicit` doesn't open | `nslookup dhq.vicit` on the device. Wrong or no answer: DNS isn't pointed at the PC (step 6) or Android Private DNS is on. |
| Certificate warning | Root CA not installed or not trusted (iOS Certificate Trust Settings). Check the device date and time are correct. |
| Page loads, login fails / "Cannot reach the server" | `NEXT_PUBLIC_API_URL` wasn't `https://api.dhq.vicit` at build time: rebuild with `--build`. Also check `CORS_ORIGIN=https://dhq.vicit` (no trailing slash). |
| Camera blocked | You're on `http://` or an IP address. Use `https://dhq.vicit`. |
| Port 80/443 in use | Stop IIS/Skype/other web servers (`netstat -ano \| findstr ":443 "`). |
| Port 53 in use | See step 3 (SharedAccess). |
| Other PCs can't connect | Firewall rules (step 4), network set to Private, PC IP unchanged. |
| Logs | `docker compose -f docker-compose.yml -f docker-compose.intranet.yml logs -f caddy` (or `backend`, `dns`). |

Without Technitium you can still use names: add `192.168.0.193 dhq.vicit api.dhq.vicit` to `C:\Windows\System32\drivers\etc\hosts` on each Windows PC. Phones need DNS.
