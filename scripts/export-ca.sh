#!/bin/sh
# Copies Caddy's local root CA to ./vicit-root-ca.crt (run from the project folder after the stack is up).
set -e
docker compose -f docker-compose.yml -f docker-compose.intranet.yml cp caddy:/data/caddy/pki/authorities/local/root.crt ./vicit-root-ca.crt
echo "Saved vicit-root-ca.crt. Devices can also download it from http://<host>/ca.crt"
