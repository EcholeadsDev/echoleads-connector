---
name: agents-overview
description: Inspect EchoLeads AI calling agents and WhatsApp AI agents using read-only GET tools. Use when asked about agents, agent statuses, configurations, or assigned agents.
---

# Agents Overview

All agent tools are strictly read-only (`GET`) and respect EchoLeads admin, workspace, and subadmin (`ai_agents` / `whatsapp`) permissions.

1. Fetch agent inventory:
   - Call `echoleads_list_agents` (supports `page`, `limit`, `search`, `status`, `type`).
   - Call `echoleads_get_agent_list` for quick ID/name lookups.
   - Call `echoleads_list_whatsapp_agents` when WhatsApp bots are relevant.
2. Inspect details for specific agents:
   - Call `echoleads_get_agent_by_id` or `echoleads_get_whatsapp_agent_by_id`.
3. Summarize cleanly:
   - Total count, active vs draft/inactive breakdown, server location, and linked plans/campaigns.
   - If a 403 error occurs, check `echoleads_get_current_user` to confirm role and module permissions.
