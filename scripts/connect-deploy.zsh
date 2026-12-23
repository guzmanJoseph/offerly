#!/bin/zsh
set -eu
cd "${0:A:h:h}"
ref=cezdzqaayzlalspukapl
[[ $(<supabase/.temp/project-ref) == "$ref" ]] || { echo "Unexpected project. Stopping."; exit 1; }
umask 077
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$stage/supabase/migrations"
print 'project_id = "offerly-connect-release"' > "$stage/supabase/config.toml"
cp -R supabase/.temp "$stage/supabase/"
for file in 202609190001_gmail_filtering 20261018000000_gmail_history_import 202612210001_offerly_journey 202612210002_offerly_outreach 202612210005_offerly_connect; do
  cp "supabase/migrations/$file.sql" "$stage/supabase/migrations/"
done
args=(db push --remote --skip-vault --workdir "$stage")
echo "Offerly production preview. Expect only journey, outreach and connect as pending."
supabase "${args[@]}" --dry-run
[[ ${1:-} == --apply ]] || exit 0
echo "Stop if either Gmail migration appears as pending."
read -r 'approval?Type DEPLOY to apply the listed production migrations and deploy offerly-connect: '
[[ "$approval" == DEPLOY ]] || exit 0
supabase "${args[@]}"
supabase functions deploy offerly-connect --remote --use-api
supabase migration list --remote --workdir "$stage"
