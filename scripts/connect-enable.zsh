#!/bin/zsh
set -eu
unsetopt xtrace
cd "${0:A:h:h}"
ref=cezdzqaayzlalspukapl
[[ $(<supabase/.temp/project-ref) == "$ref" ]] || { echo "Unexpected project"; exit 1; }
print 'Offerly production • all signed-in users • RTX searches only'
print 'Monthly Connect limits: 3 estimated credits per user, 10 total, 3 searches per user, 5 AI generations total.'
print 'This also enables the shared network drafting flag for other functions.'
read -r 'approval?If authorized to use FullEnrich commercially in Offerly and ready to enable these settings, type ENABLE: '
[[ "$approval" == ENABLE ]] || exit 0
read -rs 'token?Paste FullEnrich key (hidden) and press Enter: '
print
[[ "$token" =~ ^[A-Za-z0-9_-]{20,150}$ ]] || { print "Unexpected key format. Nothing changed."; exit 1; }
umask 077
folder=$(mktemp -d)
trap 'rm -rf -- "$folder"' EXIT
{
  print -r -- "FULLENRICH_API_KEY=$token"
  cat <<'SETTINGS'
ENABLE_OFFERLY_CONNECT=true
CONNECT_FULLENRICH_ENABLED=true
CONNECT_COMMERCIAL_RIGHTS=confirmed
CONNECT_GLOBAL_CREDITS=10
CONNECT_USER_CREDITS=3
CONNECT_SEARCH_LIMIT=3
CONNECT_DOMAINS='{"rtx":"rtx.com"}'
ENABLE_NETWORK_DRAFTS=true
CONNECT_DRAFT_LIMIT=5
SETTINGS
} > "$folder/settings.env"
unset token
supabase secrets set --remote --env-file "$folder/settings.env"
print 'Settings uploaded. Reload the unpacked Offerly extension.'
