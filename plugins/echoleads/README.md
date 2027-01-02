# echoleads.ai (`echoleads`)

By **RUDRAVEGA AI LABS PVT LTD**

Remote **MCP Connector** and workflow skills for **echoleads.ai** — AI voice calling agents, WhatsApp AI bots, outbound/inbound campaigns, automated call & follow-up workflows, and Sales CRM analytics. All 39 data tools are strictly **read-only (`GET`)** with admin, workspace, and subadmin role-based permissions.

## Included Skills

- `agents-overview` — inspect AI calling agents and WhatsApp agents
- `campaign-analytics` — review campaigns, contacts, schedules, and call queues
- `workflow-inspector` — inspect call workflows, follow-up workflows, and bot flows
- `crm-pipeline` — analyze CRM leads, revenue, follow-ups, subscriptions, renewals, payments, proposals, and workspaces

## Install

```text
/plugin install echoleads --marketplace EcholeadsDev/echoleads-connector
```

## Authentication (OAuth 2.1 Login UI)

This connector connects to `https://dashboardapi.echoleads.ai/mcp` using OAuth 2.1 + PKCE (`S256`):

1. Run `/mcp` in Claude Code → select **`echoleads`** → **Authenticate** (or click **Connect** in Claude Desktop / Claude.ai).
2. Sign in through the **echoleads.ai** Login UI using an authorized role (`super_admin`, `admin`, or `subadmin`).

## Privacy & Support

- Privacy Policy: [https://echoleads.ai/privacy-policy](https://echoleads.ai/privacy-policy)
- Website: [https://echoleads.ai](https://echoleads.ai)
- Support: `support@echoleads.ai`
