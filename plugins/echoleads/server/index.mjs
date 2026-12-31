#!/usr/bin/env node
/**
 * Zero-dependency MCP (Model Context Protocol) stdio server for EchoLeads.
 *
 * Implements JSON-RPC 2.0 over newline-delimited stdin/stdout:
 *   - initialize
 *   - notifications/initialized
 *   - ping
 *   - tools/list
 *   - tools/call
 *
 * All diagnostics go to stderr so stdout carries only valid JSON-RPC frames.
 */

import readline from 'node:readline';
import { EchoLeadsClient } from './client.mjs';
import { TOOLS, TOOL_MAP } from './tools.mjs';

const SERVER_INFO = {
  name: 'echoleads',
  version: '1.0.1',
};

const SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
];

const MAX_OUTPUT_CHARS = 120_000;

const client = new EchoLeadsClient(process.env);

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  send({ jsonrpc: '2.0', id, error: err });
}

function formatToolResult(value) {
  let text =
    typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  if (text.length > MAX_OUTPUT_CHARS) {
    text =
      `${text.slice(0, MAX_OUTPUT_CHARS)}\n\n` +
      `... [Truncated at ${MAX_OUTPUT_CHARS} characters. Use page/limit or filter parameters to narrow results.]`;
  }
  return {
    content: [{ type: 'text', text }],
  };
}

async function handleRequest(msg) {
  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined || id === null) {
    return;
  }

  try {
    switch (method) {
      case 'initialize': {
        const requestedVersion = params?.protocolVersion;
        const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(
          requestedVersion,
        )
          ? requestedVersion
          : SUPPORTED_PROTOCOL_VERSIONS[0];

        sendResult(id, {
          protocolVersion,
          capabilities: {
            tools: {
              listChanged: false,
            },
          },
          serverInfo: SERVER_INFO,
        });
        return;
      }

      case 'ping': {
        sendResult(id, {});
        return;
      }

      case 'tools/list': {
        sendResult(id, {
          tools: TOOLS.map(
            ({ name, title, description, inputSchema, annotations }) => ({
              name,
              ...(title ? { title } : {}),
              description,
              inputSchema,
              ...(annotations ? { annotations } : {}),
            }),
          ),
        });
        return;
      }

      case 'tools/call': {
        const toolName = params?.name;
        const toolArgs =
          params?.arguments && typeof params.arguments === 'object'
            ? params.arguments
            : {};

        const tool = TOOL_MAP.get(toolName);
        if (!tool) {
          sendError(id, -32602, `Unknown tool: ${toolName}`);
          return;
        }

        try {
          const data = await tool.handler(client, toolArgs);
          sendResult(id, formatToolResult(data));
        } catch (err) {
          sendResult(id, {
            content: [
              {
                type: 'text',
                text: `Error calling ${toolName}: ${err?.message || String(err)}`,
              },
            ],
            isError: true,
          });
        }
        return;
      }

      default: {
        sendError(id, -32601, `Method not found: ${method}`);
        return;
      }
    }
  } catch (err) {
    sendError(id, -32603, err?.message || 'Internal server error');
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch (err) {
    sendError(null, -32700, `Parse error: ${err.message}`);
    return;
  }

  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') {
    sendError(msg?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 request');
    return;
  }

  void handleRequest(msg);
});

rl.on('close', () => {
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  process.stderr.write(`[echoleads-mcp] unhandledRejection: ${reason}\n`);
});
