import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Auth } from 'better-auth';
import { toNodeHandler } from 'better-auth/node';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { auth as defaultAuth } from './auth.ts';
import { createAuthSessionReader, type AuthSessionReader } from './auth-session.ts';
import {
  HttpError,
  PersonalDataUnavailableError,
  ValidationError,
} from './http-error.ts';
import { createDemoEntriesRouter } from './routes/demo-entries.ts';
import { createPersonalDataRouter } from './routes/personal-entries.ts';
import {
  createPgDemoEntriesRepository,
  type DemoEntriesRepository,
} from './repositories/demo-entries.ts';
import { createPgPersonalDataRepository } from './repositories/personal-entries.ts';
import type { PersonalDataRepository } from './types/personal-entries.ts';
import {
  DEMO_DATA_UNAVAILABLE_ERROR,
  INVALID_DEMO_DATA_QUERY_ERROR,
  InvalidDemoDataQueryError,
} from './types/demo-entries.ts';

interface PackageInfo {
  name: string;
  version: string;
}

// Read the name and version from apps/api/package.json.
// The relative URL works both from src/ (development) and dist/ (production build).
const packageInfo = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as PackageInfo;

type AuthHandler = Parameters<typeof toNodeHandler>[0];

export interface CreateAppOptions {
  demoRepository?: DemoEntriesRepository;
  personalRepository?: PersonalDataRepository;
  auth?: AuthHandler | Auth;
  sessionReader?: AuthSessionReader;
  trustedOrigins?: string[];
}

function isAuthInstance(value: AuthHandler | Auth | undefined): value is Auth {
  return typeof value === 'object' && value !== null && 'api' in value && 'options' in value;
}

function readTrustedOrigins(auth: Auth): string[] {
  const origins: string[] = [];
  if (typeof auth.options.baseURL === 'string') origins.push(auth.options.baseURL);
  const configured = auth.options.trustedOrigins;
  if (Array.isArray(configured)) {
    for (const value of configured) {
      if (typeof value === 'string') origins.push(value);
    }
  }
  return origins;
}

// The default repository is lazy: creating it does not read DATABASE_URL or open a
// connection, so importing the exported app in tests needs no database.
export function createApp(repository: DemoEntriesRepository): Express;
export function createApp(options?: CreateAppOptions): Express;
export function createApp(
  optionsOrRepository: DemoEntriesRepository | CreateAppOptions = {},
): Express {
  const options: CreateAppOptions =
    'findAll' in optionsOrRepository
      ? { demoRepository: optionsOrRepository }
      : optionsOrRepository;
  const repository = options.demoRepository ?? createPgDemoEntriesRepository();
  const auth = options.auth ?? defaultAuth;
  const target = express();

  // Render and the Vite proxy put the client address in forwarded headers.
  // Replace any client-supplied value before Better Auth reads it for rate limits.
  target.set('trust proxy', 1);
  target.use((request, _response, next) => {
    request.headers['x-client-ip'] = request.ip ?? '';
    next();
  });

  // Better Auth must see the raw request stream, so mount it before express.json().
  target.all('/api/auth/*splat', toNodeHandler(auth));

  target.use('/api/personal', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  // Parse JSON request bodies for the application's own API routes.
  target.use(express.json());

  target.get('/api/version', (_request, response) => {
    response.json({ name: packageInfo.name, version: packageInfo.version });
  });

  target.use('/api/demo/entries', createDemoEntriesRouter(repository));

  const sessionReader =
    options.sessionReader ?? (isAuthInstance(auth) ? createAuthSessionReader(auth) : undefined);
  if (sessionReader !== undefined) {
    target.use(
      '/api/personal',
      createPersonalDataRouter({
        repository: options.personalRepository ?? createPgPersonalDataRepository(),
        sessionReader,
        trustedOrigins: options.trustedOrigins ?? (isAuthInstance(auth) ? readTrustedOrigins(auth) : []),
      }),
    );
  }

  // The single error handler for the MVP API. Invalid Demo Data queries get the
  // exact 400 contract body; personal-data failures use their own 500 body.
  // No stack trace or raw error text is exposed.
  target.use((error: unknown, request: Request, response: Response, next: NextFunction) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    if (error instanceof HttpError) {
      response.status(error.status).json(error.body);
      return;
    }
    if (error instanceof InvalidDemoDataQueryError) {
      response.status(400).json(INVALID_DEMO_DATA_QUERY_ERROR);
      return;
    }
    if (/^\/api\/personal\/import\/?$/i.test(request.path) &&
      typeof error === 'object' && error !== null &&
      'type' in error && error.type === 'entity.too.large') {
      response.status(413).json(new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Personal data request is too large.').body);
      return;
    }
    if (
      error instanceof SyntaxError &&
      typeof (error as SyntaxError & { status?: unknown }).status === 'number' &&
      request.path.startsWith('/api/personal')
    ) {
      response.status(400).json(new ValidationError('Invalid request body.').body);
      return;
    }
    if (request.path.startsWith('/api/personal')) {
      response.status(500).json(new PersonalDataUnavailableError().body);
      return;
    }
    response.status(500).json(DEMO_DATA_UNAVAILABLE_ERROR);
  });

  return target;
}

// The Express app is exported so tests can call it without opening a network port.
export const app = createApp();

// Production: serve the built frontend (apps/web/dist) from Express, so the whole
// application runs as one service on one port. Unknown /api routes still return 404,
// every other GET request gets index.html (the React app decides what to show).
// In development Vite serves the frontend instead, so this is not used there.
export function serveFrontend(target: Express, distDir: string) {
  target.use(express.static(distDir));
  target.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api')) {
      next();
      return;
    }
    response.sendFile(path.join(distDir, 'index.html'));
  });
}

// Start the HTTP server only when this file is run directly
// (`npm run dev` / `npm start`), not when it is imported by tests.
if (import.meta.main) {
  // Hosting platforms usually pass the port in PORT. Locally API_PORT or 3001 is used.
  const port = Number(process.env.PORT) || Number(process.env.API_PORT) || 3001;

  // Serve the frontend only from the production build (`npm run build`, then `npm start`
  // runs dist/server.js). `npm run dev` runs src/server.ts and leaves the frontend to Vite.
  const runningBuild = path.basename(path.dirname(fileURLToPath(import.meta.url))) === 'dist';
  const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (runningBuild && existsSync(path.join(webDist, 'index.html'))) {
    serveFrontend(app, webDist);
    console.log(`Serving the frontend from ${webDist}`);
  }

  app.listen(port, (error) => {
    // Express 5 reports startup problems here, for example "port already in use".
    if (error) throw error;

    console.log(`API server listening on http://localhost:${port}`);
  });
}
