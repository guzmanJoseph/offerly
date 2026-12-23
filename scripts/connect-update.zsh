#!/bin/zsh
set -eu
cd "${0:A:h:h}"
ref=cezdzqaayzlalspukapl
[[ $(<supabase/.temp/project-ref) == "$ref" ]] || { echo "Unexpected project. Stopping."; exit 1; }
print 'Updates production Connect for all signed-in users. Enables employer domains and per-user recruiter reuse. Existing credit caps stay in place.'
read -r 'approval?Type UPDATE to continue: '
[[ "$approval" == UPDATE ]] || exit 0
supabase functions deploy offerly-connect --remote --use-api
supabase secrets set --remote CONNECT_DYNAMIC_DOMAINS=true CONNECT_CACHE_ENABLED=true
print 'Reload the unpacked extension and refresh the posting.'
