# echoleads.ai Plugin Marketplace

By **RUDRAVEGA AI LABS PVT LTD**

This directory is a **zero-dependency** [Claude plugin marketplace](https://code.claude.com/docs/en/plugins/create-marketplace) containing the **`echoleads.ai`** (`echoleads`) local MCP connector and workflow skills — structured identically to `Wealth-Munshi-connector`.

Connect Claude to **echoleads.ai** for read-only (`GET`) access to AI voice calling agents, WhatsApp AI bots, outbound/inbound campaigns, automated call & follow-up workflows, and Sales CRM analytics — with admin, workspace, and subadmin permissions.

It connects Claude directly to your existing **`dashboard-backend`** API with **zero changes required** to `dashboard-backend` or `dashboard-frontend`, and **zero `node_modules` / `package-lock.json`**.

## Structure

```text
dashboard-connector/
├── .claude-plugin/
│   └── marketplace.json               # Marketplace catalog ("echoleads-marketplace")
├── .gitignore
├── README.md
└── plugins/
    └── echoleads/
        ├── .claude-plugin/
        │   └── plugin.json            # Plugin manifest + displayName + userConfig UI fields
        ├── .mcp.json                  # Local MCP stdio server registration
        ├── package.json               # Zero-dependency ESM package
        ├── README.md
        ├── server/
        │   ├── index.mjs              # Zero-dependency JSON-RPC 2.0 MCP stdio server
        │   ├── client.mjs             # EchoLeads HTTP client (raw JWT, Origin, refresh cookie, role checks)
        │   └── tools.mjs              # 39 read-only GET tools + echoleads_login
        ├── skills/
        │   ├── agents-overview/       # /echoleads:agents-overview
        │   ├── campaign-analytics/    # /echoleads:campaign-analytics
        │   ├── workflow-inspector/    # /echoleads:workflow-inspector
        │   └── crm-pipeline/          # /echoleads:crm-pipeline
        └── tests/
            └── smoke.test.mjs         # End-to-end stdio + mock-backend smoke test
```

## Quick Start (Local)

1. Validate the plugin and marketplace:
   ```powershell
   claude plugin validate D:\Deepvox\dashborad\dashboard-connector\plugins\echoleads
   claude plugin validate D:\Deepvox\dashborad\dashboard-connector
   ```

2. Run the smoke test (requires Node.js 18+):
   ```powershell
   node --test D:\Deepvox\dashborad\dashboard-connector\plugins\echoleads\tests\smoke.test.mjs
   ```

3. Add locally and install (shows up under **Your plugins** as **`EchoLeads · Installed locally`**):
   ```powershell
   claude plugin marketplace add D:\Deepvox\dashborad\dashboard-connector
   claude plugin install echoleads@echoleads-marketplace
   ```

4. Configure login credentials via the plugin settings UI in Claude **or**:
   ```powershell
   claude plugin configure echoleads@echoleads-marketplace
   ```
   Supported fields (`userConfig`):
   - `api_base_url` — e.g. `http://localhost:5010/api/v1` (or `https://dashboardapi.echoleads.ai/api/v1`)
   - `backend_origin` — optional; auto-detected (`http://localhost:3000`, `https://uat.echoleads.ai`, or `https://dashboard.echoleads.ai`)
   - `auth_token` — optional pre-issued raw JWT from `POST /api/v1/auth/login` (sent without `Bearer ` prefix)
   - `email` / `password` — optional credentials to auto-login via `POST /api/v1/auth/login` and auto-refresh via `refreshToken` cookie
   - `allowed_roles` — comma-separated allowed roles (default: `super_admin,admin,subadmin`)

   You can also call the `echoleads_login` tool interactively inside any Claude session.

## Publishing for Your Team / Claude Marketplace

1. Optionally add a square PNG icon (512–2048 px, under 2 MB) at `plugins/echoleads/.claude-plugin/icon.png` before first portal submission.
2. Confirm `privacyPolicyUrl` in `plugins/echoleads/.claude-plugin/plugin.json`.
3. Push `dashboard-connector/` to GitHub (e.g. `https://github.com/EcholeadsDev/echoleads-connector`).
4. Teammates install it with:
   ```text
   claude plugin marketplace add EcholeadsDev/echoleads-connector
   claude plugin install echoleads@echoleads-marketplace
   ```
   or inside Claude Code:
   ```text
   /plugin install echoleads --marketplace EcholeadsDev/echoleads-connector
   ```

## Authentication & Permission Notes

- `dashboard-backend/middleware/auth.js` verifies `req.headers.authorization` directly with `jwt.verify(...)` (**no `Bearer ` prefix**). `server/client.mjs` handles this automatically and strips any accidental `Bearer ` prefix.
- `POST /api/v1/auth/login` is guarded by `platformCheckMiddleware`, so `server/client.mjs` sends an allowed `Origin` header automatically.
- All 39 data tools are strictly **read-only (`GET`)** with `readOnlyHint: true`, `destructiveHint: false`, and `idempotentHint: true`.
- Admin-only tools (`echoleads_list_users`, `echoleads_list_subadmins`, `echoleads_list_workspaces`, `echoleads_get_workspace_overview`) require `admin` or `super_admin`.

## Updating / Removing

```powershell
claude plugin update echoleads@echoleads-marketplace
claude plugin marketplace remove echoleads-marketplace
```
