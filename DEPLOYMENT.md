# Local verification
Use Node 26.7 and npm. From the repository run npm ci if dependencies are missing, then npm test, npm run lint and npm run build. No credentials are needed for pure tests. For interactive QA use only an isolated Supabase clone with owner policies verified per DATABASE_SETUP.md.

    VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY='<local-anon-key>' npm run dev -- --host 127.0.0.1

Open http://127.0.0.1:5173/auth with a test account. Add an Example Studio application. Choose Find connections, add an Example Studio contact, create a draft, edit it and schedule a follow-up. Verify reload, Cmd/Ctrl+K, mobile layout and all appearance modes. Avoid external searches with private data. AI is optional. See AI_CONFIGURATION.md and EXTENSION_SETUP.md.

Vercel rewrites remain unchanged. Release is blocked on QA, security and explicit approval. Revert by switching back to a clean baseline worktree after preserving branch changes. No database rollback required.
