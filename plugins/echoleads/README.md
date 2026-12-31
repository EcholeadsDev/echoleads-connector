# echoleads.ai (`echoleads`)

By **RUDRAVEGA AI LABS PVT LTD**

Remote **MCP Connector** and workflow skills for **echoleads.ai** — AI voice calling agents, WhatsApp AI bots, outbound/inbound campaigns, automated call & follow-up workflows, and Sales CRM analytics. All data tools are strictly **read-only (`GET`)** with admin, workspace, and subadmin role-based permissions.

## Included Skills

- `agents-overview` — inspect AI calling agents and WhatsApp agents
- `campaign-analytics` — review campaigns, contacts, schedules, and call queues
- `workflow-inspector` — inspect call workflows, follow-up workflows, and bot flows
- `crm-pipeline` — analyze CRM leads, revenue, follow-ups, subscriptions, renewals, payments, proposals, and workspaces

## Authentication (OAuth 2.1 Login UI)

This connector uses OAuth 2.1 + PKCE (`S256`) served by your `dashboard-backend`:
1. Ensure `dashboard-backend` is running (`http://localhost:5010` locally, or `https://dashboardapi.echoleads.ai` in production).
2. In Claude Code run `/mcp` → select **`echoleads`** → **Authenticate** (or click **Connect** in Claude Desktop/Web).
3. Sign in through the branded **echoleads.ai Login UI** using an authorized role (`super_admin`, `admin`, or `subadmin`).

## Install Locally

```powershell
claude plugin marketplace add D:\Deepvox\dashborad\dashboard-connector
claude plugin install echoleads@echoleads-marketplace
```

## Privacy & Support

- Privacy Policy: [https://echoleads.ai/privacy-policy](https://echoleads.ai/privacy-policy)
- Support: `support@echoleads.ai`
