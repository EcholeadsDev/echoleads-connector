/**
 * Zero-dependency EchoLeads HTTP API client.
 *
 * Matches dashboard-backend auth rules without changing backend or frontend code:
 *   1. `dashboard-backend/middleware/auth.js` verifies `req.headers.authorization`
 *      directly with `jwt.verify(...)` — NO "Bearer " prefix.
 *   2. `POST /api/v1/auth/login` uses `platformCheckMiddleware`, which requires an
 *      allowed `Origin` header (http://localhost:3000, https://uat.echoleads.ai,
 *      or https://dashboard.echoleads.ai).
 *   3. `POST /api/v1/auth/refresh` rotates the `refreshToken` HttpOnly cookie and
 *      issues a new 1-hour `accessToken`.
 */

const DEFAULT_API_BASE_URL = 'http://localhost:5010/api/v1';
const DEFAULT_ALLOWED_ROLES = ['super_admin', 'admin', 'subadmin'];
const DEFAULT_TIMEOUT_MS = 30_000;

function cleanConfigValue(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  // Ignore unresolved template placeholders like "${user_config.auth_token}"
  if (/^\$\{user_config\.[^}]+\}$/.test(trimmed)) return '';
  return trimmed;
}

function normalizeToken(raw) {
  const cleaned = cleanConfigValue(raw);
  if (!cleaned) return '';
  return cleaned.replace(/^Bearer\s+/i, '').trim();
}

function normalizeBaseUrl(raw) {
  let cleaned = cleanConfigValue(raw) || DEFAULT_API_BASE_URL;
  cleaned = cleaned.replace(/\/+$/, '');
  if (!/\/api\/v1$/i.test(cleaned)) {
    cleaned = `${cleaned}/api/v1`;
  }
  return cleaned;
}

function inferBackendOrigin(apiBaseUrl, explicitOrigin) {
  const cleaned = cleanConfigValue(explicitOrigin);
  if (cleaned) return cleaned.replace(/\/+$/, '');
  const lower = apiBaseUrl.toLowerCase();
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) {
    return 'http://localhost:3000';
  }
  if (lower.includes('uat')) {
    return 'https://uat.echoleads.ai';
  }
  return 'https://dashboard.echoleads.ai';
}

function parseAllowedRoles(raw) {
  const cleaned = cleanConfigValue(raw);
  if (!cleaned) return [...DEFAULT_ALLOWED_ROLES];
  const parsed = cleaned
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : [...DEFAULT_ALLOWED_ROLES];
}

function getSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function extractCookieValue(setCookies, name) {
  const prefix = `${name}=`;
  for (const header of setCookies) {
    const firstPart = String(header || '').split(';')[0].trim();
    if (firstPart.startsWith(prefix)) {
      return firstPart.slice(prefix.length);
    }
  }
  return null;
}

export function encodePathId(value) {
  const str = String(value ?? '').trim();
  if (
    !str ||
    str.includes('/') ||
    str.includes('\\') ||
    str === '.' ||
    str === '..'
  ) {
    throw new Error(`Invalid resource identifier: ${str}`);
  }
  return encodeURIComponent(str);
}

