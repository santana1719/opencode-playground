import { randomUUID } from 'node:crypto';
import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
  type Router,
} from 'express';
import { readNodeHeaders, type AuthSessionReader } from '../auth-session.ts';
import { strategyByReason } from '../catalog.ts';
import {
  ConflictError,
  HttpError,
  InvalidOriginError,
  NotFoundError,
  UnauthenticatedError,
} from '../http-error.ts';
import {
  requireBody,
  validateEntryPatch,
  validateFeedback,
  validateGuestImport,
  validateReasonCode,
  validateTaskDescription,
  validateUuid,
} from '../personal-validation.ts';
import type { PersonalDataRepository } from '../types/personal-entries.ts';

export interface PersonalDataRouterOptions {
  repository: PersonalDataRepository;
  sessionReader: AuthSessionReader;
  trustedOrigins: string[];
}

interface AuthenticatedLocals {
  userId: string;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const IMPORT_WINDOW_MS = 60_000;
const IMPORT_REQUEST_LIMIT = 5;

function currentUserId(response: Response): string {
  const userId = (response.locals as Partial<AuthenticatedLocals>).userId;
  if (userId === undefined) throw new UnauthenticatedError();
  return userId;
}

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function asyncRoute(
  handler: (request: Request, response: Response) => Promise<void>,
): RequestHandler {
  return (request, response, next: NextFunction) => {
    void handler(request, response).catch(next);
  };
}

export function createPersonalDataRouter(options: PersonalDataRouterOptions): Router {
  const router = express.Router();
  // Per-process limit; use a shared limiter if deploying multiple instances.
  const importWindows = new Map<string, { expiresAt: number; count: number }>();
  let nextSweep = 0;
  const allowedOrigins = new Set(
    options.trustedOrigins
      .map(normalizeOrigin)
      .filter((origin): origin is string => origin !== null),
  );

  router.use((request, _response, next) => {
    if (SAFE_METHODS.has(request.method)) {
      next();
      return;
    }
    const origin = normalizeOrigin(request.get('origin') ?? '');
    if (origin === null || !allowedOrigins.has(origin)) {
      next(new InvalidOriginError());
      return;
    }
    next();
  });

  router.use((request, response, next) => {
    void (async () => {
      const session = await options.sessionReader.getSession(readNodeHeaders(request));
      if (session === null) throw new UnauthenticatedError();
      (response.locals as Partial<AuthenticatedLocals>).userId = session.user.id;
    })()
      .then(() => next())
      .catch(next);
  });

  router.post('/import', asyncRoute(async (request, response) => {
    const userId = currentUserId(response);
    const now = Date.now();
    if (now >= nextSweep) {
      for (const [id, window] of importWindows) {
        if (window.expiresAt <= now) importWindows.delete(id);
      }
      nextSweep = now + IMPORT_WINDOW_MS;
    }
    let window = importWindows.get(userId);
    if (!window || window.expiresAt <= now) {
      window = { expiresAt: now + IMPORT_WINDOW_MS, count: 0 };
      importWindows.set(userId, window);
    }
    if (window.count >= IMPORT_REQUEST_LIMIT) {
      response.set('Retry-After', String(Math.ceil((window.expiresAt - now) / 1000)));
      throw new HttpError(429, 'IMPORT_RATE_LIMITED', 'Too many guest import requests. Try again later.');
    }
    window.count++;
    const data = validateGuestImport(request.body);
    response.json(await options.repository.importGuestData(userId, data));
  }));

  router.get(
    '/entries',
    asyncRoute(async (_request, response) => {
      const data = await options.repository.findAll(currentUserId(response));
      response.json(data);
    }),
  );

  router.post(
    '/entries',
    asyncRoute(async (request, response) => {
      const body = requireBody(request.body);
      const taskDescription = validateTaskDescription(body.taskDescription);
      const procrastinationReason = validateReasonCode(body.procrastinationReason);
      const userId = currentUserId(response);
      const entry = {
        id: randomUUID(),
        taskDescription,
        procrastinationReason,
        recordedAt: new Date().toISOString(),
        ownerId: userId,
      };
      await options.repository.insertEntry(userId, entry);
      response.status(201).json({ entry });
    }),
  );

  router.get(
    '/entries/:entryId',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const entryId = validateUuid(request.params.entryId, 'entry');
      const entry = await options.repository.findEntry(userId, entryId);
      if (entry === null) throw new NotFoundError('Personal entry not found.');
      const strategyAttempt = await options.repository.findAttemptForEntry(userId, entryId);
      response.json({ entry, strategyAttempt });
    }),
  );

  router.patch(
    '/entries/:entryId',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const entryId = validateUuid(request.params.entryId, 'entry');
      const patch = validateEntryPatch(request.body);
      const existing = await options.repository.findEntry(userId, entryId);
      if (existing === null) throw new NotFoundError('Personal entry not found.');
      if (patch.procrastinationReason !== undefined && patch.procrastinationReason !== existing.procrastinationReason) {
        throw new ConflictError('The procrastination reason cannot be changed after entry creation.');
      }
      if (patch.taskDescription === undefined) {
        response.json({ entry: existing });
        return;
      }
      const entry = await options.repository.updateEntry(
        userId,
        entryId,
        patch.taskDescription,
      );
      if (entry === null) throw new NotFoundError('Personal entry not found.');
      response.json({ entry });
    }),
  );

  router.delete(
    '/entries/:entryId',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const entryId = validateUuid(request.params.entryId, 'entry');
      if (!(await options.repository.deleteEntry(userId, entryId))) {
        throw new NotFoundError('Personal entry not found.');
      }
      response.status(204).end();
    }),
  );

  router.post(
    '/entries/:entryId/attempts',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const entryId = validateUuid(request.params.entryId, 'entry');
      const entry = await options.repository.findEntry(userId, entryId);
      if (entry === null) throw new NotFoundError('Personal entry not found.');
      if ((await options.repository.findAttemptForEntry(userId, entryId)) !== null) {
        throw new ConflictError('A Strategy Attempt already exists for this entry.');
      }
      const attempt = {
        id: randomUUID(),
        entryId,
        strategyCode: strategyByReason[entry.procrastinationReason],
        feedback: null,
        feedbackRecordedAt: null,
      };
      if (!(await options.repository.insertAttempt(userId, attempt))) {
        throw new ConflictError('A Strategy Attempt already exists for this entry.');
      }
      response.status(201).json({ attempt });
    }),
  );

  router.get(
    '/attempts/:attemptId',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const attemptId = validateUuid(request.params.attemptId, 'attempt');
      const attempt = await options.repository.findAttempt(userId, attemptId);
      if (attempt === null) throw new NotFoundError('Strategy Attempt not found.');
      response.json({ attempt });
    }),
  );

  router.patch(
    '/attempts/:attemptId/feedback',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const attemptId = validateUuid(request.params.attemptId, 'attempt');
      const body = requireBody(request.body);
      const feedback = validateFeedback(body.feedback);
      const existing = await options.repository.findAttempt(userId, attemptId);
      if (existing === null) throw new NotFoundError('Strategy Attempt not found.');
      if (existing.feedback !== null) {
        throw new ConflictError('Strategy Feedback has already been recorded.');
      }
      const attempt = await options.repository.updateFeedback(
        userId,
        attemptId,
        feedback,
        new Date().toISOString(),
      );
      if (attempt === null) throw new ConflictError('Strategy Feedback has already been recorded.');
      response.json({ attempt });
    }),
  );

  router.delete(
    '/attempts/:attemptId',
    asyncRoute(async (request, response) => {
      const userId = currentUserId(response);
      const attemptId = validateUuid(request.params.attemptId, 'attempt');
      if (!(await options.repository.deleteAttempt(userId, attemptId))) {
        throw new NotFoundError('Strategy Attempt not found.');
      }
      response.status(204).end();
    }),
  );

  return router;
}
