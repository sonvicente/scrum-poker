#!/usr/bin/env bash
# Keeps the DuckDNS name pointing at this machine's public IP.
# Needs DUCKDNS_DOMAIN (just the name, without .duckdns.org) and DUCKDNS_TOKEN in the environment.
set -euo pipefail
: "${DUCKDNS_DOMAIN:?set DUCKDNS_DOMAIN}"
: "${DUCKDNS_TOKEN:?set DUCKDNS_TOKEN}"
curl -fsS "https://www.duckdns.org/update?domains=${DUCKDNS_DOMAIN}&token=${DUCKDNS_TOKEN}&ip=" && echo
