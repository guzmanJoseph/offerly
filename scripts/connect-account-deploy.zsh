#!/bin/zsh
set -eu
cd "${0:A:h:h}"
ref=cezdzqaayzlalspukapl
[[ $(<supabase/.temp/project-ref) == "$ref" ]] || { print "Unexpected project. Stopping."; exit 1; }
umask 077
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$stage/supabase/migrations"
print 'project_id = "offerly-connect-release"' > "$stage/supabase/config.toml"
cp -R supabase/.temp "$stage/supabase/"
for file in 202609190001_gmail_filtering 20261018000000_gmail_history_import 202612210001_offerly_journey 202612210002_offerly_outreach 202612210005_offerly_connect 202612220001_connect_account_limits; do
  cp "supabase/migrations/$file.sql" "$stage/supabase/migrations/"
done
supabase db push --remote --skip-vault --workdir "$stage"
supabase db query --remote --file scripts/connect-account-enable.sql
