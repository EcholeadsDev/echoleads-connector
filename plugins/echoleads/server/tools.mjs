/**
 * EchoLeads MCP tool definitions.
 *
 * Strictly read-only (GET) data tools mapped to existing dashboard-backend routes,
 * plus `echoleads_login` for interactive authentication when userConfig is not set.
 * All role/module permission checks mirror dashboard-backend/middleware/auth.js
 * and utils/workspaceHelper.js without modifying backend or frontend code.
 */

import { encodePathId } from './client.mjs';

function readOnlyAnnotations(title) {
  return {
    title,
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  };
}

function getTool({
  name,
  title,
  description,
  properties = {},
  required = [],
  handler,
}) {
  const inputSchema = {
    type: 'object',
    properties,
    additionalProperties: false,
  };
  if (required.length > 0) {
    inputSchema.required = required;
  }
  return {
    name,
    title,
    description,
    inputSchema,
    annotations: readOnlyAnnotations(title),
    handler,
  };
}

const paginationProps = {
  page: { type: 'integer', minimum: 1, description: 'Page number (default: 1)' },
  limit: {
    type: 'integer',
    minimum: 1,
    maximum: 100,
    description: 'Items per page (default: 10, max: 100)',
  },
};

export const TOOLS = [
  // ==================== AUTH ====================
  {
    name: 'echoleads_login',
    title: 'Sign In to EchoLeads',
    description:
      'Authenticate against EchoLeads POST /api/v1/auth/login and cache the JWT + refresh cookie in memory for this session. Checks allowed roles (default: super_admin, admin, subadmin).',
    inputSchema: {
      type: 'object',
      properties: {
        email: { type: 'string', description: 'EchoLeads account email' },
        password: { type: 'string', description: 'EchoLeads account password' },
        captchaAnswer: {
          type: 'string',
          description: 'Optional captcha text if the backend requires captcha verification',
        },
      },
      required: ['email', 'password'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Sign In to EchoLeads',
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    handler: (client, args) =>
      client.login(args.email, args.password, args.captchaAnswer),
  },

  // ==================== PROFILE / ADMIN / WORKSPACES ====================
  getTool({
    name: 'echoleads_get_current_user',
    title: 'Get Signed-In Profile & Scope',
    description:
      'Fetch the currently authenticated EchoLeads user profile (GET /profile) and resolved connector access scope.',
    handler: async (client) => {
      const profile = await client.get('/profile', {}, { label: 'user profile' });
      return {
        connector_access_scope: client.describeAccessScope(),
        profile,
      };
    },
  }),

  getTool({
    name: 'echoleads_list_users',
    title: 'List Users (Admin)',
    description:
      'Fetch EchoLeads users (GET /users). Requires admin or super_admin role.',
    properties: {
      ...paginationProps,
      search: { type: 'string', description: 'Search by name or email' },
      status: { type: 'string', description: 'Filter by status (active/inactive)' },
    },
    handler: (client, args) =>
      client.get('/users', args, { adminOnly: true, label: 'users list' }),
  }),

  getTool({
    name: 'echoleads_list_subadmins',
    title: 'List Subadmins (Admin)',
    description:
      'Fetch subadmin accounts and their module permissions (GET /subadmins). Requires admin or super_admin role.',
    handler: (client) =>
      client.get('/subadmins', {}, { adminOnly: true, label: 'subadmins list' }),
  }),

  getTool({
    name: 'echoleads_list_workspaces',
    title: 'List Workspaces (Admin)',
    description:
      'Fetch workspaces accessible to the signed-in admin or super_admin (GET /workspaces).',
    handler: (client) =>
      client.get('/workspaces', {}, { adminOnly: true, label: 'workspaces' }),
  }),

  getTool({
    name: 'echoleads_get_workspace_overview',
    title: 'Get Workspace Overview (Admin)',
    description:
      'Fetch aggregated workspace analytics overview (GET /workspaces/overview). Requires admin or super_admin role.',
    properties: {
      startDate: { type: 'string', description: 'Optional start date (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'Optional end date (YYYY-MM-DD)' },
    },
    handler: (client, args) =>
      client.get('/workspaces/overview', args, {
        adminOnly: true,
        label: 'workspace overview',
      }),
  }),

  getTool({
    name: 'echoleads_get_dashboard_stats',
    title: 'Get Dashboard Statistics',
    description:
      'Fetch main EchoLeads dashboard summary statistics (GET /dashboard/stats).',
    properties: {
      startDate: { type: 'string', description: 'Start date filter (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'End date filter (YYYY-MM-DD)' },
    },
    handler: (client, args) =>
      client.get('/dashboard/stats', args, { label: 'dashboard stats' }),
  }),

  // ==================== AGENTS ====================
  getTool({
    name: 'echoleads_list_agents',
    title: 'List AI Agents',
    description:
      'Fetch paginated AI calling agents from EchoLeads (GET /agent-tables). Scoped by admin/workspace/subadmin permissions.',
    properties: {
      ...paginationProps,
      search: { type: 'string', description: 'Search query for agent name or details' },
      status: { type: 'string', description: 'Filter by agent status' },
      type: { type: 'string', description: 'Filter by agent type' },
      server_location: { type: 'string', description: 'Filter by server location' },
      plan_id: { type: ['string', 'number'], description: 'Filter by plan ID' },
    },
    handler: (client, args) =>
      client.get('/agent-tables', args, {
        moduleKey: 'ai_agents',
        label: 'AI agents',
      }),
  }),

  getTool({
    name: 'echoleads_get_agent_list',
    title: 'List Agent Summaries',
    description:
      'Fetch a lightweight list of EchoLeads AI agents (GET /agent-tables/list).',
    handler: (client) =>
      client.get('/agent-tables/list', {}, {
        moduleKey: 'ai_agents',
        label: 'AI agents',
      }),
  }),

  getTool({
    name: 'echoleads_get_agent_by_id',
    title: 'Get AI Agent Details',
    description:
      'Fetch detailed configuration and metadata for a single AI agent by ID (GET /agent-tables/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'Agent ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/agent-tables/${encodePathId(args.id)}`, {}, {
        moduleKey: 'ai_agents',
        label: 'AI agent details',
      }),
  }),

  getTool({
    name: 'echoleads_list_whatsapp_agents',
    title: 'List WhatsApp Agents',
    description:
      'Fetch WhatsApp AI agents accessible to the signed-in admin/workspace (GET /whatsapp-agent/admin/list).',
    properties: {
      ...paginationProps,
      search: { type: 'string', description: 'Search term' },
      status: { type: 'string', description: 'Status filter' },
    },
    handler: (client, args) =>
      client.get('/whatsapp-agent/admin/list', args, {
        moduleKey: 'whatsapp',
        label: 'WhatsApp agents',
      }),
  }),

  getTool({
    name: 'echoleads_get_whatsapp_agent_by_id',
    title: 'Get WhatsApp Agent Details',
    description:
      'Fetch a single WhatsApp AI agent by ID (GET /whatsapp-agent/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'WhatsApp agent ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/whatsapp-agent/${encodePathId(args.id)}`, {}, {
        moduleKey: 'whatsapp',
        label: 'WhatsApp agent details',
      }),
  }),

  // ==================== CAMPAIGNS ====================
  getTool({
    name: 'echoleads_list_campaigns',
    title: 'List Campaigns',
    description:
      'Fetch paginated AI calling campaigns (GET /campaigns). Respects admin, super_admin, and subadmin workspace/agent permissions.',
    properties: {
      ...paginationProps,
      status: {
        type: 'string',
        description: 'Filter by status (e.g. All, active, running, completed, scheduled, paused, draft)',
      },
      search: { type: 'string', description: 'Search by campaign name' },
      startDate: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'End date (YYYY-MM-DD)' },
    },
    handler: (client, args) =>
      client.get('/campaigns', args, {
        moduleKey: 'campaigns',
        label: 'campaigns',
      }),
  }),

  getTool({
    name: 'echoleads_get_campaign_by_id',
    title: 'Get Campaign Details',
    description:
      'Fetch full details and analytics for a specific campaign (GET /campaigns/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'Campaign ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/campaigns/${encodePathId(args.id)}`, {}, {
        moduleKey: 'campaigns',
        label: 'campaign details',
      }),
  }),

  getTool({
    name: 'echoleads_get_campaign_contacts',
    title: 'Get Campaign Contacts',
    description:
      'Fetch contacts associated with a specific campaign (GET /campaigns/:id/contacts).',
    properties: {
      id: { type: ['string', 'number'], description: 'Campaign ID' },
      ...paginationProps,
      search: { type: 'string', description: 'Search contacts in campaign' },
      status: { type: 'string', description: 'Filter by contact/call status' },
    },
    required: ['id'],
    handler: (client, args) => {
      const { id, ...query } = args;
      return client.get(`/campaigns/${encodePathId(id)}/contacts`, query, {
        moduleKey: 'campaigns',
        label: 'campaign contacts',
      });
    },
  }),

  getTool({
    name: 'echoleads_get_campaign_call_queue',
    title: 'Get Campaign Call Queue',
    description:
      'Fetch rescheduled, retry, workflow, initiated, or pending scheduled calls for a campaign.',
    properties: {
      id: { type: ['string', 'number'], description: 'Campaign ID' },
      queue: {
        type: 'string',
        enum: [
          'rescheduled-calls',
          'retry-calls',
          'workflow-calls',
          'initiated-calls',
          'pending-scheduled',
        ],
        description: 'Queue endpoint to fetch',
      },
      ...paginationProps,
    },
    required: ['id', 'queue'],
    handler: (client, args) => {
      const { id, queue, ...query } = args;
      return client.get(`/campaigns/${encodePathId(id)}/${queue}`, query, {
        moduleKey: 'campaigns',
        label: 'campaign call queue',
      });
    },
  }),

  getTool({
    name: 'echoleads_list_scheduled_campaigns',
    title: 'List Scheduled Campaigns',
    description:
      'Fetch campaigns currently loaded in the EchoLeads scheduler (GET /campaigns/scheduled/list).',
    handler: (client) =>
      client.get('/campaigns/scheduled/list', {}, {
        moduleKey: 'campaigns',
        label: 'scheduled campaigns',
      }),
  }),

  getTool({
    name: 'echoleads_list_whatsapp_campaigns',
    title: 'List WhatsApp Campaigns',
    description: 'Fetch WhatsApp campaigns (GET /whatsapp-campaign).',
    properties: {
      ...paginationProps,
      search: { type: 'string', description: 'Search query' },
      status: { type: 'string', description: 'Status filter' },
    },
    handler: (client, args) =>
      client.get('/whatsapp-campaign', args, {
        moduleKey: 'whatsapp',
        label: 'WhatsApp campaigns',
      }),
  }),

  getTool({
    name: 'echoleads_get_whatsapp_campaign_by_id',
    title: 'Get WhatsApp Campaign Details',
    description: 'Fetch a single WhatsApp campaign by ID (GET /whatsapp-campaign/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'WhatsApp campaign ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/whatsapp-campaign/${encodePathId(args.id)}`, {}, {
        moduleKey: 'whatsapp',
        label: 'WhatsApp campaign details',
      }),
  }),

  // ==================== WORKFLOWS ====================
  getTool({
    name: 'echoleads_list_call_workflows',
    title: 'List Call Workflows',
    description:
      'Fetch all call workflows accessible to the signed-in admin/workspace (GET /call-workflow).',
    handler: (client) =>
      client.get('/call-workflow', {}, {
        moduleKey: 'workflows',
        label: 'call workflows',
      }),
  }),

  getTool({
    name: 'echoleads_get_call_workflow_by_id',
    title: 'Get Call Workflow Details',
    description:
      'Fetch a single call workflow including nodes and edges (GET /call-workflow/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'Call workflow ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/call-workflow/${encodePathId(args.id)}`, {}, {
        moduleKey: 'workflows',
        label: 'call workflow details',
      }),
  }),

  getTool({
    name: 'echoleads_list_followup_workflows',
    title: 'List Follow-Up Workflows',
    description:
      'Fetch all follow-up workflows accessible to the signed-in admin/workspace (GET /followup-workflows).',
    handler: (client) =>
      client.get('/followup-workflows', {}, {
        moduleKey: 'workflows',
        label: 'follow-up workflows',
      }),
  }),

  getTool({
    name: 'echoleads_get_followup_workflow_by_id',
    title: 'Get Follow-Up Workflow Details',
    description:
      'Fetch a single follow-up workflow including nodes and edges (GET /followup-workflows/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'Follow-up workflow ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/followup-workflows/${encodePathId(args.id)}`, {}, {
        moduleKey: 'workflows',
        label: 'follow-up workflow details',
      }),
  }),

  getTool({
    name: 'echoleads_list_bot_flows',
    title: 'List WhatsApp Bot Flows',
    description: 'Fetch WhatsApp bot flows (GET /bot-flow).',
    handler: (client) =>
      client.get('/bot-flow', {}, {
        moduleKey: 'whatsapp',
        label: 'bot flows',
      }),
  }),

  getTool({
    name: 'echoleads_get_bot_flow_by_id',
    title: 'Get Bot Flow Details',
    description: 'Fetch a single WhatsApp bot flow by ID (GET /bot-flow/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'Bot flow ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/bot-flow/${encodePathId(args.id)}`, {}, {
        moduleKey: 'whatsapp',
        label: 'bot flow details',
      }),
  }),

  getTool({
    name: 'echoleads_list_widget_bot_flows',
    title: 'List Website Widget Bot Flows',
    description: 'Fetch website chatbot widget flows (GET /widget-bot-flow).',
    handler: (client) =>
      client.get('/widget-bot-flow', {}, { label: 'widget bot flows' }),
  }),

  // ==================== CRM & LEADS ====================
  getTool({
    name: 'echoleads_list_leads',
    title: 'List CRM Leads',
    description:
      'Fetch paginated Sales CRM leads (GET /sales/leads). Respects super_admin (all=true), admin workspace, and subadmin permissions.',
    properties: {
      ...paginationProps,
      all: {
        type: 'boolean',
        description: 'For super_admin only: set true to fetch leads across all workspaces',
      },
      search: { type: 'string', description: 'Search text across lead fields' },
      status: { type: 'string', description: 'Filter by lead status' },
      dealStage: { type: 'string', description: 'Filter by deal stage' },
      paymentStatus: { type: 'string', description: 'Filter by payment status' },
      assigned_to: { type: 'integer', description: 'Filter by assigned user ID' },
      since: { type: 'string', description: 'ISO timestamp for incremental changed-since fetch' },
    },
    handler: (client, args) =>
      client.get('/sales/leads', args, {
        moduleKey: 'sales_crm',
        label: 'CRM leads',
      }),
  }),

  getTool({
    name: 'echoleads_search_leads',
    title: 'Search CRM Leads',
    description: 'Search Sales CRM leads by keyword (GET /sales/leads/search).',
    properties: {
      q: { type: 'string', description: 'Search query' },
      search: { type: 'string', description: 'Alternative search parameter' },
      limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Max results' },
    },
    handler: (client, args) =>
      client.get('/sales/leads/search', args, {
        moduleKey: 'sales_crm',
        label: 'CRM leads',
      }),
  }),

  getTool({
    name: 'echoleads_get_lead_by_id',
    title: 'Get CRM Lead Details',
    description: 'Fetch a single Sales CRM lead by ID (GET /sales/leads/:id).',
    properties: {
      id: { type: 'integer', minimum: 1, description: 'Lead ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/sales/leads/${encodePathId(args.id)}`, {}, {
        moduleKey: 'sales_crm',
        label: 'CRM lead details',
      }),
  }),

  getTool({
    name: 'echoleads_get_crm_dashboard_summary',
    title: 'Get CRM Dashboard Summary',
    description:
      'Fetch Sales CRM dashboard summary metrics (GET /sales/dashboard/summary).',
    properties: {
      startDate: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'End date (YYYY-MM-DD)' },
      leadSourceDate: { type: 'string', description: 'Optional lead source date filter' },
    },
    handler: (client, args) =>
      client.get('/sales/dashboard/summary', args, {
        moduleKey: 'sales_crm',
        label: 'CRM dashboard summary',
      }),
  }),

  getTool({
    name: 'echoleads_get_crm_monthly_revenue',
    title: 'Get CRM Monthly Revenue',
    description:
      'Fetch monthly revenue figures from Sales CRM (GET /sales/dashboard/monthly-revenue).',
    properties: {
      month: { type: 'string', description: 'Month filter (e.g. 2026-12)' },
    },
    handler: (client, args) =>
      client.get('/sales/dashboard/monthly-revenue', args, {
        moduleKey: 'sales_crm',
        label: 'CRM revenue',
      }),
  }),

  getTool({
    name: 'echoleads_get_crm_pipeline_analytics',
    title: 'Get CRM Pipeline Analytics',
    description:
      'Fetch CRM pipeline analytics: workspace overview, team insights, or users overview.',
    properties: {
      view: {
        type: 'string',
        enum: ['workspace', 'insights', 'users'],
        description: 'Analytics view (default: workspace)',
      },
      startDate: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'End date (YYYY-MM-DD)' },
    },
    handler: (client, args) => {
      const { view = 'workspace', ...query } = args;
      return client.get(`/sales/crm/pipeline-analytics/${view}`, query, {
        moduleKey: 'sales_crm',
        label: 'CRM pipeline analytics',
      });
    },
  }),

  getTool({
    name: 'echoleads_list_followups',
    title: 'List CRM Follow-Ups',
    description: 'Fetch Sales CRM follow-ups (all, upcoming, or overdue).',
    properties: {
      filter: {
        type: 'string',
        enum: ['all', 'upcoming', 'overdue'],
        description: 'Follow-up list type (default: all)',
      },
      ...paginationProps,
    },
    handler: (client, args) => {
      const { filter = 'all', ...query } = args;
      const endpoint =
        filter === 'upcoming'
          ? '/sales/follow-ups/upcoming'
          : filter === 'overdue'
            ? '/sales/follow-ups/overdue'
            : '/sales/follow-ups';
      return client.get(endpoint, query, {
        moduleKey: 'sales_crm',
        label: 'CRM follow-ups',
      });
    },
  }),

  getTool({
    name: 'echoleads_list_subscriptions',
    title: 'List CRM Subscriptions',
    description: 'Fetch Sales CRM subscriptions (GET /sales/subscriptions).',
    properties: paginationProps,
    handler: (client, args) =>
      client.get('/sales/subscriptions', args, {
        moduleKey: 'sales_crm',
        label: 'CRM subscriptions',
      }),
  }),

  getTool({
    name: 'echoleads_list_renewals',
    title: 'List CRM Renewals',
    description: 'Fetch Sales CRM renewals (GET /sales/renewals).',
    properties: {
      ...paginationProps,
      status: { type: 'string', description: 'Filter by renewal status' },
    },
    handler: (client, args) =>
      client.get('/sales/renewals', args, {
        moduleKey: 'sales_crm',
        label: 'CRM renewals',
      }),
  }),

  getTool({
    name: 'echoleads_list_payments',
    title: 'List CRM Payments',
    description: 'Fetch Sales CRM payments (GET /sales/payments).',
    properties: paginationProps,
    handler: (client, args) =>
      client.get('/sales/payments', args, {
        moduleKey: 'sales_crm',
        label: 'CRM payments',
      }),
  }),

  getTool({
    name: 'echoleads_list_proposals',
    title: 'List CRM Proposals',
    description: 'Fetch Sales CRM proposals (GET /sales/proposals).',
    properties: paginationProps,
    handler: (client, args) =>
      client.get('/sales/proposals', args, {
        moduleKey: 'sales_crm',
        label: 'CRM proposals',
      }),
  }),

  // ==================== CONTACTS & CALL LOGS ====================
  getTool({
    name: 'echoleads_list_contacts',
    title: 'List Contacts',
    description: 'Fetch paginated contacts from EchoLeads (GET /contacts).',
    properties: {
      ...paginationProps,
      search: { type: 'string', description: 'Search by name, email, or phone' },
      status: { type: 'string', description: 'Filter by status (All, Active, Inactive)' },
      sortBy: { type: 'string', description: 'Sort column' },
      sortOrder: {
        type: 'string',
        enum: ['ASC', 'DESC', 'asc', 'desc'],
        description: 'Sort direction',
      },
    },
    handler: (client, args) =>
      client.get('/contacts', args, {
        moduleKey: 'contacts',
        label: 'contacts',
      }),
  }),

  getTool({
    name: 'echoleads_get_contact_by_id',
    title: 'Get Contact Details',
    description: 'Fetch a single contact by ID (GET /contacts/:id).',
    properties: {
      id: { type: ['string', 'number'], description: 'Contact ID' },
    },
    required: ['id'],
    handler: (client, args) =>
      client.get(`/contacts/${encodePathId(args.id)}`, {}, {
        moduleKey: 'contacts',
        label: 'contact details',
      }),
  }),

  getTool({
    name: 'echoleads_list_call_logs',
    title: 'List Call Logs',
    description:
      'Fetch call logs from EchoLeads (GET /call-logs). Respects call_logs/ai_agents module permissions.',
    properties: {
      ...paginationProps,
      search: { type: 'string', description: 'Search term' },
      campaign_id: { type: ['string', 'number'], description: 'Filter by campaign ID' },
      agent_id: { type: ['string', 'number'], description: 'Filter by agent ID' },
      status: { type: 'string', description: 'Filter by call status' },
      startDate: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'End date (YYYY-MM-DD)' },
    },
    handler: (client, args) =>
      client.get('/call-logs', args, {
        moduleKey: 'call_logs',
        label: 'call logs',
      }),
  }),
];

export const TOOL_MAP = new Map(TOOLS.map((tool) => [tool.name, tool]));
