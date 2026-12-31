---
name: workflow-inspector
description: Inspect EchoLeads call workflows, follow-up workflows, WhatsApp bot flows, and website widget bot flows using read-only GET tools. Use when asked about workflow steps, nodes, edges, or automation logic.
---

# Workflow Inspector

All workflow tools are strictly read-only (`GET`) and respect the `workflows` and `whatsapp` module permissions.

1. List available flows:
   - Call `echoleads_list_call_workflows`
   - Call `echoleads_list_followup_workflows`
   - Call `echoleads_list_bot_flows`
   - Call `echoleads_list_widget_bot_flows`
2. Inspect structure for a specific flow:
   - Call `echoleads_get_call_workflow_by_id`, `echoleads_get_followup_workflow_by_id`, or `echoleads_get_bot_flow_by_id`.
3. Explain triggers, step count, branch conditions, and any missing/disconnected nodes clearly.
