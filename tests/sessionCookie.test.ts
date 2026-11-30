import { afterEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Fastify from 'fastify';
import cookiePlugin from '@fastify/cookie';
import { DatabaseClient } from '../backend/database/DatabaseClient.js';
import { SessionManager } from '../backend/ai/SessionManager.js';
import { ChatManager } from '../backend/ai/ChatManager.js';
import { AIClient } from '../backend/ai/AIClient.js';
import { ChatHistoryManager } from '../backend/ai/ChatHistoryManager.js';
import { AITools } from '../backend/ai/AITools.js';
import { MemoryManager } from '../backend/ai/MemoryManager.js';
import { FileSystemManager } from '../backend/services/FileSystemManager.js';
import { registerRoutes } from '../backend/routes.js';
import {
  SESSION_COOKIE_MAX_AGE_SECONDS,
  getSessionCookieOptions,
  isWebSessionId,
  registerSessionHook,
} from '../backend/utils/sessionCookie.js';

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

async function createTestServer() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ronin-session-cookie-'));
  tempRoots.push(root);
  const manager = new FileSystemManager([root]);
  const db = new DatabaseClient(':memory:');
  await db.initialize();

  const sessionManager = new SessionManager(db);
  const chatManager = new ChatManager({
    aiClient: new AIClient(),
    historyManager: new ChatHistoryManager(db),
    sessionManager,
    tools: new AITools(manager),
    memoryManager: new MemoryManager(db),
    fsManager: manager,
  });

  const app = Fastify();
  await app.register(cookiePlugin);
  registerSessionHook(app, chatManager);
  await registerRoutes(app, chatManager, {} as never, {} as never, {} as never, manager);

  return { app, db, chatManager, sessionManager };
}

describe('session cookie and web session validation', () => {
  it('uses a 30-day Max-Age in seconds and validates web session IDs strictly', () => {
    expect(SESSION_COOKIE_MAX_AGE_SECONDS).toBe(2_592_000);
    expect(getSessionCookieOptions().maxAge).toBe(2_592_000);

    expect(isWebSessionId('session_abc-123_XYZ')).toBe(true);
    expect(isWebSessionId('global')).toBe(false);
    expect(isWebSessionId('task_42')).toBe(false);
    expect(isWebSessionId('telegram_123')).toBe(false);
    expect(isWebSessionId('session_')).toBe(false);
    expect(isWebSessionId('../session_abc')).toBe(false);
    expect(isWebSessionId(undefined)).toBe(false);
  });

  it('replaces a stale global session cookie with a valid web session and 30-day Max-Age', async () => {
    const { app, db, chatManager } = await createTestServer();
    try {
      const res = await app.inject({
        method: 'GET',
        url: '/api/sessions/current',
        cookies: { sessionId: 'global' },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json() as { sessionId: string };
      expect(isWebSessionId(body.sessionId)).toBe(true);
      expect(body.sessionId).not.toBe('global');

      const setCookie = String(res.headers['set-cookie']);
      expect(setCookie).toContain(`sessionId=${body.sessionId}`);
      expect(setCookie).toContain('Max-Age=2592000');

      const folder = await chatManager.ensureWorkspaceFolder(body.sessionId);
      expect(folder).toBe(body.sessionId);
    } finally {
      await app.close();
      db.close();
    }
  });

  it('rejects switching to or deleting global/non-web sessions and sets 30-day Max-Age on create/switch', async () => {
    const { app, db, sessionManager, chatManager } = await createTestServer();
    try {
      await sessionManager.createSession('task_99');

      const switchGlobal = await app.inject({
        method: 'POST',
        url: '/api/sessions/switch',
        payload: { sessionId: 'global' },
      });
      expect(switchGlobal.statusCode).toBe(400);

      const switchTask = await app.inject({
        method: 'POST',
        url: '/api/sessions/switch',
        payload: { sessionId: 'task_99' },
      });
      expect(switchTask.statusCode).toBe(400);

      const deleteGlobal = await app.inject({
        method: 'DELETE',
        url: '/api/sessions/global',
      });
      expect(deleteGlobal.statusCode).toBe(400);
      expect(await sessionManager.getSession('global')).not.toBeNull();
      await expect(chatManager.deleteSession('global')).rejects.toThrow(/global system session/i);

      const created = await app.inject({
        method: 'POST',
        url: '/api/sessions/create',
        payload: {},
      });
      expect(created.statusCode).toBe(200);
      const createdBody = created.json() as { sessionId: string };
      expect(isWebSessionId(createdBody.sessionId)).toBe(true);
      expect(String(created.headers['set-cookie'])).toContain('Max-Age=2592000');

      const switched = await app.inject({
        method: 'POST',
        url: '/api/sessions/switch',
        payload: { sessionId: createdBody.sessionId },
      });
      expect(switched.statusCode).toBe(200);
      expect(String(switched.headers['set-cookie'])).toContain('Max-Age=2592000');
    } finally {
      await app.close();
      db.close();
    }
  });
});

