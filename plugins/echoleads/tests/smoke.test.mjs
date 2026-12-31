import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_PATH = path.resolve(__dirname, '../server/index.mjs');

function startMockBackend() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');

      if (req.method === 'POST' && url.pathname === '/api/v1/auth/login') {
        assert.equal(req.headers.origin, 'http://localhost:3000');
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', () => {
          const body = JSON.parse(raw || '{}');
          if (body.email === 'user@echoleads.ai') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            return res.end(
              JSON.stringify({
                success: true,
                accessToken: 'mock-user-jwt',
                user: { id: 9, email: body.email, name: 'Regular User', role: 'user' },
              }),
            );
          }
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'refreshToken=mock-refresh-1; HttpOnly; Path=/api/v1/auth/refresh',
          });
          res.end(
            JSON.stringify({
              success: true,
              accessToken: 'mock-admin-jwt',
              accessTokenExpiresAt: Date.now() + 3600_000,
              user: {
                id: 1,
                email: body.email,
                name: 'Admin User',
                role: 'admin',
                permissions: {
                  ai_agents: true,
                  campaigns: true,
                  workflows: true,
                  sales_crm: true,
                  contacts: true,
                  whatsapp: true,
                },
              },
            }),
          );
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/agent-tables') {
        assert.equal(req.headers.authorization, 'mock-admin-jwt');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(
          JSON.stringify({
            success: true,
            data: [{ id: 10, agent_name: 'EchoLeads Demo Agent' }],
          }),
        );
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/campaigns') {
        assert.equal(req.headers.authorization, 'mock-admin-jwt');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(
          JSON.stringify({
            success: true,
            data: [{ id: 20, campaign_name: 'Q4 Outreach' }],
          }),
        );
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/call-workflow') {
        assert.equal(req.headers.authorization, 'mock-admin-jwt');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(
          JSON.stringify({
            success: true,
            data: [{ id: 30, title: 'Follow-up Flow' }],
          }),
        );
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/sales/leads') {
        assert.equal(req.headers.authorization, 'mock-admin-jwt');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(
          JSON.stringify({
            success: true,
            data: [{ id: 40, name: 'Acme Lead' }],
          }),
        );
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: `Not found: ${url.pathname}` }));
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://localhost:${addr.port}/api/v1` });
    });
  });
}

function createMcpClient(env) {
  const proc = spawn(process.execPath, [SERVER_PATH], {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const pending = new Map();
  let nextId = 1;

  const rl = readline.createInterface({ input: proc.stdout });
  rl.on('line', (line) => {
    const msg = JSON.parse(line);
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { resolve } = pending.get(msg.id);
      pending.delete(msg.id);
      resolve(msg);
    }
  });

  const request = (method, params = {}) =>
    new Promise((resolve) => {
      const id = nextId++;
      pending.set(id, { resolve });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  const close = () => {
    rl.close();
    proc.stdin.end();
    proc.kill();
  };

  return { request, close };
}

test('EchoLeads zero-dependency MCP stdio server smoke test', async () => {
  const { server, url } = await startMockBackend();
  const mcp = createMcpClient({
    ECHOLEADS_API_URL: url,
    ECHOLEADS_BACKEND_ORIGIN: 'http://localhost:3000',
    ECHOLEADS_TOKEN: '${user_config.auth_token}',
    ECHOLEADS_EMAIL: '${user_config.email}',
    ECHOLEADS_PASSWORD: '${user_config.password}',
  });

  try {
    // 1. Initialize
    const init = await mcp.request('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(init.result.serverInfo.name, 'echoleads');

    // 2. List tools and confirm all data tools are read-only
    const list = await mcp.request('tools/list');
    assert.equal(list.result.tools.length, 40);
    const readOnlyTools = list.result.tools.filter((t) => t.name !== 'echoleads_login');
    assert.equal(readOnlyTools.length, 39);
    for (const tool of readOnlyTools) {
      assert.equal(tool.annotations?.readOnlyHint, true, `${tool.name} must be readOnly`);
      assert.equal(tool.annotations?.destructiveHint, false, `${tool.name} must be non-destructive`);
    }

    // 3. Reject non-admin role on login
    const denied = await mcp.request('tools/call', {
      name: 'echoleads_login',
      arguments: { email: 'user@echoleads.ai', password: 'secret' },
    });
    assert.equal(denied.result.isError, true);
    assert.match(denied.result.content[0].text, /not permitted/i);

    // 4. Admin login succeeds
    const login = await mcp.request('tools/call', {
      name: 'echoleads_login',
      arguments: { email: 'admin@echoleads.ai', password: 'secret' },
    });
    assert.ok(!login.result.isError);
    const loginJson = JSON.parse(login.result.content[0].text);
    assert.equal(loginJson.success, true);
    assert.equal(loginJson.autoRefreshEnabled, true);

    // 5. Fetch agents, campaigns, workflows, and CRM leads (all with raw JWT)
    for (const [toolName, expected] of [
      ['echoleads_list_agents', 'EchoLeads Demo Agent'],
      ['echoleads_list_campaigns', 'Q4 Outreach'],
      ['echoleads_list_call_workflows', 'Follow-up Flow'],
      ['echoleads_list_leads', 'Acme Lead'],
    ]) {
      const res = await mcp.request('tools/call', { name: toolName, arguments: {} });
      assert.ok(!res.result.isError, `${toolName} failed: ${res.result.content[0].text}`);
      assert.match(res.result.content[0].text, new RegExp(expected));
    }
  } finally {
    mcp.close();
    server.close();
  }
});
