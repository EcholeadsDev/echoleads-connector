---
name: crm-pipeline
description: Analyze EchoLeads Sales CRM leads, pipeline analytics, follow-ups, subscriptions, renewals, payments, proposals, contacts, and workspace metrics using read-only GET tools. Use when asked about CRM data, revenue, overdue follow-ups, or sales dashboards.
---

# CRM Pipeline Review

All CRM tools are strictly read-only (`GET`). Admin-only tools (`echoleads_list_users`, `echoleads_list_subadmins`, `echoleads_list_workspaces`, `echoleads_get_workspace_overview`) require `admin` or `super_admin`.

1. Check scope when needed with `echoleads_get_current_user`.
2. Gather pipeline & revenue data:
   - Leads: `echoleads_list_leads` (use `all: true` for `super_admin` across all workspaces), `echoleads_search_leads`, `echoleads_get_lead_by_id`
   - Dashboards & analytics: `echoleads_get_crm_dashboard_summary`, `echoleads_get_crm_monthly_revenue`, `echoleads_get_crm_pipeline_analytics` (`workspace`, `insights`, or `users`)
   - Follow-ups & lifecycle: `echoleads_list_followups` (`all`, `upcoming`, or `overdue`), `echoleads_list_subscriptions`, `echoleads_list_renewals`, `echoleads_list_payments`, `echoleads_list_proposals`
   - Contacts & logs: `echoleads_list_contacts`, `echoleads_list_call_logs`
3. Summarize stage conversion, overdue follow-ups, revenue trends, and renewal risks clearly.
