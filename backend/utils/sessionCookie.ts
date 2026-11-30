import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import type { CookieSerializeOptions } from '@fastify/cookie';
import { config } from '../config.js';
import type { ChatManager } from '../ai/ChatManager.js';

/** 30 days in seconds (`@fastify/cookie` maxAge follows RFC 6265 Max-Age in seconds). */
export const SESSION_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const WEB_SESSION_ID_PATTERN = /^session_[a-z0-9_-]+$/i;

export function isWebSessionId(sessionId: unknown): sessionId is string {
  return typeof sessionId === 'string' && WEB_SESSION_ID_PATTERN.test(sessionId);
}

export function getSessionCookieOptions(): CookieSerializeOptions {
  return {
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: 'lax',
    secure: config.ENV === 'production',
  };
}

export function registerSessionHook(app: FastifyInstance, chatManager: ChatManager): void {
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/assets') || request.url.includes('.')) return;

    const cookieSessionId = request.cookies.sessionId;
    const candidateSessionId = isWebSessionId(cookieSessionId) ? cookieSessionId : undefined;
    const existingSession = candidateSessionId ? await chatManager.getSession(candidateSessionId) : null;

    if (existingSession && candidateSessionId) {
      request.sessionId = candidateSessionId;
      return;
    }

    const lastSession = await chatManager.getLastSession();
    let resolvedSessionId: string;
    if (lastSession && isWebSessionId(lastSession.id)) {
      resolvedSessionId = lastSession.id;
    } else {
      resolvedSessionId = 'session_' + crypto.randomUUID();
      await chatManager.createSession(resolvedSessionId);
    }

    reply.setCookie('sessionId', resolvedSessionId, getSessionCookieOptions());
    request.sessionId = resolvedSessionId;
  });
}

