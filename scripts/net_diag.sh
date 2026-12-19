#!/usr/bin/env bash
# MedDesk IT — cross-platform network line and DNS/gateway diagnostic.
# Runs on Linux and macOS. Collects interface, gateway, DNS, and reachability
# evidence a help desk tech can paste into a ticket. No patient data is read.

set -u

TARGET_HOST="${1:-example.com}"
PING_COUNT=3
FAILURES=0

have() {
  command -v "$1" >/dev/null 2>&1
}

section() {
  printf '\n== %s ==\n' "$1"
}

note() {
  printf '%s\n' "$1"
}

warn() {
  printf 'WARN: %s\n' "$1"
  FAILURES=$((FAILURES + 1))
}

detect_os() {
  uname -s 2>/dev/null || printf 'unknown'
}

default_gateway() {
  local os gw
  os="$(detect_os)"
  if [ "$os" = "Darwin" ]; then
    route -n get default 2>/dev/null | awk '/gateway:/{print $2; exit}'
    return
  fi
  if have ip; then
    gw="$(ip route 2>/dev/null | awk '/default/{print $3; exit}')"
    if [ -n "$gw" ]; then
      printf '%s\n' "$gw"
      return
    fi
  fi
  if have route; then
    route -n 2>/dev/null | awk '/^0.0.0.0/{print $2; exit}'
  elif have netstat; then
    netstat -rn 2>/dev/null | awk '/^0.0.0.0/{print $2; exit}'
  fi
}

dns_servers() {
  if [ -f /etc/resolv.conf ]; then
    awk '/^nameserver/{print $2}' /etc/resolv.conf
  elif have scutil; then
    scutil --dns 2>/dev/null | awk '/nameserver\[[0-9]+\]/{print $3}' | sort -u
  fi
}

primary_iface() {
  local os iface
  os="$(detect_os)"
  if [ "$os" = "Darwin" ]; then
    route -n get default 2>/dev/null | awk '/interface:/{print $2; exit}'
    return
  fi
  if have ip; then
    iface="$(ip route 2>/dev/null | awk '/default/{print $5; exit}')"
    if [ -n "$iface" ]; then
      printf '%s\n' "$iface"
      return
    fi
  fi
  if have route; then
    route -n 2>/dev/null | awk '/^0.0.0.0/{print $8; exit}'
  elif have netstat; then
    netstat -rn 2>/dev/null | awk '/^0.0.0.0/{print $NF; exit}'
  fi
}

iface_ipv4() {
  local iface="$1"
  local os addr
  os="$(detect_os)"
  if [ -z "$iface" ]; then
    return
  fi
  if [ "$os" = "Darwin" ]; then
    ipconfig getifaddr "$iface" 2>/dev/null
    return
  fi
  if have ip; then
    addr="$(ip -4 addr show dev "$iface" 2>/dev/null | awk '/inet /{print $2}' | cut -d/ -f1 | head -n1)"
    if [ -n "$addr" ]; then
      printf '%s\n' "$addr"
      return
    fi
  fi
  if have ifconfig; then
    ifconfig "$iface" 2>/dev/null | awk '/inet /{gsub("addr:","",$2); print $2; exit}'
  elif have hostname; then
    hostname -I 2>/dev/null | awk '{print $1}'
  fi
}

ping_host() {
  local host="$1"
  if ! have ping; then
    warn "ping is not installed"
    return 1
  fi
  if ping -c "$PING_COUNT" -W 2 "$host" >/dev/null 2>&1; then
    note "PASS  ping $host"
    return 0
  fi
  # macOS ping uses -W in milliseconds on some versions; retry without -W.
  if ping -c "$PING_COUNT" "$host" >/dev/null 2>&1; then
    note "PASS  ping $host"
    return 0
  fi
  warn "ping $host failed"
  return 1
}

resolve_host() {
  local host="$1"
  if have getent; then
    if getent hosts "$host" >/dev/null 2>&1; then
      note "PASS  resolve $host ($(getent hosts "$host" | awk '{print $1; exit}'))"
      return 0
    fi
  elif have dscacheutil; then
    if dscacheutil -q host -a name "$host" 2>/dev/null | grep -q ip_address; then
      note "PASS  resolve $host"
      return 0
    fi
  elif have nslookup; then
    if nslookup "$host" >/dev/null 2>&1; then
      note "PASS  resolve $host"
      return 0
    fi
  elif have host; then
    if host "$host" >/dev/null 2>&1; then
      note "PASS  resolve $host"
      return 0
    fi
  fi
  warn "could not resolve $host"
  return 1
}

OS_NAME="$(detect_os)"
HOST_NAME="$(hostname 2>/dev/null || printf 'unknown')"
IFACE="$(primary_iface || true)"
IPV4="$(iface_ipv4 "$IFACE" || true)"
GATEWAY="$(default_gateway || true)"
DNS_LIST="$(dns_servers || true)"

printf 'MedDesk IT network diagnostic\n'
printf 'Host: %s (%s)\n' "$HOST_NAME" "$OS_NAME"
printf 'Time: %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')"

section "Interface"
note "Primary interface: ${IFACE:-unknown}"
note "IPv4 address: ${IPV4:-none}"
if [ -z "${IPV4}" ]; then
  warn "no IPv4 address on the primary interface"
elif printf '%s' "$IPV4" | grep -q '^169\.254\.'; then
  warn "APIPA address $IPV4 — DHCP likely failed"
else
  note "PASS  interface has a routable or lab IPv4 address"
fi

section "Default gateway"
if [ -z "${GATEWAY}" ]; then
  warn "no default gateway found"
else
  note "Gateway: $GATEWAY"
  ping_host "$GATEWAY" || true
fi

section "DNS servers"
if [ -z "${DNS_LIST}" ]; then
  warn "no DNS servers found in resolver configuration"
else
  printf '%s\n' "$DNS_LIST" | while IFS= read -r server; do
    [ -n "$server" ] && note "Resolver: $server"
  done
  first_dns="$(printf '%s\n' "$DNS_LIST" | head -n1)"
  if [ -n "$first_dns" ]; then
    ping_host "$first_dns" || true
  fi
fi

section "Name resolution"
resolve_host "$TARGET_HOST" || true

section "Path check"
if have traceroute; then
  traceroute -n -m 8 -w 2 "$TARGET_HOST" 2>/dev/null | head -n 12 || warn "traceroute did not complete"
elif have tracepath; then
  tracepath -m 8 "$TARGET_HOST" 2>/dev/null | head -n 12 || warn "tracepath did not complete"
else
  note "traceroute/tracepath not installed; skipped hop trace"
fi

section "Summary"
if [ "$FAILURES" -eq 0 ]; then
  note "No automatic faults found. If the user is still blocked, test the application port next."
  exit 0
fi

note "$FAILURES check(s) need attention. Start with link, DHCP, gateway, then DNS."
# Diagnostic scripts should finish cleanly even when a check fails.
exit 0