export class EchoLeadsClient {
  constructor(env = process.env) {
    this.baseUrl = normalizeBaseUrl(env.ECHOLEADS_API_URL);
    this.backendOrigin = inferBackendOrigin(
      this.baseUrl,
      env.ECHOLEADS_BACKEND_ORIGIN,
    );
    this.token = normalizeToken(env.ECHOLEADS_TOKEN);
    this.tokenExpiresAt = 0;
    this.refreshToken = null;
    this.loginTrackerCookie = null;
    this.email = cleanConfigValue(env.ECHOLEADS_EMAIL);
    this.password = cleanConfigValue(env.ECHOLEADS_PASSWORD);
    this.allowedRoles = parseAllowedRoles(env.ECHOLEADS_ALLOWED_ROLES);
    this.user = null;
    this.timeoutMs =
      Number(env.ECHOLEADS_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
    this._loginPromise = null;
    this._refreshPromise = null;
    this._profilePromise = null;
  }

  hasCredentials() {
    return Boolean(this.token || (this.email && this.password));
  }

  getRole() {
    return String(this.user?.role ?? '').trim().toLowerCase();
  }

  isAdmin() {
    const role = this.getRole();
    return role === 'admin' || role === 'super_admin';
  }

  isAllowedRole() {
    const role = this.getRole();
    if (!role) return false;
    return this.allowedRoles.includes(role);
  }

  hasModulePermission(moduleKey) {
    if (!this.user) return false;
    if (this.isAdmin()) return true;
    if (moduleKey === 'dashboard') return true;
    if (this.getRole() === 'subadmin') {
      const key = moduleKey === 'call_logs' ? 'ai_agents' : moduleKey;
      return Boolean(this.user.permissions?.[key]);
    }
    return false;
  }

  describeAccessScope() {
    const role = this.getRole();
    if (role === 'super_admin') {
      return 'Global access across all workspaces (super_admin)';
    }
    if (role === 'admin') {
      return 'Full workspace access (admin)';
    }
    if (role === 'subadmin') {
      const perms = this.user?.permissions || {};
      const modules = [
        'ai_agents',
        'campaigns',
        'workflows',
        'contacts',
        'whatsapp',
        'sales_crm',
        'lead_magnet_agents',
        'phone_numbers',
        'email',
        'human_control',
      ].filter((k) => Boolean(perms[k]));
      return `Workspace subadmin access (modules: ${modules.join(', ') || 'dashboard'})`;
    }
    return `Role: ${role || 'unknown'}`;
  }

  async login(email, password, captchaAnswer) {
    const loginEmail = cleanConfigValue(email) || this.email;
    const loginPassword = cleanConfigValue(password) || this.password;

    if (!loginEmail || !loginPassword) {
      throw new Error(
        'Missing credentials. Call `echoleads_login` with email/password, or configure `auth_token` (or `email` + `password`) in plugin settings.',
      );
    }

    const body = { email: loginEmail, password: loginPassword };
    if (captchaAnswer) {
      body.captchaAnswer = String(captchaAnswer).trim();
    }

    const extraHeaders = {};
    if (this.loginTrackerCookie) {
      extraHeaders.Cookie = `login_tracker=${this.loginTrackerCookie}`;
    }

    const { data, setCookies } = await this._rawFetch('/auth/login', {
      method: 'POST',
      body,
      skipAuth: true,
      extraHeaders,
    });

    const tracker = extractCookieValue(setCookies, 'login_tracker');
    if (tracker) this.loginTrackerCookie = tracker;

    if (!data?.accessToken) {
      const err = new Error(
        data?.message || 'Login succeeded without returning an access token.',
      );
      err.response = data;
      throw err;
    }

    const user = data.user || null;
    const role = String(user?.role ?? '').trim().toLowerCase();
    if (role && !this.allowedRoles.includes(role)) {
      throw new Error(
        `Access denied: role '${role}' is not permitted by ECHOLEADS_ALLOWED_ROLES (${this.allowedRoles.join(', ')}).`,
      );
    }

    this.token = normalizeToken(data.accessToken);
    this.tokenExpiresAt =
      Number(data.accessTokenExpiresAt) || Date.now() + 55 * 60 * 1000;
    this.refreshToken = extractCookieValue(setCookies, 'refreshToken') || null;
    this.email = loginEmail;
    this.user = user;

    return {
      success: true,
      user: this.user
        ? {
            id: this.user.id,
            name: this.user.name,
            email: this.user.email,
            role: this.user.role,
          }
        : null,
      access_scope: this.describeAccessScope(),
      tokenStored: true,
      autoRefreshEnabled: Boolean(this.refreshToken),
    };
  }

  async refreshAccessToken() {
    if (!this.refreshToken) {
      if (this.email && this.password) {
        await this.login(this.email, this.password);
        return this.token;
      }
      throw new Error(
        'EchoLeads session expired and no refresh token is available. Call `echoleads_login` again.',
      );
    }

    if (!this._refreshPromise) {
      this._refreshPromise = (async () => {
        const { data, setCookies } = await this._rawFetch('/auth/refresh', {
          method: 'POST',
          skipAuth: true,
          extraHeaders: { Cookie: `refreshToken=${this.refreshToken}` },
        });
        if (!data?.accessToken) {
          throw new Error(
            data?.message || 'Failed to refresh EchoLeads access token.',
          );
        }
        this.token = normalizeToken(data.accessToken);
        this.tokenExpiresAt =
          Number(data.accessTokenExpiresAt) || Date.now() + 55 * 60 * 1000;
        const rotated = extractCookieValue(setCookies, 'refreshToken');
        if (rotated) this.refreshToken = rotated;
        return this.token;
      })().finally(() => {
        this._refreshPromise = null;
      });
    }

    return this._refreshPromise;
  }

  async ensureToken() {
    if (this.token) {
      if (
        this.tokenExpiresAt > 0 &&
        Date.now() > this.tokenExpiresAt - 60_000 &&
        (this.refreshToken || (this.email && this.password))
      ) {
        return this.refreshAccessToken();
      }
      return this.token;
    }
    if (!this.email || !this.password) {
      throw new Error(
        'Not authenticated with EchoLeads. Call `echoleads_login` with email/password or configure `auth_token` (or `email` + `password`) in plugin settings.',
      );
    }
    if (!this._loginPromise) {
      this._loginPromise = this.login(this.email, this.password).finally(() => {
        this._loginPromise = null;
      });
    }
    await this._loginPromise;
    return this.token;
  }

  async ensureUserProfile() {
    await this.ensureToken();
    if (this.user?.role) return this.user;
    if (!this._profilePromise) {
      this._profilePromise = this._rawFetch('/profile', { method: 'GET' })
        .then(({ data }) => {
          const user = data?.user || data?.data || data;
          if (user && typeof user === 'object' && user.role) {
            this.user = user;
          }
          return this.user;
        })
        .finally(() => {
          this._profilePromise = null;
        });
    }
    return this._profilePromise;
  }

  async assertPermission({ adminOnly = false, moduleKey = null, label = 'this resource' } = {}) {
    await this.ensureUserProfile();
    if (this.user?.role && !this.isAllowedRole()) {
      throw new Error(
        `Forbidden: role '${this.getRole()}' is not permitted to access EchoLeads connector. Allowed roles: ${this.allowedRoles.join(', ')}.`,
      );
    }
    if (adminOnly && !this.isAdmin()) {
      throw new Error(
        `Forbidden: admin or super_admin role is required to access ${label} (current role: '${this.getRole() || 'unknown'}').`,
      );
    }
    if (moduleKey && !this.hasModulePermission(moduleKey)) {
      throw new Error(
        `Forbidden: missing '${moduleKey}' module permission to access ${label} (current role: '${this.getRole() || 'unknown'}').`,
      );
    }
  }

  buildQueryString(query) {
    if (!query || typeof query !== 'object') return '';
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) {
      if (val === undefined || val === null || val === '') continue;
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item !== undefined && item !== null && item !== '') {
            params.append(key, String(item));
          }
        }
      } else {
        params.append(key, String(val));
      }
    }
    const str = params.toString();
    return str ? `?${str}` : '';
  }

  async get(path, query, options = {}) {
    const { adminOnly = false, moduleKey = null, label = path } = options;
    await this.assertPermission({ adminOnly, moduleKey, label });

    const pathWithQuery = `${path}${this.buildQueryString(query)}`;
    try {
      const { data } = await this._rawFetch(pathWithQuery, { method: 'GET' });
      return data;
    } catch (err) {
      if (err.status === 401 && (this.refreshToken || (this.email && this.password))) {
        await this.refreshAccessToken();
        const { data } = await this._rawFetch(pathWithQuery, { method: 'GET' });
        return data;
      }
      if (err.status === 403 && adminOnly) {
        throw new Error(
          `Forbidden (403) calling GET ${path}. Admin or super_admin permission is required. Backend message: ${err.message}`,
        );
      }
      throw err;
    }
  }

  async _rawFetch(
    pathWithQuery,
    { method = 'GET', body, skipAuth = false, extraHeaders = {} } = {},
  ) {
    const headers = {
      Accept: 'application/json',
      Origin: this.backendOrigin,
      ...extraHeaders,
    };

    if (!skipAuth) {
      const token = await this.ensureToken();
      // Raw JWT without "Bearer " prefix (required by dashboard-backend/middleware/auth.js)
      headers.Authorization = token;
    }

    const init = {
      method,
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
    };

    if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    const url = `${this.baseUrl}${pathWithQuery}`;
    let response;
    try {
      response = await fetch(url, init);
    } catch (cause) {
      throw new Error(
        `Network error reaching EchoLeads API (${url}): ${cause?.message || String(cause)}`,
      );
    }

    const setCookies = getSetCookies(response.headers);
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      const msg =
        data?.message ||
        data?.error ||
        (typeof data?.raw === 'string' ? data.raw.slice(0, 300) : '') ||
        `HTTP ${response.status}`;
      const error = new Error(msg);
      error.status = response.status;
      error.response = data;
      error.setCookies = setCookies;
      // Preserve login_tracker cookie on failed login attempts so captcha verification works
      if (pathWithQuery === '/auth/login') {
        const tracker = extractCookieValue(setCookies, 'login_tracker');
        if (tracker) this.loginTrackerCookie = tracker;
      }
      throw error;
    }

    return { data, setCookies };
  }
}
