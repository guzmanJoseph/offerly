# Local networking AI
Templates need no key. In a disposable Supabase stack set OPENAI_API_KEY, OPENAI_MODEL=gpt-4.1-mini and ENABLE_NETWORK_DRAFTS=true in a private file outside Git. Use synthetic text only.

    supabase functions serve offerly-ai-agent --env-file "$HOME/.offerly-dev-secrets"

The runtime provides SUPABASE_URL. Use the development frontend with its matching anon key and signed-in session. Test Edit with AI, invalid sessions, disabled flag and upstream failure. Unset the flag to disable this mode. Do not enable in production before quotas and budget controls exist.

[OpenAI model pricing](https://developers.openai.com/api/docs/models/gpt-4.1-mini) lists $0.40/M input and $1.60/M output tokens. At 500 input and 150 output tokens, 1,000 edits cost approximately $0.44 excluding retries and hosting. Actual token usage varies.
