---
name: campaign-analytics
description: Review EchoLeads AI calling campaigns, WhatsApp campaigns, contacts, and call queues using read-only GET tools. Use when asked about campaign status, schedules, retries, or performance.
---

# Campaign Analytics

All campaign tools are strictly read-only (`GET`) and scoped by admin/workspace/subadmin permissions.

1. Gather campaign data:
   - Call `echoleads_list_campaigns` (filter by `status`, `search`, `startDate`, `endDate`).
   - Call `echoleads_list_scheduled_campaigns` for currently queued scheduled runs.
   - Call `echoleads_list_whatsapp_campaigns` for WhatsApp campaigns.
2. Drill into specific campaigns:
   - Call `echoleads_get_campaign_by_id` for details.
   - Call `echoleads_get_campaign_contacts` for contact breakdown.
   - Call `echoleads_get_campaign_call_queue` with `queue` set to `rescheduled-calls`, `retry-calls`, `workflow-calls`, `initiated-calls`, or `pending-scheduled`.
   - Call `echoleads_list_call_logs` with `campaign_id` for outcome logs.
3. Present concise metrics and highlight stalled, failed, or pending retry queues.
