# Copies Caddy's local root CA to .\vicit-root-ca.crt (run from the project folder after the stack is up).
docker compose -f docker-compose.yml -f docker-compose.intranet.yml cp caddy:/data/caddy/pki/authorities/local/root.crt .\vicit-root-ca.crt
if ($LASTEXITCODE -eq 0) { Write-Host "Saved vicit-root-ca.crt. Devices can also download it from http://<host>/ca.crt" }
