#!/usr/bin/env bash
# Run shop.golla.in from this laptop, and go back to Arena 21 whenever you want. See deploy/README.md.
# Arena 21 is only ever READ by this script (rsync/scp pull). It never writes to it, and never stops anything there.
set -euo pipefail
cd "$(dirname "$0")"

ARENA=dead@arena21
ARENA_DIR=/home/dead/chitragupta
ARENA_TUNNEL=ecc91fc5-78f8-49d0-ad54-2b2e2226abc3     # the Cloudflare tunnel Arena 21 runs ("arena21"); shop.golla.in points here today
HOST=shop.golla.in
COMPOSE=(docker compose -f compose.yml)
UNIT=shop-laptop-tunnel
say() { printf '\033[1m%s\033[0m\n' "$*"; }
running() { [ -n "$("${COMPOSE[@]}" ps -q app 2>/dev/null)" ]; }

case "${1:-help}" in
  pull)    # fresh copy of Arena 21's data and settings (read-only on Arena 21)
    if running; then echo "The laptop app is running; run './laptop.sh down' first so it doesn't overwrite newer laptop data."; exit 1; fi
    mkdir -p arena21; umask 077
    rsync -a --delete "$ARENA:$ARENA_DIR/data/" arena21/data/
    scp -q "$ARENA:$ARENA_DIR/.env" arena21/env; chmod 600 arena21/env
    say "Pulled Arena 21 data and .env into deploy/arena21/ (git-ignored)." ;;
  up)      "${COMPOSE[@]}" up -d --build; say "Running on http://localhost:3100" ;;
  down)    "${COMPOSE[@]}" down ;;
  logs)    "${COMPOSE[@]}" logs -f --tail=100 app ;;
  status)
    running && say "app: running" || say "app: stopped"
    curl -fsS localhost:3100/api/health 2>/dev/null && echo || echo "  (no answer on :3100)"
    systemctl --user is-active "$UNIT" 2>/dev/null | sed 's/^/tunnel: /' || true
    echo "tunnel id file: $( [ -f .tunnel ] && cat .tunnel || echo none )" ;;
  backup)  # tar of the laptop's data folder, kept in deploy/backups/
    mkdir -p backups; f="backups/laptop-data-$(date +%Y%m%d-%H%M%S).tgz"; tar czf "$f" -C arena21 data; say "Saved $f" ;;

  tunnel-create)   # one-time: a NEW tunnel just for the laptop. Does not touch the arena21 tunnel or any DNS record.
    [ -f .tunnel ] && { echo "Already created: $(cat .tunnel)"; exit 0; }
    out=$(cloudflared tunnel create shop-laptop 2>&1); echo "$out"
    id=$(echo "$out" | grep -oE '[0-9a-f]{8}-[0-9a-f-]{27}' | head -1); [ -n "$id" ] || { echo "could not read the tunnel id"; exit 1; }
    echo "$id" > .tunnel
    cat > cloudflared.yml <<EOF
tunnel: $id
credentials-file: $HOME/.cloudflared/$id.json
ingress:
  - hostname: $HOST
    service: http://localhost:3100
  - service: http_status:404
EOF
    mkdir -p "$HOME/.config/systemd/user"
    cat > "$HOME/.config/systemd/user/$UNIT.service" <<EOF
[Unit]
Description=Cloudflare tunnel for $HOST (laptop)
After=network-online.target
[Service]
ExecStart=$(command -v cloudflared) --no-autoupdate tunnel --config $PWD/cloudflared.yml run
Restart=on-failure
RestartSec=5
[Install]
WantedBy=default.target
EOF
    systemctl --user daemon-reload
    say "Tunnel shop-laptop created ($id). Nothing is routed to it yet." ;;

  cutover)         # point shop.golla.in at THIS laptop
    [ -f .tunnel ] || { echo "Run './laptop.sh tunnel-create' first."; exit 1; }
    read -r -p "Send live traffic for $HOST to this laptop? Arena 21 keeps running untouched. [y/N] " a; [ "$a" = y ] || exit 1
    "${COMPOSE[@]}" down 2>/dev/null || true
    ./laptop.sh pull                      # newest orders and shops from Arena 21 right before the switch
    ./laptop.sh up
    systemctl --user start "$UNIT"; sleep 4
    systemctl --user is-active "$UNIT" >/dev/null || { echo "tunnel failed to start; DNS NOT changed"; exit 1; }
    cloudflared tunnel route dns --overwrite-dns "$(cat .tunnel)" "$HOST"
    say "$HOST now points at this laptop. Undo any time with: ./laptop.sh rollback" ;;

  rollback)        # point shop.golla.in back at Arena 21
    ./laptop.sh backup || true            # keep any orders taken here
    cloudflared tunnel route dns --overwrite-dns "$ARENA_TUNNEL" "$HOST"
    systemctl --user stop "$UNIT" 2>/dev/null || true
    say "$HOST points at Arena 21 again (tunnel $ARENA_TUNNEL). The laptop app is still running on :3100 if you want it; './laptop.sh down' stops it." ;;

  *) sed -n '2,3p' "$0"; echo "commands: pull | up | down | logs | status | backup | tunnel-create | cutover | rollback" ;;
esac
