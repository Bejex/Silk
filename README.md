# Silk

Project repository: [github.com/Bejex/Silk](https://github.com/Bejex/Silk)

## Local setup

This project is wired to a specific Supabase project and GitHub repo, scoped to this
folder only:

- **Supabase project:** `yladfesrbojwcrensolb`
- **Supabase MCP:** a project-scoped (local) MCP server connects Claude Code to this
  Supabase project automatically whenever this folder is opened. Token is stored in
  `~/.claude.json` (local scope), never in the repo.
- **Secrets:** live in `.env` (gitignored). Copy `.env.example` → `.env` to recreate.
- **GitHub:** `origin` points to `Bejex/Silk`; credentials are stored inside `.git/`
  (project-local, never committed).

Do not commit `.env` or any real keys.
