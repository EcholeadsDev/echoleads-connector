# echoleads.ai Plugin Marketplace

By **RUDRAVEGA AI LABS PVT LTD**

This repository is a [Claude plugin marketplace](https://code.claude.com/docs/en/plugins/create-marketplace) containing the **`echoleads.ai`** (`echoleads`) remote MCP connector and workflow skills.

Connect Claude to **echoleads.ai** for strictly read-only (`GET`) access to AI voice calling agents, WhatsApp AI bots, outbound/inbound campaigns, automated call & follow-up workflows, and Sales CRM analytics — with admin, workspace, and subadmin role-based permissions via OAuth 2.1 login.

## Structure

```text
echoleads-connector/
├── .claude-plugin/
│   └── marketplace.json               # Marketplace catalog ("echoleads-marketplace")
├── .gitignore
├── README.md
└── plugins/
    └── echoleads/
        ├── .claude-plugin/
        │   ├── icon.png               # 512x512 PNG listing icon
        │   └── plugin.json            # Plugin manifest ("echoleads.ai")
        ├── .mcp.json                  # Remote HTTPS MCP server (OAuth 2.1)
        ├── README.md
        └── skills/
            ├── agents-overview/
            │   └── SKILL.md
            ├── campaign-analytics/
            │   └── SKILL.md
            ├── workflow-inspector/
            │   └── SKILL.md
            └── crm-pipeline/
                └── SKILL.md
```

## Install

```text
/plugin marketplace add EcholeadsDev/echoleads-connector
/plugin install echoleads@echoleads-marketplace
```

Or via the Claude Code CLI:

```text
claude plugin marketplace add EcholeadsDev/echoleads-connector
claude plugin install echoleads@echoleads-marketplace
```

## Authentication

This plugin connects to `https://dashboardapi.echoleads.ai/mcp` using **OAuth 2.1 with PKCE (`S256`)**:

1. Run `/mcp` in Claude Code (or click **Connect** in Claude Desktop / Claude.ai).
2. Select **`echoleads`** and click **Authenticate**.
3. Sign in through the **echoleads.ai** browser login page using an authorized account (`super_admin`, `admin`, or `subadmin`).

All 39 exposed tools are strictly **read-only (`GET`)** and enforce backend workspace and module permissions on every request.

## Validation

```text
claude plugin validate .
claude plugin validate --profile directory ./plugins/echoleads
```

## Privacy & Support

- Privacy Policy: [https://echoleads.ai/privacy-policy](https://echoleads.ai/privacy-policy)
- Website: [https://echoleads.ai](https://echoleads.ai)
- Support: `support@echoleads.ai`
