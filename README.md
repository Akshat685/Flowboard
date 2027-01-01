# Flowboard: JavaScript MERN application and guide

Flowboard uses MongoDB, Express, React, and Node.js. Application source, shared validation, configuration, and tests are plain JavaScript; React components use JSX. The existing feature/module organization and npm workspaces remain in place. All code below is generated from the working files.

Your private Atlas connection remains in `server/.env`. Existing local records were not copied, as requested. The separate older `../project/` application and retained local database are outside this change.

Start with [architecture and diagrams](docs/architecture.md), [installation and deployment](docs/deployment.md), [testing instructions](docs/testing.md), and the [end-to-end audit report](docs/audit-report.md).

## 1. Project overview

A Flowboard is a Kanban task manager: boards contain workflow columns, and columns contain task cards. This app supports accounts, private boards, full column/card CRUD, card metadata, drag-and-drop, and live updates between the owner's sessions.

React sends requests to `/api` through Vite on port 5173. Express listens on port 4001 and talks to MongoDB using Mongoose. Socket.IO sends account-scoped notifications; clients reload the authoritative data through REST. MongoDB credentials never reach the browser.

The older application in `../project/` contains additional workspace, sprint, comment, and role features. Those are not implemented by this core Flowboard app and are not silently removed from the older project.

## 2. Folder structure

```text
flowboard-mern/
  client/
    public/                 favicon.ico, robots.txt
    src/
      components/           common forms, application layout, UI extension directory
      features/
        auth/               auth.api.js, hooks, index.js
        boards/             boards.api.js, hooks, card forms, Kanban, index.js
      pages/                auth, boards, board details and missing-page views
      routes/               ProtectedRoute.jsx, index.jsx
      services/http.js      Fetch transport and API errors
      store/index.jsx       Context provider composition
      styles/global.css
      utils/errors.js
      App.jsx
      main.jsx
    tests/                  app, card creation, resilience, live sync and setup
    .env                    private client configuration
    .env.example
    index.html
    package.json
    vite.config.js
  server/
    src/
      modules/
        auth/               routes, controller, service, validation
        boards/             routes, controller, service, model, validation
        users/              model and public-user projection
      config/               db.js, env.js, environment.schema.js
      middleware/           auth, errors, authentication rate limiting
      errors/AppError.js
      routes/index.js
      app.js
      server.js
    scripts/dev.mjs
    tests/                  api.test.js, deployment.test.js
    .env                    private database and session configuration
    .env.example
    package.json
  shared/
    constants/              card priorities
    schemas/                auth, board, column, card, move and version validation
    tests/auth.test.js
    package.json
  scripts/                  setup, source checks, guide generation, isolated smoke server
  docs/                     architecture, deployment, testing, audit, guide and migration map
  .github/workflows/ci.yml
  eslint.config.js
  .prettierrc
  .prettierignore
  .gitignore
  package.json
  package-lock.json
  README.md
```

Dependencies, client build output, private environment files, and `.local/` are ignored by Git. Empty extension directories are reserved for future functionality. There are no invented products/orders modules or separate card collections.

See [the file migration map](docs/refactor-map.md) for how the files were reorganized.

## 3. Stack and workspaces

- **MongoDB:** durable users and boards collections. Columns and cards stay embedded in their board, preserving atomic moves and array order.
- **Mongoose:** schema validation, timestamps, ownership references, indexes, and optimistic concurrency.
- **Express and Node.js:** REST routing, request validation, authentication, persistence, and live notifications. The server runs directly from JavaScript source.
- **React, React Router, Context:** views, protected pages, session restoration, and board state.
- **Fetch:** JSON transport with cookies, request-protection headers, and readable errors.
- **Zod:** shared runtime validation; it remains necessary in JavaScript.
- **bcryptjs and jsonwebtoken:** password hashing and signed session cookies.
- **Socket.IO:** private live updates and logout disconnections.
- **@hello-pangea/dnd:** card drag-and-drop, with a keyboard-accessible Move to alternative.
- **Vite, Vitest, Testing Library, Node test runner, ESLint, Prettier:** development, build, verification, and formatting.

Install once at the repository root. The workspaces link `@flowboard/shared` directly to its JavaScript schemas/constants. There is no server/shared compilation step. Client `@/` and `@shared` aliases are configured in Vite; Node modules use native ESM imports with explicit file extensions.

### File: `package.json`

```json
{
  "name": "flowboard-mern",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "workspaces": [
    "client",
    "server",
    "shared"
  ],
  "engines": {
    "node": ">=22.12.0"
  },
  "scripts": {
    "smoke": "npm run build && node scripts/smoke.mjs",
    "setup": "node scripts/setup.mjs",
    "dev": "concurrently -k -n API,WEB \"npm run dev -w server\" \"npm run dev -w client\"",
    "build": "npm run build -w client",
    "start": "npm run start -w server",
    "test": "npm run test -w shared && npm run test -w server && npm run test -w client",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "check": "node scripts/check.mjs",
    "guide": "node scripts/build-guide.mjs"
  },
  "devDependencies": {
    "@eslint/js": "^9.39.0",
    "concurrently": "^9.2.1",
    "eslint": "^9.39.0",
    "globals": "^16.4.0",
    "prettier": "^3.6.2",
    "eslint-plugin-react": "^7.37.5"
  }
}
```

### File: `client/package.json`

```json
{
  "name": "@flowboard/client",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1",
    "test": "vitest run"
  },
  "dependencies": {
    "@flowboard/shared": "*",
    "@hello-pangea/dnd": "^18.0.1",
    "@vitejs/plugin-react": "^6.1.1",
    "gsap": "^3.15.1",
    "lucide-react": "^1.94.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "react-router-dom": "^7.9.4",
    "socket.io-client": "^4.8.1",
    "three": "^0.187.0",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.9.1",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "jsdom": "^27.0.1",
    "vitest": "^4.0.0"
  }
}
```

### File: `server/package.json`

```json
{
  "name": "@flowboard/server",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "node scripts/dev.mjs",
    "start": "node src/server.js",
    "test": "node --test --test-concurrency=1 tests/*.test.js"
  },
  "dependencies": {
    "@flowboard/shared": "1.0.0",
    "bcryptjs": "^3.0.2",
    "compression": "^1.8.2",
    "cookie-parser": "^1.4.7",
    "cors": "^2.8.5",
    "dotenv": "^17.2.3",
    "express": "^5.1.0",
    "express-rate-limit": "^8.1.0",
    "helmet": "^8.1.0",
    "hpp": "^0.2.3",
    "jsonwebtoken": "^9.0.2",
    "mongoose": "^9.0.0",
    "morgan": "^1.12.1",
    "socket.io": "^4.8.1",
    "zod": "^4.1.12"
  },
  "devDependencies": {
    "mongodb-memory-server": "^10.2.3",
    "socket.io-client": "^4.8.1",
    "supertest": "^7.1.4"
  }
}
```

### File: `shared/package.json`

```json
{
  "name": "@flowboard/shared",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./schemas": "./schemas/index.js",
    "./constants": "./constants/index.js"
  },
  "scripts": {
    "test": "node --test tests/*.test.js"
  },
  "dependencies": {
    "zod": "^4.1.12"
  }
}
```

## 4. Backend setup and middleware

After `npm ci` and `npm run setup`, set the server environment and run `npm run dev`. Startup connects to MongoDB and initializes indexes before listening. Shutdown closes live connections and the database connection.

Middleware applies Helmet, the exact allowed browser origin, JSON size limits, cookies, and write-request protection. Writes must send JSON and `X-Flowboard-Request: 1`. The cookie policy is HttpOnly/SameSite=Lax, with Secure cookies under HTTPS in production.

### File: `server/src/config/env.js`

```javascript
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { environmentSchema } from './environment.schema.js';
// Load the private environment relative to this source file.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
const env = environmentSchema.parse(process.env);
export const config = {
  ...env,
  serveClient:
    env.SERVE_CLIENT === undefined
      ? env.NODE_ENV === 'production' && process.env.VERCEL !== '1'
      : env.SERVE_CLIENT === 'true',
  cookieName: env.NODE_ENV === 'production' ? '__Host-flowboard' : 'flowboard',
  tokenSeconds: 3600,
};
```

### File: `server/src/config/environment.schema.js`

```javascript
import { isIP } from 'node:net';
import { z } from 'zod';

function trustedAddress(value) {
  if (value === 'loopback') return true;
  const [address, bits, extra] = value.split('/');
  const family = isIP(address);
  return (
    Boolean(family) &&
    extra === undefined &&
    (bits === undefined || (/^\d+$/.test(bits) && Number(bits) <= (family === 4 ? 32 : 128)))
  );
}

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4001),
    HOST: z.string().min(1).default('127.0.0.1'),
    MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
    CLIENT_ORIGIN: z
      .string()
      .url()
      .refine((value) => {
        if (!URL.canParse(value)) return false;
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
      }, 'Use an HTTP(S) origin only, without a path or trailing slash'),
    JWT_SECRET: z
      .string()
      .min(48)
      .refine((value) => !value.startsWith('REPLACE_'), 'Run npm run setup'),
    TRUST_PROXY: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .refine(
        (values) => values.every(trustedAddress),
        'Use trusted proxy IP addresses, CIDRs, or loopback; never true or a hop count',
      ),
    SERVE_CLIENT: z.enum(['true', 'false']).optional(),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.CLIENT_ORIGIN.startsWith('https://'), {
    path: ['CLIENT_ORIGIN'],
    message: 'Production requires HTTPS for secure session cookies',
  });
```

### File: `server/src/config/db.js`

```javascript
import mongoose from 'mongoose';
import { config } from './env.js';
import { logger } from '../utils/logger.js';
import { User } from '../modules/users/users.model.js';
import { Board } from '../modules/boards/boards.model.js';

let connecting;
let listenersBound = false;
let indexesReady = false;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  if (connecting) {
    await connecting;
    if (mongoose.connection.readyState === 1) return;
  }
  connecting = (async () => {
    mongoose.set('maxTimeMS', 5000);
    if (!listenersBound) {
      listenersBound = true;
      mongoose.connection.on('connected', () => {
        logger.info('MongoDB connected');
      });
      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
      });
      mongoose.connection.on('reconnected', () => {
        logger.info('MongoDB reconnected');
      });
      mongoose.connection.on('error', (error) => {
        logger.error('MongoDB connection error', { message: error.message });
      });
    }
    const serverless = process.env.VERCEL === '1';
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(config.MONGODB_URI, {
        serverSelectionTimeoutMS: serverless ? 8000 : 5000,
        socketTimeoutMS: 10000,
        bufferCommands: false,
        maxPoolSize: serverless ? 5 : 10,
      });
    } else {
      await mongoose.connection.asPromise();
    }
    if (mongoose.connection.readyState !== 1) {
      throw new Error('MongoDB disconnected');
    }
    // Re-running Model.init() after a drop/reconnect tries to createCollection
    // while the native client is still coming up.
    if (!indexesReady) {
      await Promise.all([User.init(), Board.init()]);
      indexesReady = true;
    }
  })();
  try {
    await connecting;
  } catch (error) {
    connecting = undefined;
    throw error;
  }
  connecting = undefined;
}

export async function disconnectDatabase() {
  connecting = undefined;
  await mongoose.disconnect();
}
```

### File: `server/src/app.js`

```javascript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import hpp from 'hpp';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { config } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { authenticate } from './middleware/auth.middleware.js';
import { AppError } from './errors/AppError.js';
import { errorHandler } from './middleware/error.middleware.js';
import { requestId } from './middleware/requestId.middleware.js';
import { apiRoutes } from './routes/index.js';
import { mountClient } from './middleware/client.middleware.js';

/**
 * Recursively strip keys starting with $ or containing . from an object.
 * Prevents NoSQL injection via req.body (Express 5 compatible — does not touch req.query).
 */
function sanitize(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sanitize);
  const clean = {};
  for (const [key, val] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.')) continue;
    clean[key] = sanitize(val);
  }
  return clean;
}

function vercelOrigins() {
  return [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter(Boolean)
    .map((value) =>
      value.startsWith('http://') || value.startsWith('https://')
        ? new URL(value).origin
        : `https://${value}`,
    );
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  return origin === config.CLIENT_ORIGIN || vercelOrigins().includes(origin);
}

function corsOrigin(origin, callback) {
  callback(null, isAllowedOrigin(origin));
}

export function createApplication() {
  const app = express();
  // Vercel terminates TLS one hop in front of the function.
  app.set(
    'trust proxy',
    process.env.VERCEL === '1' ? 1 : config.TRUST_PROXY.length ? config.TRUST_PROXY : false,
  );
  const server = createServer(app);

  const onVercel = process.env.VERCEL === '1';
  const io = new Server(server, {
    cors: { origin: corsOrigin, credentials: true },
    // Vercel pins a WebSocket to one function instance. HTTP polling jumps
    // instances and never completes Engine.IO's handshake.
    transports: onVercel ? ['websocket'] : ['polling', 'websocket'],
    allowUpgrades: !onVercel,
    allowRequest: (req, done) => done(null, isAllowedOrigin(req.headers.origin)),
  });

  io.use(async (socket, next) => {
    try {
      await connectDatabase();
      // Cookie-parser only reads headers and writes cookie fields in this handshake.
      const request = socket.request;
      cookieParser()(request, {}, () => {});
      socket.data.session = await authenticate(request.cookies[config.cookieName]);
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });

  io.on('connection', async (socket) => {
    const { user, expiresAt } = socket.data.session;
    // Revocation covers pending verification; this room receives no board data.
    await socket.join(`session:${user._id}`);
    try {
      await authenticate(socket.request.cookies[config.cookieName]);
      if (!socket.connected) return;
      await socket.join(`user:${user._id}`);
      socket.emit('session:ready');
    } catch {
      socket.disconnect(true);
      return;
    }
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expiresAt - Date.now()));
    timer.unref();
    socket.on('disconnect', () => clearTimeout(timer));
  });

  // --- Middleware chain (order matters) ---

  app.disable('x-powered-by');

  // Request tracing — assign a unique ID to every request
  app.use(requestId);

  // Security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          connectSrc: ["'self'", 'wss://*.vercel.app'],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: config.NODE_ENV === 'production' ? [] : null,
        },
      },
      // X-Frame-Options: DENY — prevents embedding in iframes
      frameguard: { action: 'deny' },
      // Referrer-Policy: strict-origin-when-cross-origin
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      // Cross-Origin-Opener-Policy: same-origin
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      // X-Content-Type-Options: nosniff (helmet default, but explicit)
      noSniff: true,
      // Permissions-Policy via helmet
      permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    }),
  );

  // Permissions-Policy — restrict access to sensitive browser APIs
  app.use((_req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });

  // GZIP/Brotli compression for all responses
  app.use(compression());

  // CORS — CLIENT_ORIGIN, plus this Vercel deployment's public URLs
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!isAllowedOrigin(req.headers.origin)) {
      next(new AppError(403, 'Origin is not allowed'));
      return;
    }
    next();
  });
  app.use(cors({ origin: corsOrigin, credentials: true }));

  // Body parsing with size limit
  app.use(express.json({ limit: '64kb' }));

  // Cookie parser
  app.use(cookieParser());

  // NoSQL injection sanitization — strips $ and . keys from req.body
  // (Express 5 compatible: does not mutate the read-only req.query getter)
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitize(req.body);
    }
    next();
  });

  // HTTP parameter pollution protection
  app.use(hpp());

  // Request logging — JSON in production, colored dev format otherwise
  if (config.NODE_ENV !== 'test') {
    morgan.token('request-id', (req) => req.id || '-');
    const prodFormat =
      ':request-id :remote-addr :method :url :status :res[content-length] - :response-time ms';
    app.use(morgan(config.NODE_ENV === 'production' ? prodFormat : 'dev'));
  }

  // General API rate limiter. Every save also reloads data, and offices share one IP
  // address, so this must stay well above normal use. Sign-in has its own strict limit.
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 2000,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests. Please try again later.' },
    }),
  );

  // CSRF + content-type enforcement for mutating requests
  app.use('/api', (req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (req.get('X-Flowboard-Request') !== '1') {
        next(new AppError(403, 'Missing request protection header'));
        return;
      }
      if (!req.is('application/json')) {
        next(new AppError(415, 'Use application/json'));
        return;
      }
    }
    next();
  });

  // API routes
  app.use('/api', apiRoutes(io));
  app.use('/api', (_req, _res, next) => next(new AppError(404, 'Endpoint not found')));

  // Serve client build in production
  if (config.serveClient)
    mountClient(app, fileURLToPath(new URL('../../client/dist', import.meta.url)));

  app.use((_req, _res, next) => next(new AppError(404, 'Endpoint not found')));

  // Global error handler — MUST be last
  app.use(errorHandler);

  return { app, server, io };
}
```

### File: `server/src/server.js`

```javascript
import { config } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApplication } from './app.js';
import { logger } from './utils/logger.js';

const onVercel = process.env.VERCEL === '1';

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception — shutting down', { name: error.name, message: error.message });
  if (!onVercel) process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  logger.error('Unhandled promise rejection — shutting down', { message });
  if (!onVercel) process.exit(1);
});

const { server, io } = createApplication();

try {
  await connectDatabase();
  if (!onVercel) {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(config.PORT, config.HOST, resolve);
    });
    logger.info(`Flowboard API running`, {
      url: `http://localhost:${config.PORT}`,
      env: config.NODE_ENV,
      pid: process.pid,
    });

    let stopping = false;
    const shutdown = (signal) => {
      if (stopping) return;
      stopping = true;
      logger.info(`Graceful shutdown initiated (${signal})`);
      const deadline = setTimeout(() => {
        logger.error('Shutdown deadline exceeded — forcing exit');
        process.exit(1);
      }, 15_000);
      deadline.unref();
      server.close(() => {
        io.close(async () => {
          await disconnectDatabase();
          logger.info('Shutdown complete');
          process.exit(0);
        });
      });
      io.disconnectSockets(true);
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : '';
  logger.error(`Startup failed: ${message}`);
  if (stack) logger.error(stack);
  await disconnectDatabase();
  // On Vercel, still export the HTTP server so later requests can retry MongoDB.
  if (!onVercel) process.exitCode = 1;
}

// Vercel must receive the Node HTTP server so Socket.IO can accept WebSocket upgrades.
// Exporting only the Express app leaves /socket.io as a normal HTTP 404 and keeps "Realtime off".
export default server;
```

### File: `server/src/routes/index.js`

```javascript
import { Router } from 'express';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { AppError } from '../errors/AppError.js';
import { authRoutes } from '../modules/auth/auth.routes.js';
import { boardRoutes } from '../modules/boards/boards.routes.js';
import { orgRoutes } from '../modules/organizations/organizations.routes.js';
import { logger } from '../utils/logger.js';

const startTime = Date.now();
const nodeVersion = process.version;

export function apiRoutes(io) {
  const router = Router();

  // Liveness probe — always returns 200 if the process is running
  router.get('/health', (_req, res) => {
    const mem = process.memoryUsage();
    res.json({
      success: true,
      status: 'ok',
      uptime: Math.floor((Date.now() - startTime) / 1000),
      timestamp: new Date().toISOString(),
      dbStatus: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      node: nodeVersion,
      memory: {
        rss: Math.round(mem.rss / 1_048_576),
        heapUsed: Math.round(mem.heapUsed / 1_048_576),
        heapTotal: Math.round(mem.heapTotal / 1_048_576),
      },
    });
  });

  // Readiness probe — checks database connectivity and latency
  router.get('/ready', async (_req, res) => {
    try {
      if (mongoose.connection.readyState !== 1) throw new Error('Disconnected');
      const start = performance.now();
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1500 });
      const latencyMs = Math.round(performance.now() - start);
      res.json({ success: true, status: 'ready', dbLatencyMs: latencyMs });
    } catch {
      res.status(503).json({ success: false, status: 'unavailable' });
    }
  });

  // Database guard — reconnects after idle drops instead of failing every request
  router.use(async (_req, _res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (error) {
      logger.error('Database reconnect failed', { name: error.name, message: error.message });
      next(new AppError(503, 'Database temporarily unavailable. Please retry shortly.'));
    }
  });

  router.use('/auth', authRoutes(io));
  router.use('/boards', boardRoutes(io));
  router.use('/organizations', orgRoutes());
  return router;
}
```

### File: `server/src/errors/AppError.js`

```javascript
export class AppError extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
```

### File: `server/src/middleware/error.middleware.js`

```javascript
import { logger } from '../utils/logger.js';
import { config } from '../config/env.js';

export const errorHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  let status = error.status || 500;
  let message = error.message;
  if (error.name === 'ZodError') {
    status = 400;
    message = error.issues
      ?.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');
  } else if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name ?? '')) {
    status = 400;
    message = 'Invalid document fields';
  } else if (error.name === 'VersionError') {
    status = 409;
    message = 'This board changed. Reload it and retry your action.';
  } else if (error.code === 11000) {
    status = 409;
    message = 'An account with that email already exists';
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON';
  } else if (error.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (
    [
      'MongoNetworkError',
      'MongoServerSelectionError',
      'MongooseServerSelectionError',
      'MongoOperationTimeoutError',
      'MongoNetworkTimeoutError',
    ].includes(error.name) ||
    error.code === 50
  ) {
    status = 503;
  }
  if (status >= 500) {
    logger.error('Request failed', {
      requestId: _req.id,
      name: error.name,
      message: error.message,
      ...(config.NODE_ENV !== 'production' ? { stack: error.stack } : {}),
    });
    message =
      status === 503
        ? 'Database temporarily unavailable. Please retry shortly.'
        : 'The server could not complete your request';
  }
  res.status(status).json({
    success: false,
    error: message,
  });
};
```

### File: `server/src/middleware/rateLimit.middleware.js`

```javascript
import rateLimit from 'express-rate-limit';
export function authenticationLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Try again in 15 minutes.' },
  });
}
```

### File: `server/src/middleware/client.middleware.js`

```javascript
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';

export function mountClient(app, directory) {
  const index = path.join(directory, 'index.html');
  if (!existsSync(index))
    throw new Error('Client build is missing. Run npm run build before starting production.');
  app.use(
    express.static(directory, {
      index: false,
      redirect: false,
      dotfiles: 'ignore',
      setHeaders(res, file) {
        res.set(
          'Cache-Control',
          path.dirname(file) === path.join(directory, 'assets')
            ? 'public, max-age=31536000, immutable'
            : 'no-cache',
        );
      },
    }),
  );
  app.get('/{*path}', (req, res, next) => {
    // Missing assets and API paths must remain real 404 responses.
    if (
      path.extname(req.path) ||
      req.path.split('/').some((part) => part.startsWith('.')) ||
      !req.accepts('html')
    )
      return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile('index.html', { root: directory });
  });
}
```

### File: `server/scripts/dev.mjs`

```javascript
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = ['--watch'];
// Explicit paths prevent dependency/cache notifications from restarting requests.
if (['win32', 'darwin'].includes(process.platform)) {
  args.push('--watch-path=src', '--watch-path=../shared');
}
const child = spawn(process.execPath, [...args, 'src/server.js'], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  stdio: 'inherit',
  windowsHide: true,
});
child.on('error', (error) => {
  console.error('Development server failed:', error.message);
  process.exitCode = 1;
});
child.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
```

## 5. Database and shared validation

Users contain name, normalized unique email, password hash, and a token version for account-wide logout. Public responses expose only ID, name, and email.

Boards contain owner, title, description, ordered columns, and a version number. Cards contain title, description, priority, optional due date, labels, and timestamps. Limits remain 30 columns and 500 cards per board; at most 10 labels per card, each at most 32 characters. Passwords must fit the original 72 UTF-8 byte bound.

Each mutation checks the client's board version. Mongoose optimistic concurrency detects simultaneous saves; stale writes return 409. A card move removes and inserts within one board save, preserving its ID and metadata atomically.

### File: `server/src/modules/users/users.model.js`

```javascript
import mongoose from 'mongoose';

export const userRoles = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    passwordHash: { type: String, required: true, select: false },
    tokenVersion: { type: Number, default: 0, min: 0, select: false },
    role: { type: String, enum: userRoles, default: 'user' },
    activeOrganization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.tokenVersion;
        delete ret.createdAt;
        delete ret.updatedAt;
        return ret;
      },
    },
  },
);

/** Find a user by their email address (case-insensitive, trimmed) */
userSchema.statics.findByEmail = function (email) {
  return this.findOne({ email: email.toLowerCase().trim() });
};

userSchema.index({ createdAt: -1 });

export const User = mongoose.model('User', userSchema);
```

### File: `server/src/modules/users/users.service.js`

```javascript
export const publicUser = (user) => ({
  _id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role || 'user',
  activeOrganization: user.activeOrganization?.toString() || null,
});
```

### File: `server/src/modules/boards/boards.model.js`

```javascript
import mongoose from 'mongoose';
import { priorities } from '@flowboard/shared/constants';
// Array order IS display order. Columns and cards remain embedded documents.
export const commentSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);
export const cardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 5000 },
    priority: { type: String, enum: priorities, default: 'medium' },
    dueDate: { type: Date, default: null },
    labels: {
      type: [{ type: String, trim: true, maxlength: 32 }],
      default: [],
      validate: (value) => value.length <= 10,
    },
    comments: {
      type: [commentSchema],
      default: [],
      validate: (value) => value.length <= 100,
    },
  },
  { timestamps: true },
);
export const columnSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    cards: { type: [cardSchema], default: [] },
  },
  { timestamps: true },
);
const boardSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 2000 },
    columns: {
      type: [columnSchema],
      default: [],
      validate: (value) => value.length <= 30,
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);
boardSchema
  .path('columns')
  .validate(
    (columns) => columns.reduce((sum, column) => sum + column.cards.length, 0) <= 500,
    'A board can contain at most 500 cards',
  );
boardSchema.index({ owner: 1, updatedAt: -1, _id: -1 });
export const Board = mongoose.model('Board', boardSchema);
```

### File: `shared/constants/boards.js`

```javascript
export const priorities = ['low', 'medium', 'high', 'urgent'];

export const boardTemplates = [
  { id: 'kanban', label: 'Basic Kanban', columns: ['To do', 'In progress', 'Done'] },
  {
    id: 'sprint',
    label: 'Sprint Board',
    columns: ['Backlog', 'This Sprint', 'In Review', 'Done'],
  },
  {
    id: 'content',
    label: 'Content Pipeline',
    columns: ['Ideas', 'Writing', 'Editing', 'Published'],
  },
  { id: 'bugs', label: 'Bug Tracker', columns: ['Reported', 'Triaged', 'Fixing', 'Verified'] },
];

export const templateIds = boardTemplates.map((t) => t.id);
```

### File: `shared/constants/index.js`

```javascript
export { priorities, boardTemplates, templateIds } from './boards.js';
```

### File: `shared/schemas/auth.js`

```javascript
import { z } from 'zod';
import { title } from './common.js';
// TextEncoder has identical UTF-8 length semantics in Node and the browser.
const withinByteLimit = (value) => new TextEncoder().encode(value).length <= 72;
const password = z
  .string()
  .min(8)
  .max(72)
  .refine(withinByteLimit, 'Password must be at most 72 UTF-8 bytes');
const registrationPassword = password.refine(
  (value) =>
    /^[A-Z]/.test(value) &&
    /[A-Za-z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value),
  'Password must start with a capital letter and include letters, a number, and 1 special character',
);
export const credentials = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password,
  })
  .strict();
export const registration = credentials
  .omit({ password: true })
  .extend({
    name: title(80),
    password: registrationPassword,
  })
  .strict();
```

### File: `shared/schemas/boards.js`

```javascript
import { z } from 'zod';
import { priorities, templateIds } from '../constants/boards.js';
import { objectId, title, withVersion } from './common.js';
export const boardListInput = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(24),
  })
  .strict();
export const boardInput = z
  .object({
    title: title(120),
    description: z.string().max(2000).optional(),
    template: z.enum(templateIds).optional(),
  })
  .strict();
export const columnInput = z.object({ title: title(80) }).strict();
export const cardInput = z
  .object({
    title: title(160),
    description: z.string().max(5000).optional(),
    priority: z.enum(priorities).optional(),
    dueDate: z.iso.datetime().nullable().optional(),
    labels: z.array(title(32)).max(10).optional(),
  })
  .strict();
export const moveInput = withVersion(
  z
    .object({
      sourceColumnId: objectId,
      targetColumnId: objectId,
      // Destination index is measured after removing the dragged card.
      targetIndex: z.number().int().min(0).max(500),
    })
    .strict(),
);
export const commentInput = z.object({ text: title(1000) }).strict();
```

### File: `shared/schemas/common.js`

```javascript
import { z } from 'zod';
export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid document ID');
export const title = (max) => z.string().trim().min(1).max(max);
export const versionInput = z.object({ version: z.number().int().nonnegative() }).strict();
export const withVersion = (schema) => schema.extend(versionInput.shape);
```

### File: `shared/schemas/index.js`

```javascript
export * from './common.js';
export * from './auth.js';
export * from './boards.js';
```

## 6. Authentication

Registration validates inputs, hashes the password, and creates a user without starting a session. The client then shows the login page with an account-created confirmation. Login verifies the password and sets the signed cookie; it uses a dummy hash for missing accounts to avoid skipping password work. Protected routes verify the token's algorithm, issuer, audience, expiry, and token version before loading the account.

Logout increments tokenVersion and disconnects that account's sockets. The client never stores the JWT in localStorage. Ownership checks are required in addition to authentication: another account's board returns 404.

### File: `server/src/middleware/auth.middleware.js`

```javascript
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../modules/users/users.model.js';
import { AppError } from '../errors/AppError.js';
export const cookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};
export function setSession(res, user) {
  const token = jwt.sign({ ver: user.tokenVersion }, config.JWT_SECRET, {
    algorithm: 'HS256',
    subject: user._id.toString(),
    issuer: 'flowboard-api',
    audience: 'flowboard-web',
    expiresIn: config.tokenSeconds,
  });
  res.cookie(config.cookieName, token, { ...cookieOptions, maxAge: config.tokenSeconds * 1000 });
}
export async function authenticate(token) {
  let subject;
  let version;
  let expiry;
  try {
    if (typeof token !== 'string') throw new Error('Invalid token');
    const claims = jwt.verify(token, config.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'flowboard-api',
      audience: 'flowboard-web',
    });
    if (
      typeof claims === 'string' ||
      typeof claims.sub !== 'string' ||
      !/^[a-f0-9]{24}$/i.test(claims.sub) ||
      typeof claims.ver !== 'number' ||
      !Number.isInteger(claims.ver) ||
      typeof claims.exp !== 'number' ||
      !Number.isInteger(claims.exp)
    )
      throw new Error('Invalid claims');
    subject = claims.sub;
    version = claims.ver;
    expiry = claims.exp;
  } catch {
    throw new AppError(401, 'Please sign in again');
  }
  const user = await User.findById(subject).select('+tokenVersion');
  if (!user || user.tokenVersion !== version) throw new AppError(401, 'Please sign in again');
  return { user, expiresAt: expiry * 1000 };
}
export const requireAuth = async (req, _res, next) => {
  const session = await authenticate(req.cookies[config.cookieName]);
  req.user = session.user;
  next();
};
export function authenticatedUser(req) {
  if (!req.user) throw new AppError(401, 'Please sign in again');
  return req.user;
}

/**
 * Middleware factory that restricts access to users with one of the given roles.
 * Must be placed after `requireAuth` in the middleware chain.
 *
 * @param  {...string} roles  Allowed roles (e.g. 'admin', 'user')
 */
export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    const user = authenticatedUser(req);
    if (!roles.includes(user.role)) {
      next(new AppError(403, 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
```

### File: `server/src/modules/auth/auth.controller.js`

```javascript
import { credentials, registration } from './auth.validation.js';
import { loginUser, registerUser, revokeSessions } from './auth.service.js';
import { publicUser } from '../users/users.service.js';
import { authenticatedUser, cookieOptions, setSession } from '../../middleware/auth.middleware.js';
import { config } from '../../config/env.js';
export function authController(io) {
  return {
    register: async (req, res) => {
      const user = await registerUser(registration.parse(req.body));
      res.status(201).json({ user: publicUser(user) });
    },
    login: async (req, res) => {
      const user = await loginUser(credentials.parse(req.body));
      setSession(res, user);
      res.json({ user: publicUser(user) });
    },
    me: (req, res) => {
      res.json({ user: publicUser(authenticatedUser(req)) });
    },
    logout: async (req, res) => {
      // Explicitly signs out ALL sessions, including open sockets.
      await revokeSessions(authenticatedUser(req), io);
      res.clearCookie(config.cookieName, cookieOptions).status(204).end();
    },
  };
}
```

### File: `server/src/modules/auth/auth.routes.js`

```javascript
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { authenticationLimiter } from '../../middleware/rateLimit.middleware.js';
import { authController } from './auth.controller.js';
export function authRoutes(io) {
  const router = Router();
  const controller = authController(io);
  const limiter = authenticationLimiter();
  router.post('/register', limiter, controller.register);
  router.post('/login', limiter, controller.login);
  router.get('/me', requireAuth, controller.me);
  router.post('/logout', requireAuth, controller.logout);
  return router;
}
```

### File: `server/src/modules/auth/auth.service.js`

```javascript
import bcrypt from 'bcryptjs';
import { User } from '../users/users.model.js';
import { AppError } from '../../errors/AppError.js';
const dummyHash = await bcrypt.hash('not-a-real-user-password', 12);
export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  return User.create({ name, email, passwordHash });
}
export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const valid = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !valid) throw new AppError(401, 'Invalid email or password');
  return user;
}
export async function revokeSessions(user, io) {
  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  io.in(`session:${user._id}`).disconnectSockets(true);
}
```

### File: `server/src/modules/auth/auth.validation.js`

```javascript
export { credentials, registration } from '@flowboard/shared/schemas';
```

## 7. Frontend setup, routes, and layout

Vite proxies both `/api` and `/socket.io` to Express. Run the browser at `http://localhost:5173` to match the configured origin. The application restores the session before rendering protected pages and provides retry controls when the API is unreachable.

### File: `client/index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0f766e" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Flowboard" />
    <meta
      name="description"
      content="Flowboard — A Kanban board to organize your tasks, track progress, and keep your work moving. Create boards, columns, and cards with drag-and-drop simplicity."
    />
    <link rel="canonical" href="https://flowboard-blond.vercel.app/" />
    <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:url" content="https://flowboard-blond.vercel.app/" />
    <meta property="og:title" content="Flowboard — Organize your work" />
    <meta
      property="og:description"
      content="A Kanban board to organize your tasks, track progress, and keep your work moving."
    />
    <meta property="og:site_name" content="Flowboard" />
    <meta property="og:image" content="https://flowboard-blond.vercel.app/favicon.svg" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="Flowboard — Organize your work" />
    <meta
      name="twitter:description"
      content="A Kanban board to organize your tasks, track progress, and keep your work moving."
    />
    <meta name="twitter:image" content="https://flowboard-blond.vercel.app/favicon.svg" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap"
    />
    <title>Flowboard — Organize your work</title>
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Flowboard",
        "applicationCategory": "ProductivityApplication",
        "operatingSystem": "Web",
        "url": "https://flowboard-blond.vercel.app/",
        "description": "A Kanban board to organize your tasks, track progress, and keep your work moving."
      }
    </script>
  </head>
  <body>
    <noscript>
      <p style="padding: 2rem; font-family: system-ui, sans-serif">
        Flowboard requires JavaScript to run. Please enable JavaScript in your browser settings.
      </p>
    </noscript>
    <div id="root">
      <div
        class="boot-loader"
        role="status"
        aria-live="polite"
        style="
          min-height: 100dvh;
          display: grid;
          place-items: center;
          margin: 0;
          background: #0a0e0d;
          color: #edf2ef;
          font-family: system-ui, sans-serif;
        "
      >
        <div style="text-align: center; display: grid; gap: 14px; justify-items: center">
          <div
            style="
              width: 44px;
              height: 44px;
              border-radius: 12px;
              background: linear-gradient(135deg, #0f766e, #10b981);
              display: grid;
              place-items: center;
            "
          >
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="6" y="7" width="5" height="18" rx="1.5" fill="#ffffff" />
              <rect
                x="13.5"
                y="7"
                width="5"
                height="12.5"
                rx="1.5"
                fill="#ffffff"
                fill-opacity="0.88"
              />
              <rect
                x="21"
                y="7"
                width="5"
                height="7.5"
                rx="1.5"
                fill="#ffffff"
                fill-opacity="0.7"
              />
            </svg>
          </div>
          <p style="margin: 0; letter-spacing: 0.18em; font-size: 11px; opacity: 0.65">FLOWBOARD</p>
          <p style="margin: 0; font-size: 15px; opacity: 0.9">Loading your workspace…</p>
        </div>
      </div>
    </div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

### File: `client/vite.config.js`

```javascript
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:4001';
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target }, '/socket.io': { target, ws: true } },
    },
    build: {
      // Generate source maps for production error tracking (hidden = not exposed to users)
      sourcemap: 'hidden',
      // Chunk splitting for optimal caching
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/'))
              return 'vendor-react';
            if (id.includes('node_modules/react-router')) return 'vendor-router';
            if (id.includes('node_modules/@hello-pangea/dnd')) return 'vendor-dnd';
            if (id.includes('node_modules/socket.io')) return 'vendor-socket';
            if (id.includes('node_modules/three')) return 'vendor-three';
            if (id.includes('node_modules/gsap')) return 'vendor-gsap';
            if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          },
        },
      },
      // three.js standalone chunk is ~600 kB minified (~155 kB gzipped), lazy-loaded only on AuthPage
      chunkSizeWarningLimit: 650,
    },
    test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'] },
  };
});
```

### File: `client/src/main.jsx`

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@/App';
import { AppProviders } from '@/store';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import '@/styles/global.css';
const root = document.getElementById('root');
if (!root) throw new Error('Missing root element');
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AppProviders>
          <App />
        </AppProviders>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
```

### File: `client/src/components/common/ErrorBoundary.jsx`

```jsx
import { Component } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError)
      return (
        <main className="page-loader">
          <div className="page-loader-card" role="alert">
            <div className="status-badge-icon status-badge-danger" aria-hidden="true">
              <AlertTriangle size={24} />
            </div>
            <h1>Something went wrong</h1>
            <p>An unexpected error occurred. Your data is safe.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              <RotateCw size={15} aria-hidden="true" />
              Reload page
            </button>
          </div>
        </main>
      );
    return this.props.children;
  }
}
```

### File: `client/src/pages/NotFoundPage.jsx`

```jsx
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <main id="main-content" tabIndex={-1} className="page-loader">
      <div className="page-loader-card not-found-card">
        <div className="status-badge-icon" aria-hidden="true">
          <Compass size={26} />
        </div>
        <span className="eyebrow mono">ERROR 404</span>
        <h1>Page not found</h1>
        <p>The link may be outdated, or the board no longer exists at this address.</p>
        <div className="page-loader-actions">
          <Link to="/boards" className="btn btn-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            Go to boards
          </Link>
        </div>
      </div>
    </main>
  );
}
```

### File: `client/src/App.jsx`

```jsx
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { DocumentHead } from '@/components/common/DocumentHead';
import { PageLoader } from '@/components/common/PageLoader';
import { AppRoutes } from '@/routes';
export default function App() {
  const { loading, error, restore } = useAuth();
  return (
    <>
      <DocumentHead />
      {loading ? (
        <PageLoader />
      ) : error ? (
        <PageLoader
          title="Can't reach Flowboard"
          message={error}
          action={
            <button className="btn btn-primary" onClick={restore}>
              Retry connection
            </button>
          }
        />
      ) : (
        <AppRoutes />
      )}
    </>
  );
}
```

### File: `client/src/store/index.jsx`

```jsx
import { AuthProvider } from '@/features/auth/hooks/AuthContext';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/components/common/ToastContext';

// BoardProvider is scoped to the signed-in user in ProtectedRoute so sign-out clears board state.
export function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
```

### File: `client/src/routes/ProtectedRoute.jsx`

```jsx
import { useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
import { OrgProvider } from '@/features/organizations/hooks/OrgContext';
import { Shell } from '@/components/layout/Shell';

export function ProtectedRoute() {
  const { user, restore } = useAuth();

  // When the org switches, refresh the user (which updates activeOrganization)
  // and the board list will reload via BoardProvider's key change.
  const handleOrgSwitch = useCallback(() => {
    void restore();
  }, [restore]);

  return user ? (
    <OrgProvider user={user} onOrgSwitch={handleOrgSwitch}>
      <BoardProvider key={`${user._id}-${user.activeOrganization || 'personal'}`}>
        <Shell />
      </BoardProvider>
    </OrgProvider>
  ) : (
    <Navigate to="/login" replace />
  );
}
```

### File: `client/src/routes/index.jsx`

```jsx
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PageLoader } from '@/components/common/PageLoader';
import { ProtectedRoute } from './ProtectedRoute';

const AuthPage = lazy(() => import('@/pages/AuthPage'));
const BoardsPage = lazy(() => import('@/pages/BoardsPage'));
const BoardPage = lazy(() => import('@/pages/BoardPage'));
const OrgSettingsPage = lazy(() => import('@/pages/OrgSettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

function SuspenseFallback() {
  return <PageLoader message="Loading your workspace…" />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<SuspenseFallback />}>
      <Routes>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/boards" element={<BoardsPage />} />
          <Route path="/boards/:boardId" element={<BoardPage />} />
          <Route path="/organizations/settings" element={<OrgSettingsPage />} />
        </Route>
        <Route path="/" element={<Navigate to="/boards" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
```

### File: `client/src/components/common/TitleForm.jsx`

```jsx
import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { errorMessage } from '@/utils/errors';

export function TitleForm({ label, initial = '', busy, maxLength = 120, placeholder, onSubmit }) {
  const [title, setTitle] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  return (
    <form
      className="inline-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || pending.current) return;
        setError('');
        if (!title.trim()) {
          setError('Enter a name containing at least one non-space character.');
          return;
        }
        pending.current = true;
        setSaving(true);
        try {
          if (await onSubmit(title.trim())) setTitle('');
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          pending.current = false;
          setSaving(false);
        }
      }}
    >
      <input
        disabled={busy || saving}
        aria-label={label}
        placeholder={placeholder || label}
        required
        maxLength={maxLength}
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
          if (error) setError('');
        }}
      />
      <button className="btn btn-primary" disabled={busy || saving}>
        {saving ? (
          <span className="spinner spinner-sm" aria-hidden="true" />
        ) : (
          <Plus size={15} aria-hidden="true" />
        )}
        {saving ? 'Creating…' : label}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
```

### File: `client/src/components/layout/Shell.jsx`

```jsx
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  AlertCircle,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  RotateCw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { useBoards } from '@/features/boards/hooks/BoardContext';
import { useOrg } from '@/features/organizations/hooks/OrgContext';
import { OrgSwitcher } from '@/features/organizations/components/OrgSwitcher';
import { useTheme } from '@/hooks/useTheme';
import { errorMessage } from '@/utils/errors';
import { BrandMark } from '@/components/common/BrandMark';

function initialsFor(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function Shell() {
  const { user, signOut } = useAuth();
  const { error, clearError, live, loadList, loadBoard } = useBoards();
  const { activeOrg } = useOrg();
  const { theme, toggleTheme } = useTheme();
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError('');
    try {
      await signOut();
    } catch (err) {
      setLogoutError(errorMessage(err));
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="topbar">
        <div className="topbar-left">
          <Link className="brand" to="/boards" onClick={() => setMobileMenuOpen(false)}>
            <BrandMark size={26} />
            <span className="brand-name">Flowboard</span>
          </Link>

          <span className="topbar-divider" aria-hidden="true" />

          <div className="topbar-desktop-org">
            <OrgSwitcher />
          </div>

          <nav className="topbar-nav" aria-label="Workspace navigation">
            <NavLink
              to="/boards"
              className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              Boards
            </NavLink>
            {activeOrg && (
              <NavLink
                to="/organizations/settings"
                className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
              >
                <Settings size={14} aria-hidden="true" />
                Team
              </NavLink>
            )}
          </nav>
        </div>

        <div className="topbar-right">
          <span
            className={`live-indicator ${live ? 'is-live' : 'is-offline'}`}
            aria-live="polite"
            title={
              live
                ? 'Live updates are connected. Other tabs refresh immediately.'
                : 'Live updates are unavailable. Boards still save over HTTP and this page refreshes on its own.'
            }
          >
            <span className={`live-dot${live ? '' : ' offline'}`} aria-hidden="true" />
            <span className="live-text">{live ? 'Live' : 'Realtime off'}</span>
          </span>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </button>

          <div className="topbar-user" title={user?.email || user?.name}>
            <span className="avatar-chip" aria-hidden="true">
              {initialsFor(user?.name)}
            </span>
            <span className="topbar-user-name">{user?.name}</span>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm topbar-signout"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <LogOut size={14} aria-hidden="true" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <Menu size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="mobile-drawer" role="region" aria-label="Mobile workspace menu">
          <div className="mobile-drawer-section">
            <div className="mobile-drawer-user">
              <span className="avatar-chip" aria-hidden="true">
                {initialsFor(user?.name)}
              </span>
              <div>
                <div className="mobile-drawer-name">{user?.name}</div>
                {user?.email && <div className="mobile-drawer-email">{user.email}</div>}
              </div>
            </div>
          </div>

          <div className="mobile-drawer-section">
            <span className="mobile-drawer-label">Workspace</span>
            <OrgSwitcher onNavigate={() => setMobileMenuOpen(false)} />
          </div>

          <nav className="mobile-drawer-links" aria-label="Mobile navigation">
            <NavLink
              to="/boards"
              className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              Boards
            </NavLink>
            {activeOrg && (
              <NavLink
                to="/organizations/settings"
                className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Settings size={16} aria-hidden="true" />
                Organization settings
              </NavLink>
            )}
          </nav>

          <div className="mobile-drawer-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={signingOut}
              onClick={handleSignOut}
            >
              <LogOut size={14} aria-hidden="true" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      )}

      {(error || logoutError) && (
        <div className="error-banner" role="alert">
          <div className="error-banner-content">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error || logoutError}</span>
          </div>
          <div className="error-banner-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                clearError();
                setLogoutError('');
                void loadList();
                void loadBoard();
              }}
            >
              <RotateCw size={13} aria-hidden="true" />
              Reload
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              aria-label="Dismiss error"
              onClick={() => {
                clearError();
                setLogoutError('');
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <Outlet />
    </div>
  );
}
```

### File: `client/src/pages/AuthPage.jsx`

```jsx
import { lazy, Suspense, useId, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Lock,
  LogIn,
  Mail,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { errorMessage } from '@/utils/errors';
import { BrandMark } from '@/components/common/BrandMark';
import { StaticFlowIllustration } from '@/features/auth/components/StaticFlowIllustration';
import { useGsapEntrance } from '@/utils/motion';

const SpatialFlowCanvas = lazy(() => import('@/features/auth/components/SpatialFlowCanvas'));

const PASSWORD_CHECKS = [
  { label: '8–72 characters', test: (v) => v.length >= 8 && v.length <= 72 },
  { label: 'Starts with uppercase', test: (v) => /^[A-Z]/.test(v) },
  { label: 'Includes a number', test: (v) => /\d/.test(v) },
  { label: 'Includes a symbol', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export default function AuthPage({ mode }) {
  const { user, signIn, registerAccount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  const pending = useRef(false);
  const shellRef = useRef(null);
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const register = mode === 'register';

  useGsapEntrance(shellRef, '.auth-stagger', mode, { y: 8, stagger: 0.03, duration: 0.28 });

  if (user) return <Navigate to="/boards" replace />;

  return (
    <main id="main-content" tabIndex={-1} className="auth-page" ref={shellRef}>
      <section className="auth-showcase" aria-label="Flowboard workspace overview">
        <div className="auth-showcase-inner">
          <div className="auth-brand-row auth-stagger">
            <BrandMark size={30} />
            <span className="auth-brand-wordmark">Flowboard</span>
          </div>

          <div className="auth-headline-block auth-stagger">
            <p className="eyebrow">STRUCTURED TASK ORCHESTRATION</p>
            <h1>
              Calm structure for <span className="auth-accent-line">work that actually ships.</span>
            </h1>
            <p className="auth-showcase-copy">
              Organize projects across boards, columns, priorities, due dates, and shared team
              workspaces with live session synchronization.
            </p>
          </div>

          <div className="auth-canvas-stage auth-stagger">
            <Suspense fallback={<StaticFlowIllustration />}>
              <SpatialFlowCanvas />
            </Suspense>
          </div>

          <ul className="auth-capability-list auth-stagger" aria-label="Core capabilities">
            <li>
              <Radio size={15} aria-hidden="true" />
              <span>Real-time multi-tab board sync</span>
            </li>
            <li>
              <Layers size={15} aria-hidden="true" />
              <span>Workflow presets &amp; drag-and-drop</span>
            </li>
            <li>
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Role-scoped team sharing</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-top">
          <div className="auth-mobile-brand" aria-hidden="true">
            <BrandMark size={24} />
            <span>Flowboard</span>
          </div>

          <nav className="auth-mode-switch" aria-label="Authentication mode">
            <Link
              to="/login"
              className={!register ? 'active' : ''}
              aria-current={!register ? 'page' : undefined}
            >
              <LogIn size={13} aria-hidden="true" />
              <span>Sign in</span>
            </Link>
            <Link
              to="/register"
              className={register ? 'active' : ''}
              aria-current={register ? 'page' : undefined}
            >
              <UserPlus size={13} aria-hidden="true" />
              <span>Create account</span>
            </Link>
          </nav>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </button>
        </div>

        <form
          className="auth-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending.current) return;
            pending.current = true;
            setError('');
            setBusy(true);
            const data = new FormData(event.currentTarget);
            const input = {
              email: String(data.get('email') ?? ''),
              password: String(data.get('password') ?? ''),
              ...(register ? { name: String(data.get('name') ?? '') } : {}),
            };
            try {
              if (register) {
                await registerAccount(input);
                setPasswordDraft('');
                navigate('/login', { replace: true, state: { registered: true } });
              } else {
                await signIn(input);
              }
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          <div className="auth-form-header">
            <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
            <p className="muted">
              {register
                ? 'Set up your credentials to start organizing boards.'
                : 'Sign in with your email and password to continue.'}
            </p>
          </div>

          {!register && location.state?.registered && (
            <div className="status-banner status-success" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Account created successfully. Please sign in.</span>
            </div>
          )}

          {register && (
            <div className="field-group">
              <label htmlFor={nameId}>Name</label>
              <div className="input-shell">
                <User size={15} className="input-leading-icon" aria-hidden="true" />
                <input
                  id={nameId}
                  disabled={busy}
                  name="name"
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Alex Mercer"
                />
              </div>
            </div>
          )}

          <div className="field-group">
            <label htmlFor={emailId}>Email</label>
            <div className="input-shell">
              <Mail size={15} className="input-leading-icon" aria-hidden="true" />
              <input
                id={emailId}
                disabled={busy}
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@company.com"
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor={passwordId}>Password</label>
            <div className="input-shell has-trailing">
              <Lock size={15} className="input-leading-icon" aria-hidden="true" />
              <input
                id={passwordId}
                disabled={busy}
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={72}
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'Create a strong secret' : 'Enter your secret'}
                onChange={register ? (e) => setPasswordDraft(e.target.value) : undefined}
                {...(register
                  ? {
                      pattern: '[A-Z](?=.*[0-9])(?=.*[^A-Za-z0-9]).{7,71}',
                      title:
                        'Start with a capital letter and include letters, a number, and 1 special character',
                    }
                  : {})}
              />
              <button
                type="button"
                className="input-trailing-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide characters' : 'Show characters'}
                title={showPassword ? 'Hide' : 'Show'}
              >
                {showPassword ? (
                  <EyeOff size={15} aria-hidden="true" />
                ) : (
                  <Eye size={15} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {register && (
            <div className="password-rules" aria-label="Password requirements">
              <small className="password-rules-hint">
                Start with a capital letter. Include letters, a number, and 1 special character
                (8–72 characters).
              </small>
              <ul className="password-checklist">
                {PASSWORD_CHECKS.map((rule) => {
                  const passed = rule.test(passwordDraft);
                  return (
                    <li key={rule.label} className={passed ? 'passed' : ''}>
                      <Check size={12} aria-hidden="true" />
                      <span>{rule.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={busy}>
            {busy && <span className="spinner spinner-sm" aria-hidden="true" />}
            <span>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</span>
            {!busy && <ArrowRight size={16} aria-hidden="true" />}
          </button>

          <p className="auth-footer-link">
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Already registered? Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}
```

### File: `client/src/pages/BoardPage.jsx`

```jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Edit3,
  Eye,
  FileText,
  Filter,
  FilterX,
  Pencil,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { boardsApi as api } from '@/features/boards/boards.api';
import { useBoards } from '@/features/boards/hooks/BoardContext';
import { Kanban } from '@/features/boards/components/Kanban';
import { ShareBoard } from '@/features/boards/components/ShareBoard';
import { ConfirmDialog, PromptDialog } from '@/components/common/Modal';
import { CustomSelect } from '@/components/common/CustomSelect';
import { useToast } from '@/components/common/ToastContext';
import { priorities } from '@shared/constants';

const PRIORITY_OPTIONS = [
  { id: 'all', label: 'All priorities' },
  ...priorities.map((p) => ({
    id: p,
    label: p[0].toUpperCase() + p.slice(1),
    dot: p,
  })),
];

const DUE_OPTIONS = [
  { id: 'all', label: 'Any due date' },
  { id: 'overdue', label: 'Overdue', dot: 'urgent' },
  { id: 'due-soon', label: 'Due soon', dot: 'medium' },
];

function RoleBadge({ role }) {
  if (!role) return null;
  const Icon = role === 'owner' ? Shield : role === 'editor' ? Edit3 : Eye;
  const label = role === 'owner' ? 'Owner' : role === 'editor' ? 'Editor' : 'Viewer';
  return (
    <span className="badge badge-role">
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}

export default function BoardPage() {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { board, boardRole, loadingBoard, busy, error, run, selectBoard } = useBoards();

  const [renameOpen, setRenameOpen] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [dueFilter, setDueFilter] = useState('all');

  const canEdit = boardRole === 'owner' || boardRole === 'editor';
  const isOwner = boardRole === 'owner';

  useEffect(() => {
    selectBoard(boardId ?? null);
    setSearch('');
    setPriorityFilter('all');
    setDueFilter('all');
    return () => selectBoard(null);
  }, [boardId, selectBoard]);

  const cardTotals = useMemo(() => {
    if (!board?.columns) return { total: 0, columns: 0 };
    return {
      columns: board.columns.length,
      total: board.columns.reduce((sum, col) => sum + (col.cards?.length || 0), 0),
    };
  }, [board]);

  const hasActiveFilter = Boolean(search.trim()) || priorityFilter !== 'all' || dueFilter !== 'all';

  if (loadingBoard)
    return (
      <main id="main-content" tabIndex={-1} className="board-page" role="status" aria-busy="true">
        <div className="skeleton skeleton-title" style={{ width: '110px', height: '16px' }} />
        <div style={{ marginTop: '20px' }}>
          <div className="skeleton skeleton-title" style={{ width: '280px' }} />
          <div className="skeleton skeleton-text" style={{ width: '36%', marginTop: '8px' }} />
        </div>
        <div className="board-skeleton-lanes">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton board-skeleton-lane" />
          ))}
        </div>
      </main>
    );

  if (!board || board._id !== boardId)
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <AlertCircle size={28} />
          </div>
          <h3>Board unavailable</h3>
          <p>
            The board could not be opened. It may have been deleted or belong to another account.
          </p>
          <Link to="/boards" className="btn btn-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to boards
          </Link>
        </div>
      </main>
    );

  return (
    <main id="main-content" tabIndex={-1} className="board-page">
      <div className="board-header-shell">
        <div className="board-breadcrumb-row">
          <Link to="/boards" className="back-link">
            <ArrowLeft size={14} aria-hidden="true" />
            All boards
          </Link>
          <div className="board-meta-strip">
            <RoleBadge role={boardRole} />
            <span className="meta-chip mono">
              {cardTotals.columns} {cardTotals.columns === 1 ? 'col' : 'cols'} · {cardTotals.total}{' '}
              {cardTotals.total === 1 ? 'card' : 'cards'}
            </span>
          </div>
        </div>

        <div className="board-heading">
          <div className="board-heading-copy">
            <h1>{board.title}</h1>
            {board.description && <p className="board-description">{board.description}</p>}
          </div>

          <div className="actions">
            <ShareBoard board={board} boardRole={boardRole} busy={busy} />
            {canEdit && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => setRenameOpen(true)}
                >
                  <Pencil size={13} aria-hidden="true" />
                  Rename
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => setDescOpen(true)}
                >
                  <FileText size={13} aria-hidden="true" />
                  Description
                </button>
              </>
            )}
            {isOwner && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
                Delete
              </button>
            )}
          </div>
        </div>

        <div className="board-toolbar">
          <div className="board-filter-controls">
            <div className="search-field search-field-sm">
              <Search size={14} className="search-field-icon" aria-hidden="true" />
              <input
                type="search"
                aria-label="Filter cards"
                placeholder="Filter cards or labels…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="search-field-clear"
                  aria-label="Clear card filter"
                  onClick={() => setSearch('')}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            <CustomSelect
              size="sm"
              label="Filter by priority"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={PRIORITY_OPTIONS}
              icon={<Filter size={13} />}
            />

            <CustomSelect
              size="sm"
              label="Filter by due status"
              value={dueFilter}
              onChange={setDueFilter}
              options={DUE_OPTIONS}
              icon={<Calendar size={13} />}
            />

            {hasActiveFilter && (
              <button
                type="button"
                className="btn filter-reset-btn"
                onClick={() => {
                  setSearch('');
                  setPriorityFilter('all');
                  setDueFilter('all');
                }}
              >
                <FilterX size={14} aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <div className="board-toolbar-status">
            {busy ? (
              <span className="saving-pill" role="status">
                <span className="spinner spinner-sm" aria-hidden="true" />
                Saving changes…
              </span>
            ) : (
              <p className="board-hint">
                {!canEdit
                  ? 'View-only access enabled.'
                  : hasActiveFilter
                    ? 'Clear filters to reorder cards by drag-and-drop.'
                    : 'Drag handle or Move menu · Space + arrows for keyboard.'}
              </p>
            )}
          </div>
        </div>
      </div>

      <Kanban
        key={board._id}
        board={board}
        readOnly={!canEdit}
        filter={{ query: search, priority: priorityFilter, due: dueFilter }}
      />

      <PromptDialog
        open={renameOpen}
        title="Rename board"
        label="Board name"
        initialValue={board.title}
        maxLength={120}
        submitLabel="Save name"
        busy={busy}
        error={error}
        onSubmit={async (title) => {
          const ok = await run(() => api.updateBoard(board._id, { title }, board.__v));
          if (ok) toast.success('Board renamed');
          return Boolean(ok);
        }}
        onClose={() => setRenameOpen(false)}
      />

      <PromptDialog
        open={descOpen}
        title="Board description"
        label="Description"
        initialValue={board.description || ''}
        placeholder="Describe goals, sprint scope, or team conventions…"
        multiline
        allowEmpty
        maxLength={2000}
        submitLabel="Save description"
        busy={busy}
        error={error}
        onSubmit={async (description) => {
          const ok = await run(() => api.updateBoard(board._id, { description }, board.__v));
          if (ok) toast.success('Board description updated');
          return Boolean(ok);
        }}
        onClose={() => setDescOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete board"
        message={`Delete "${board.title}" along with all columns, cards, and comments? This cannot be undone.`}
        confirmLabel="Delete board"
        busy={busy}
        error={error}
        onConfirm={async () => {
          const result = await run(async () => {
            await api.deleteBoard(board._id, board.__v);
            selectBoard(null);
            return true;
          });
          if (result) {
            setDeleteOpen(false);
            toast.info(`Deleted "${board.title}"`);
            navigate('/boards');
          }
        }}
        onClose={() => setDeleteOpen(false)}
      />
    </main>
  );
}
```

### File: `client/src/pages/BoardsPage.jsx`

```jsx
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  Kanban as KanbanIcon,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { boardsApi as api } from '@/features/boards/boards.api';
import { useBoards } from '@/features/boards/hooks/BoardContext';
import { useOrg } from '@/features/organizations/hooks/OrgContext';
import { boardTemplates } from '@shared/constants';
import { TitleForm } from '@/components/common/TitleForm';
import { CustomSelect } from '@/components/common/CustomSelect';
import { useToast } from '@/components/common/ToastContext';
import { useGsapEntrance } from '@/utils/motion';

function formatRelative(dateInput) {
  if (!dateInput) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 60) return 'Updated just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `Updated ${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `Updated ${days}d ago`;
  return `Updated ${new Date(dateInput).toLocaleDateString()}`;
}

export default function BoardsPage() {
  const { boards, page, pages, total, changePage, loadingList, busy, run } = useBoards();
  const { activeOrg } = useOrg();
  const toast = useToast();
  const navigate = useNavigate();
  const [template, setTemplate] = useState('kanban');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const gridRef = useRef(null);

  const selectedTemplate = useMemo(
    () => boardTemplates.find((t) => t.id === template) || boardTemplates[0],
    [template],
  );

  const filteredBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q)),
    );
  }, [boards, query]);

  useGsapEntrance(gridRef, '.board-tile', `${loadingList}-${page}-${viewMode}`, {
    y: 12,
    stagger: 0.04,
    duration: 0.36,
  });

  const boardCount = total || boards.length;
  const canCreate = activeOrg?.role !== 'viewer';

  return (
    <main id="main-content" tabIndex={-1} className="page boards-page">
      <header className="workspace-hero">
        <div className="workspace-hero-copy">
          <div className="workspace-eyebrow-row">
            <span className="eyebrow">{activeOrg ? activeOrg.name : 'PERSONAL WORKSPACE'}</span>
            {activeOrg && (
              <span className="badge badge-label">
                <Building2 size={11} aria-hidden="true" />
                {activeOrg.role}
              </span>
            )}
          </div>
          <h1>{activeOrg ? `${activeOrg.name} boards` : 'Your project boards'}</h1>
          <p className="muted">
            Create structured Kanban boards, customize columns, and move work forward in real time.
          </p>
        </div>

        <div className="workspace-hero-meta">
          <div className="stat-pill">
            <span className="stat-pill-value">{loadingList ? '—' : boardCount}</span>
            <span className="stat-pill-label">{boardCount === 1 ? 'Board' : 'Boards'}</span>
          </div>
          {activeOrg && (
            <Link to="/organizations/settings" className="btn btn-secondary btn-sm">
              <Settings size={14} aria-hidden="true" />
              Manage team
            </Link>
          )}
        </div>
      </header>

      {canCreate ? (
        <section className="create-studio" aria-label="Create a new board">
          <div className="create-studio-header">
            <div className="create-studio-title">
              <Sparkles size={15} className="create-studio-icon" aria-hidden="true" />
              <span>Start a new board</span>
            </div>
            <div className="template-preview-pills" aria-label="Selected template columns">
              {selectedTemplate.columns.map((col, idx) => (
                <span key={col} className="template-col-pill">
                  <span className="template-col-step">{idx + 1}</span>
                  {col}
                </span>
              ))}
            </div>
          </div>

          <div className="board-create">
            <div className="template-select">
              <span className="template-select-label">Template</span>
              <CustomSelect
                disabled={busy}
                value={template}
                onChange={(val) => setTemplate(val)}
                options={boardTemplates}
                label="Board template"
              />
            </div>
            <TitleForm
              label="Create board"
              placeholder="Name your board (e.g., Q4 Product Launch)"
              busy={busy}
              onSubmit={async (title) => {
                const result = await run(() => api.createBoard({ title, template }));
                if (result) {
                  toast.success(`Created "${result.board.title}"`);
                  navigate(`/boards/${result.board._id}`);
                }
                return result;
              }}
            />
          </div>
          {activeOrg && (
            <p className="create-studio-note muted">
              Everyone in {activeOrg.name} can open boards you create here. For a private board,
              switch to Personal.
            </p>
          )}
        </section>
      ) : (
        <p className="create-studio muted">
          You are a viewer in {activeOrg.name}, so you cannot create boards here. Switch to Personal
          in the workspace menu to create your own.
        </p>
      )}

      {(boards.length > 0 || query) && !loadingList && (
        <div className="boards-toolbar">
          <div className="search-field">
            <Search size={15} className="search-field-icon" aria-hidden="true" />
            <input
              type="search"
              aria-label="Filter boards"
              placeholder="Filter boards by title or description…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-field-clear"
                aria-label="Clear filter"
                onClick={() => setQuery('')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="boards-toolbar-right">
            <span className="boards-count-hint">
              Showing {filteredBoards.length} of {boards.length}
            </span>
            <div className="view-toggle" role="group" aria-label="Board layout">
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                <List size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {loadingList ? (
        <div className="board-grid" aria-busy="true" aria-label="Loading boards">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
      ) : (
        <div ref={gridRef} className={viewMode === 'list' ? 'board-list' : 'board-grid'}>
          {filteredBoards.map((board) => (
            <Link className="board-tile" key={board._id} to={`/boards/${board._id}`}>
              <div className="board-tile-body">
                <div className="board-tile-top">
                  <span className="board-tile-kind">
                    <KanbanIcon size={13} aria-hidden="true" />
                    BOARD
                  </span>
                  {board.updatedAt && (
                    <span className="board-tile-time">
                      <Clock size={12} aria-hidden="true" />
                      {formatRelative(board.updatedAt)}
                    </span>
                  )}
                </div>
                <h2>{board.title}</h2>
                <p>
                  {board.description || 'Open board to organize columns, cards, and timelines.'}
                </p>
              </div>
              <span className="board-tile-cta">
                Open board
                <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}

          {boards.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state-icon" aria-hidden="true">
                <KanbanIcon size={28} />
              </div>
              <h3>No boards yet</h3>
              <p>
                {activeOrg
                  ? `${activeOrg.name} has no boards yet. Find your own boards under Personal in the workspace menu.`
                  : 'Choose a workflow template above and enter a board name to spin up your first Kanban workspace.'}
              </p>
            </div>
          )}

          {boards.length > 0 && filteredBoards.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state-icon" aria-hidden="true">
                <Search size={26} />
              </div>
              <h3>No matching boards</h3>
              <p>No boards matched &ldquo;{query}&rdquo; on this page.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQuery('')}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Clear search</span>
              </button>
            </div>
          )}
        </div>
      )}

      {pages > 1 && (
        <nav className="pagination" aria-label="Board pages">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loadingList || page <= 1}
            onClick={() => changePage(page - 1)}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Previous
          </button>
          <span aria-live="polite" className="pagination-status">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loadingList || page >= pages}
            onClick={() => changePage(page + 1)}
          >
            Next
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </nav>
      )}
    </main>
  );
}
```

### File: `client/src/styles/global.css`

```css
@import './variables.css';
@import './animations.css';

/* ==========================================================================
   Reset & Base
   ========================================================================== */
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  color-scheme: light;
  scroll-behavior: smooth;
  -webkit-text-size-adjust: 100%;
}

[data-theme='dark'] {
  color-scheme: dark;
}

body {
  font-family: var(--font-body);
  font-size: var(--text-base);
  line-height: var(--leading-normal);
  color: var(--color-text);
  background-color: var(--color-bg);
  font-synthesis: none;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: hidden;
}

button,
input,
textarea,
select {
  font: inherit;
  color: inherit;
}

code,
.mono {
  font-family: var(--font-mono);
}

/* ==========================================================================
   Accessibility & Focus Rings
   ========================================================================== */
:focus-visible {
  outline: 2px solid var(--color-primary-500);
  outline-offset: 2px;
  border-radius: var(--radius-xs);
}

.skip-link {
  position: fixed;
  top: var(--space-3);
  left: var(--space-3);
  transform: translateY(-200%);
  background: var(--color-surface);
  color: var(--color-primary-600);
  border: 1px solid var(--color-border-strong);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
  z-index: var(--z-toast);
  box-shadow: var(--shadow-lg);
  text-decoration: none;
  transition: transform var(--duration-fast) var(--ease-out);
}

.skip-link:focus {
  transform: translateY(0);
}

/* ==========================================================================
   Typography
   ========================================================================== */
h1,
h2,
h3,
h4,
h5,
h6 {
  font-family: var(--font-heading);
  line-height: var(--leading-tight);
  letter-spacing: -0.028em;
  overflow-wrap: anywhere;
  color: var(--color-text);
}

h1 {
  font-size: var(--text-3xl);
  font-weight: var(--weight-bold);
}

h2 {
  font-size: var(--text-xl);
  font-weight: var(--weight-semibold);
}

h3 {
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
}

p {
  overflow-wrap: anywhere;
}

a {
  color: var(--color-primary-500);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
  transition: color var(--duration-fast) var(--ease-out);
}

a:hover {
  color: var(--color-primary-600);
}

.eyebrow {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.14em;
  font-weight: var(--weight-semibold);
  color: var(--color-primary-500);
  text-transform: uppercase;
}

.muted {
  color: var(--color-text-muted);
  line-height: var(--leading-relaxed);
}

/* ==========================================================================
   Buttons
   ========================================================================== */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-family: var(--font-body);
  font-weight: var(--weight-medium);
  font-size: var(--text-sm);
  line-height: 1;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  padding: 9px 14px;
  cursor: pointer;
  position: relative;
  white-space: nowrap;
  text-decoration: none;
  user-select: none;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    border-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out),
    transform var(--duration-instant) var(--ease-out),
    box-shadow var(--duration-fast) var(--ease-out);
}

.btn:active:not(:disabled) {
  transform: scale(0.975);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.btn-primary {
  background: var(--color-primary-500);
  color: var(--color-text-inverse);
  border-color: var(--color-primary-600);
  box-shadow:
    var(--shadow-xs),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-600);
  color: var(--color-text-inverse);
  box-shadow:
    var(--shadow-sm),
    0 0 0 3px var(--color-brand-glow);
}

.btn-secondary {
  background: var(--color-surface);
  color: var(--color-text);
  border-color: var(--color-border-strong);
  box-shadow: var(--shadow-xs);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-surface-hover);
  border-color: var(--color-border-hover);
}

.btn-ghost {
  background: transparent;
  color: var(--color-text-secondary);
  border-color: transparent;
}

.btn-ghost:hover:not(:disabled) {
  background: var(--color-bg-subtle);
  color: var(--color-text);
}

.btn-danger {
  background: var(--color-danger-500);
  color: var(--color-text-inverse);
  border-color: var(--color-danger-600);
  box-shadow: var(--shadow-xs);
}

.btn-danger:hover:not(:disabled) {
  background: var(--color-danger-600);
  color: var(--color-text-inverse);
}

.btn-sm {
  padding: 7px 11px;
  font-size: var(--text-xs);
  border-radius: var(--radius-sm);
  gap: 5px;
}

.btn-lg {
  padding: 12px 20px;
  font-size: var(--text-base);
  border-radius: var(--radius-md);
}

.btn-icon {
  padding: 6px;
  min-width: 30px;
  min-height: 30px;
  border-radius: var(--radius-sm);
}

/* ==========================================================================
   Form Inputs & Field Groups
   ========================================================================== */
input,
textarea,
select {
  width: 100%;
  min-width: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  padding: 9px 12px;
  font-size: var(--text-sm);
  color: var(--color-text);
  transition:
    border-color var(--duration-fast) var(--ease-out),
    box-shadow var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out);
}

input:hover:not(:disabled),
textarea:hover:not(:disabled),
select:hover:not(:disabled) {
  border-color: var(--color-border-hover);
}

input:focus,
textarea:focus,
select:focus {
  border-color: var(--color-border-focus);
  box-shadow: var(--shadow-focus);
  outline: none;
}

input::placeholder,
textarea::placeholder {
  color: var(--color-text-muted);
}

textarea {
  min-height: 84px;
  resize: vertical;
  line-height: var(--leading-normal);
}

label,
.field-group {
  display: grid;
  gap: 6px;
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  color: var(--color-text-secondary);
}

.input-shell {
  position: relative;
  display: flex;
  align-items: center;
}

.input-shell input {
  padding-left: 36px;
}

.input-shell.has-trailing input {
  padding-right: 38px;
}

.input-leading-icon {
  position: absolute;
  left: 12px;
  color: var(--color-text-muted);
  pointer-events: none;
  flex-shrink: 0;
}

.input-trailing-btn {
  position: absolute;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  border-radius: var(--radius-xs);
  cursor: pointer;
  transition:
    color var(--duration-fast),
    background-color var(--duration-fast);
}

.input-trailing-btn:hover {
  color: var(--color-text);
  background: var(--color-bg-subtle);
}

.field-error {
  font-size: var(--text-xs);
  color: var(--color-danger-text);
}

/* ==========================================================================
   Badges & Chips
   ========================================================================== */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: var(--weight-medium);
  padding: 2px 8px;
  border-radius: var(--radius-full);
  white-space: nowrap;
  line-height: 1.45;
  border: 1px solid transparent;
}

.badge-low {
  background: var(--color-priority-low-bg);
  color: var(--color-priority-low);
}

.badge-medium {
  background: var(--color-priority-medium-bg);
  color: var(--color-priority-medium);
}

.badge-high {
  background: var(--color-priority-high-bg);
  color: var(--color-priority-high);
}

.badge-urgent {
  background: var(--color-priority-urgent-bg);
  color: var(--color-priority-urgent);
}

.badge-label,
.badge-label {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  border-color: var(--color-border-strong);
}

.badge-role {
  background: var(--color-label-bg);
  color: var(--color-label-text);
  border-color: var(--color-label-border);
}

.badge-comment {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  border-color: var(--color-border);
}

.badge-overdue {
  background: var(--color-due-overdue-bg);
  color: var(--color-due-overdue);
  border-color: var(--color-due-overdue-border);
}

.badge-due-soon {
  background: var(--color-due-soon-bg);
  color: var(--color-due-soon);
  border-color: var(--color-due-soon-border);
}

.badge-upcoming {
  background: var(--color-due-upcoming-bg);
  color: var(--color-due-upcoming);
  border-color: var(--color-due-upcoming-border);
}

.meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  padding: 2px 10px;
}

.avatar-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-full);
  background: var(--color-primary-500);
  color: var(--color-text-inverse);
  font-family: var(--font-heading);
  font-size: 0.6875rem;
  font-weight: var(--weight-bold);
  letter-spacing: 0.02em;
  flex-shrink: 0;
}

.avatar-chip.avatar-sm {
  width: 32px;
  height: 32px;
  font-size: 0.75rem;
}

/* ==========================================================================
   Skeletons, Spinners & Full-Page Loaders
   ========================================================================== */
.skeleton {
  background: linear-gradient(
    90deg,
    var(--color-border) 25%,
    var(--color-surface-sunken) 50%,
    var(--color-border) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.4s infinite ease-in-out;
  border-radius: var(--radius-md);
}

.skeleton-text {
  height: 14px;
  width: 70%;
  margin-bottom: var(--space-2);
}

.skeleton-title {
  height: 24px;
  width: 55%;
  margin-bottom: var(--space-3);
}

.skeleton-card {
  height: 156px;
  border-radius: var(--radius-xl);
}

.spinner {
  display: inline-block;
  width: 18px;
  height: 18px;
  border: 2px solid var(--color-border-strong);
  border-top-color: var(--color-primary-500);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

.spinner-sm {
  width: 14px;
  height: 14px;
  border-width: 2px;
}

.spinner-lg {
  width: 28px;
  height: 28px;
  border-width: 2.5px;
}

.btn-primary .spinner {
  border-color: rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
}

.page-loader {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: var(--space-6);
  background:
    radial-gradient(ellipse 70% 50% at 50% 0%, var(--color-brand-glow), transparent 65%),
    var(--color-bg);
}

.page-loader-card {
  width: min(420px, 100%);
  display: grid;
  justify-items: center;
  gap: var(--space-4);
  padding: var(--space-10) var(--space-6);
  text-align: center;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-lg);
}

.page-loader-emblem {
  display: grid;
  place-items: center;
}

.page-loader-card.is-error {
  border-color: var(--color-danger-100);
}

.page-loader-status-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-lg);
}

.page-loader-card h1 {
  margin: 0;
  font-size: var(--text-2xl);
}

.page-loader-card p {
  margin: 0;
  max-width: 34ch;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  line-height: var(--leading-relaxed);
}

.page-loader-bar {
  width: min(210px, 70%);
  height: 3px;
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--color-border);
}

.page-loader-bar span {
  display: block;
  width: 42%;
  height: 100%;
  border-radius: inherit;
  background: var(--color-primary-500);
  animation: pageLoaderSweep 1.2s var(--ease-out) infinite;
}

.page-loader-actions {
  margin-top: var(--space-2);
}

.status-badge-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-xl);
  background: var(--color-label-bg);
  color: var(--color-primary-500);
  border: 1px solid var(--color-label-border);
}

.status-badge-danger {
  background: var(--color-danger-50);
  color: var(--color-danger-500);
  border-color: var(--color-danger-100);
}

/* ==========================================================================
   Toast Notifications
   ========================================================================== */
.toast-container {
  position: fixed;
  bottom: var(--space-5);
  right: var(--space-5);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  pointer-events: none;
}

.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  padding: 12px 14px;
  box-shadow: var(--shadow-lg);
  min-width: 280px;
  max-width: 400px;
  position: relative;
  overflow: hidden;
  animation: slideInRight var(--duration-normal) var(--ease-out);
}

.toast-icon {
  flex-shrink: 0;
  color: var(--color-primary-500);
}

.toast-success .toast-icon {
  color: var(--color-success);
}

.toast-error .toast-icon {
  color: var(--color-danger-500);
}

.toast-message {
  flex: 1;
  font-size: var(--text-sm);
  color: var(--color-text);
  line-height: var(--leading-snug);
}

.toast-close {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: var(--color-text-muted);
  border-radius: var(--radius-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.toast-close:hover {
  color: var(--color-text);
  background: var(--color-bg-subtle);
}

.toast-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--color-primary-500);
  transform-origin: left;
  animation: progressShrink 3.8s linear forwards;
}

.toast-error .toast-progress {
  background: var(--color-danger-500);
  animation-duration: 5.2s;
}

.toast-success .toast-progress {
  background: var(--color-success);
}

/* ==========================================================================
   Modals & Dialogs
   ========================================================================== */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 11, 0.56);
  backdrop-filter: blur(6px);
  z-index: var(--z-modal);
  display: grid;
  place-items: center;
  padding: var(--space-4);
  animation: fadeIn var(--duration-fast) var(--ease-out);
}

.modal {
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  width: 100%;
  max-height: 90dvh;
  overflow-y: auto;
  animation: slideUpModal var(--duration-normal) var(--ease-out);
}

.modal-sm {
  max-width: 420px;
}

.modal-md {
  max-width: 520px;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-6) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.modal-header h2 {
  font-size: var(--text-lg);
}

.modal-subtitle {
  margin-top: 3px;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.modal-body {
  padding: var(--space-5) var(--space-6) var(--space-6);
}

.modal-footer {
  margin-top: var(--space-5);
  display: flex;
  gap: var(--space-2);
  justify-content: flex-end;
}

.confirm-dialog-body {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.confirm-dialog-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  background: var(--color-danger-50);
  color: var(--color-danger-500);
  flex-shrink: 0;
}

.confirm-dialog-message {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}

.prompt-dialog-form {
  display: grid;
  gap: var(--space-3);
}

.field-label {
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  color: var(--color-text-secondary);
}

/* ==========================================================================
   App Shell & Topbar Navigation
   ========================================================================== */
.app-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.topbar {
  height: var(--topbar-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: 0 clamp(var(--space-4), 3vw, var(--space-8));
  background: var(--color-surface-overlay);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  backdrop-filter: blur(12px);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  text-decoration: none;
  color: var(--color-text);
  flex-shrink: 0;
}

.brand:hover {
  color: var(--color-text);
}

.brand-name {
  font-family: var(--font-heading);
  font-size: 1.0625rem;
  font-weight: var(--weight-bold);
  letter-spacing: -0.03em;
}

.topbar-divider {
  width: 1px;
  height: 20px;
  background: var(--color-border-strong);
  flex-shrink: 0;
}

.topbar-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  color: var(--color-text-secondary);
  text-decoration: none;
  transition:
    background-color var(--duration-fast),
    color var(--duration-fast);
}

.nav-pill:hover {
  background: var(--color-bg-subtle);
  color: var(--color-text);
}

.nav-pill.active {
  background: var(--color-label-bg);
  color: var(--color-label-text);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.live-indicator {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--color-text-secondary);
}

.live-indicator.is-live {
  border-color: var(--color-success-border);
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-success);
  animation: pulseSoft 2.4s ease-in-out infinite;
}

.live-dot.offline {
  background: var(--color-warning);
  animation: none;
}

.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition:
    background-color var(--duration-fast),
    border-color var(--duration-fast),
    color var(--duration-fast);
}

.theme-toggle:hover {
  background: var(--color-bg-subtle);
  border-color: var(--color-border-hover);
  color: var(--color-text);
}

.topbar-user {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 3px 10px 3px 4px;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  max-width: 180px;
}

.topbar-user-name {
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mobile-menu-toggle {
  display: none;
}

.mobile-drawer {
  display: none;
}

/* ==========================================================================
   Organization Switcher
   ========================================================================== */
.org-switcher {
  position: relative;
}

.org-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  cursor: pointer;
  max-width: 220px;
  transition:
    border-color var(--duration-fast),
    background-color var(--duration-fast);
}

.org-trigger:hover,
.org-trigger.open {
  border-color: var(--color-border-hover);
  background: var(--color-surface-hover);
}

.org-trigger-icon {
  display: inline-flex;
  color: var(--color-primary-500);
  flex-shrink: 0;
}

.org-trigger-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.org-trigger-chevron {
  color: var(--color-text-muted);
  flex-shrink: 0;
  transition: transform var(--duration-instant) var(--ease-out);
}

.org-trigger.open .org-trigger-chevron {
  transform: rotate(180deg);
  color: var(--color-primary-500);
}

.org-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 280px;
  width: min(280px, calc(100vw - 32px));
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  padding: 6px;
  z-index: var(--z-dropdown);
  animation: dropdownReveal var(--duration-instant) var(--ease-out) both;
}

.org-menu-label {
  padding: 6px 10px 4px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.org-menu-empty {
  padding: 8px 10px;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  line-height: var(--leading-normal);
}

.org-menu-list {
  list-style: none;
  display: grid;
  gap: 2px;
  max-height: 220px;
  overflow-y: auto;
}

.org-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text);
  font-size: var(--text-sm);
  text-align: left;
  cursor: pointer;
}

.org-menu-item:hover {
  background: var(--color-bg-subtle);
}

.org-menu-item.selected {
  background: var(--color-label-bg);
  color: var(--color-label-text);
  font-weight: var(--weight-medium);
}

.org-menu-item-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.org-menu-item-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.org-menu-item-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.org-role-tag {
  font-family: var(--font-mono);
  font-size: 0.625rem;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.org-menu-divider {
  height: 1px;
  background: var(--color-border);
  margin: 6px 4px;
}

.org-menu-action {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  text-decoration: none;
  cursor: pointer;
}

.org-menu-action:hover {
  background: var(--color-bg-subtle);
  color: var(--color-text);
}

.org-create-form {
  padding: 6px;
  display: grid;
  gap: 8px;
}

.org-create-actions {
  display: flex;
  gap: 6px;
}

/* ==========================================================================
   Error & Status Banners
   ========================================================================== */
.error,
.error-banner {
  background: var(--color-danger-50);
  color: var(--color-danger-text);
  padding: 10px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-danger-100);
  line-height: var(--leading-snug);
  font-size: var(--text-sm);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  animation: fadeDown var(--duration-normal) var(--ease-out);
}

.error-banner {
  margin: var(--space-4) clamp(var(--space-4), 3vw, var(--space-8)) 0;
  /* Stay visible when a save fails further down a long board. */
  position: sticky;
  top: calc(var(--topbar-height) + var(--space-3));
  z-index: calc(var(--z-sticky) - 1);
  background:
    linear-gradient(var(--color-danger-50), var(--color-danger-50)), var(--color-surface-raised);
}

.error-banner-content,
.error-banner-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.status-banner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 10px 12px;
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
}

.status-success {
  background: var(--color-success-bg);
  color: var(--color-success);
  border: 1px solid var(--color-success-border);
}

/* ==========================================================================
   Auth Page + Interactive 3D Spatial Canvas
   ========================================================================== */
.auth-page {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: 1.12fr 0.88fr;
  background: var(--color-bg);
}

.auth-showcase {
  background:
    radial-gradient(ellipse 90% 65% at 15% 15%, rgba(16, 185, 129, 0.2), transparent 55%),
    radial-gradient(ellipse 65% 60% at 85% 90%, rgba(15, 118, 110, 0.24), transparent 60%), #0a1512;
  color: #edf2ef;
  padding: clamp(28px, 4.5vw, 56px);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  border-right: 1px solid rgba(52, 211, 153, 0.14);
}

.auth-showcase::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(209, 250, 229, 0.08) 1px, transparent 1px);
  background-size: 26px 26px;
  mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.65), transparent 88%);
  pointer-events: none;
}

.auth-showcase-inner {
  position: relative;
  z-index: 1;
  width: min(560px, 100%);
  display: grid;
  gap: var(--space-6);
}

.auth-brand-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.auth-brand-wordmark {
  font-family: var(--font-heading);
  font-size: 1.125rem;
  font-weight: var(--weight-bold);
  letter-spacing: -0.025em;
  color: #ffffff;
}

.auth-headline-block .eyebrow {
  color: #5eead4;
  margin-bottom: var(--space-2);
}

.auth-headline-block h1 {
  color: #ffffff;
  font-size: clamp(1.9rem, 3.6vw, 2.85rem);
  line-height: 1.08;
  margin-bottom: var(--space-3);
}

.auth-accent-line {
  color: #34d399;
}

.auth-showcase-copy {
  color: #a7beb5;
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  max-width: 46ch;
}

.auth-canvas-stage {
  height: 290px;
  border-radius: var(--radius-xl);
  border: 1px solid rgba(94, 234, 212, 0.16);
  background: linear-gradient(160deg, rgba(16, 42, 35, 0.68), rgba(8, 20, 17, 0.86));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.06),
    0 20px 50px rgba(0, 0, 0, 0.35);
  overflow: hidden;
  position: relative;
}

.spatial-canvas-wrap {
  width: 100%;
  height: 100%;
  position: relative;
}

.spatial-canvas-el {
  display: block;
  width: 100%;
  height: 100%;
}

/* Static architectural fallback for WebGL/reduced-motion */
.spatial-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  padding: 20px;
}

.spatial-fallback-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  width: 100%;
  max-width: 440px;
}

.spatial-fallback-col {
  background: rgba(16, 42, 35, 0.72);
  border: 1px solid rgba(94, 234, 212, 0.18);
  border-radius: 12px;
  padding: 10px;
  display: grid;
  gap: 8px;
  align-content: start;
}

.spatial-fallback-col.col-elevated {
  transform: translateY(-6px);
  border-color: rgba(52, 211, 153, 0.38);
}

.spatial-fallback-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: #cbd5d1;
}

.spatial-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.dot-slate {
  background: #94a3b8;
}

.dot-emerald {
  background: #34d399;
}

.dot-teal {
  background: #2dd4bf;
}

.spatial-fallback-card {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 9px;
  display: grid;
  gap: 6px;
}

.spatial-fallback-card.card-highlight {
  background: rgba(15, 118, 110, 0.42);
  border-color: rgba(94, 234, 212, 0.35);
}

.spatial-pill {
  width: 24px;
  height: 5px;
  border-radius: 999px;
}

.pill-emerald {
  background: #34d399;
}

.pill-amber {
  background: #fbbf24;
}

.pill-coral {
  background: #fb7185;
}

.spatial-line {
  height: 5px;
  border-radius: 999px;
  background: rgba(237, 242, 239, 0.25);
}

.spatial-line.w-85 {
  width: 85%;
}

.spatial-line.w-80 {
  width: 80%;
}

.spatial-line.w-75 {
  width: 75%;
}

.spatial-line.w-70 {
  width: 70%;
}

.spatial-line.w-65 {
  width: 65%;
}

.spatial-line.w-60 {
  width: 60%;
}

.spatial-line.w-55 {
  width: 55%;
}

.spatial-line.w-50 {
  width: 50%;
}

.spatial-line.w-45 {
  width: 45%;
}

.auth-capability-list {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
}

.auth-capability-list li {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: var(--text-xs);
  color: #b4cac1;
}

.auth-capability-list svg {
  color: #34d399;
}

.auth-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: clamp(24px, 4vw, 48px);
  position: relative;
  background: var(--color-surface);
}

.auth-panel-top {
  position: absolute;
  top: 20px;
  left: clamp(20px, 4vw, 40px);
  right: clamp(20px, 4vw, 40px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.auth-mobile-brand {
  display: none;
  align-items: center;
  gap: 8px;
  font-family: var(--font-heading);
  font-size: var(--text-base);
  font-weight: var(--weight-bold);
  color: var(--color-text);
}

.auth-mode-switch {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: var(--radius-md);
  background: var(--color-surface-sunken);
  border: 1px solid var(--color-border-strong);
}

.auth-mode-switch a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 12px;
  min-height: 30px;
  border-radius: 7px;
  border: 1px solid transparent;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  white-space: nowrap;
  text-decoration: none;
  color: var(--color-text-muted);
  transition:
    background-color var(--duration-fast) var(--ease-out),
    border-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out),
    box-shadow var(--duration-fast) var(--ease-out);
}

.auth-mode-switch a:hover:not(.active) {
  color: var(--color-text);
  background: var(--color-surface-hover);
}

.auth-mode-switch a.active {
  background: var(--color-label-bg);
  color: var(--color-label-text);
  border-color: var(--color-label-border);
  box-shadow: var(--shadow-xs);
}

.auth-form {
  width: min(410px, 100%);
  margin: 56px auto 16px;
  display: grid;
  gap: var(--space-4);
  animation: fadeIn var(--duration-fast) var(--ease-out);
}

.auth-form-header h2 {
  font-size: var(--text-2xl);
  margin-bottom: 6px;
}

.auth-form-header p {
  font-size: var(--text-sm);
}

.password-rules {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: var(--color-bg);
  border: 1px solid var(--color-border);
}

.password-rules-hint {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  line-height: var(--leading-snug);
}

.password-checklist {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 10px;
}

.password-checklist li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.6875rem;
  color: var(--color-text-muted);
}

.password-checklist li.passed {
  color: var(--color-success);
  font-weight: var(--weight-medium);
}

.auth-submit {
  width: 100%;
  margin-top: 4px;
}

.auth-footer-link {
  text-align: center;
  font-size: var(--text-sm);
}

/* ==========================================================================
   Workspace Pages & Boards Dashboard
   ========================================================================== */
.page {
  width: min(1280px, 100%);
  margin: 0 auto;
  padding: clamp(24px, 4vw, 44px) clamp(var(--space-4), 3vw, var(--space-8)) var(--space-16);
}

.workspace-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-6);
  margin-bottom: var(--space-6);
}

.workspace-eyebrow-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
}

.workspace-hero h1 {
  margin-bottom: var(--space-2);
}

.workspace-hero-meta {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-shrink: 0;
}

.stat-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 7px;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-xs);
}

.stat-pill-value {
  font-family: var(--font-heading);
  font-size: var(--text-xl);
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.stat-pill-label {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

/* Creation Studio */
.create-studio {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: var(--space-5);
  box-shadow: var(--shadow-sm);
  margin-bottom: var(--space-6);
}

.create-studio-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.create-studio-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-heading);
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
}

.create-studio-icon {
  color: var(--color-primary-500);
}

.template-preview-pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.template-col-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px 3px 5px;
  border-radius: var(--radius-full);
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  font-size: 0.6875rem;
  color: var(--color-text-secondary);
}

.template-col-step {
  display: inline-grid;
  place-items: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  font-family: var(--font-mono);
  font-size: 0.625rem;
}

.board-create {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-3);
}

.board-create .custom-select-trigger,
.board-create .inline-form input,
.board-create .inline-form .btn {
  height: 40px;
}

.board-create .inline-form {
  flex: 1;
  min-width: 260px;
  margin: 0;
  max-width: none;
}

.inline-form {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: var(--space-4) 0;
}

.inline-form input {
  flex: 1;
  width: auto;
  min-width: 180px;
}

.inline-form p {
  flex-basis: 100%;
  font-size: var(--text-xs);
  color: var(--color-danger-text);
}

/* Custom Select */
.template-select {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 205px;
}

.template-select-label {
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-text-secondary);
}

.custom-select-container {
  position: relative;
  width: 100%;
}

.custom-select-sm {
  width: auto;
  min-width: 148px;
}

.custom-select-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color var(--duration-fast),
    box-shadow var(--duration-fast),
    background-color var(--duration-fast);
}

.custom-select-sm .custom-select-trigger {
  padding: 6px 11px;
  font-size: var(--text-xs);
  height: 36px;
}

.custom-select-trigger:hover:not(:disabled) {
  border-color: var(--color-border-hover);
  background: var(--color-surface-hover);
}

.custom-select-trigger.open {
  border-color: var(--color-primary-500);
  box-shadow: var(--shadow-focus);
}

.custom-select-trigger-content {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.custom-select-leading-icon {
  display: inline-flex;
  align-items: center;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.custom-select-value {
  overflow: hidden;
  text-overflow: ellipsis;
}

.custom-select-icon {
  color: var(--color-text-muted);
  transition: transform var(--duration-instant) var(--ease-out);
  flex-shrink: 0;
}

.custom-select-trigger.open .custom-select-icon {
  transform: rotate(180deg);
  color: var(--color-primary-500);
}

.custom-select-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: max(100%, 210px);
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  padding: 6px;
  list-style: none;
  z-index: var(--z-dropdown);
  animation: dropdownReveal var(--duration-instant) var(--ease-out) both;
}

.custom-select-align-right {
  left: auto;
  right: 0;
}

.custom-select-sm .custom-select-dropdown {
  min-width: max(100%, 190px);
}

.custom-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background-color var(--duration-fast);
}

.custom-select-option:hover {
  background: var(--color-bg-subtle);
}

.custom-select-option.selected {
  background: var(--color-label-bg);
  color: var(--color-label-text);
}

.custom-select-option-main {
  display: grid;
  gap: 2px;
}

.custom-select-option-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.custom-select-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.custom-select-dot.dot-low {
  background: var(--color-priority-low);
}

.custom-select-dot.dot-medium {
  background: var(--color-priority-medium);
}

.custom-select-dot.dot-high {
  background: var(--color-priority-high);
}

.custom-select-dot.dot-urgent {
  background: var(--color-priority-urgent);
}

.custom-select-option-label {
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
}

.custom-select-sm .custom-select-option-label,
.custom-select-portaled .custom-select-option-label {
  font-size: var(--text-xs);
}

.custom-select-option-meta {
  font-size: 0.6875rem;
  color: var(--color-text-muted);
}

.custom-select-check {
  color: var(--color-primary-500);
  flex-shrink: 0;
}

.custom-select-container.disabled {
  opacity: 0.5;
  pointer-events: none;
}

/* Native <select> styling for test-bound controls (CardForm Priority, Move to) */
.native-select-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.native-select-wrap select {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 32px;
  background-color: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
}

.native-select-wrap select option {
  background-color: var(--color-surface-raised);
  color: var(--color-text);
}

.native-select-chevron {
  position: absolute;
  right: 10px;
  color: var(--color-text-muted);
  pointer-events: none;
  transition: color var(--duration-fast);
}

.native-select-wrap:hover .native-select-chevron {
  color: var(--color-text);
}

.native-select-compact {
  width: auto;
  min-width: 120px;
  max-width: 185px;
}

.native-select-compact select {
  font-size: var(--text-xs);
  padding: 5px 28px 5px 9px;
  border-radius: var(--radius-xs);
}

.native-select-compact .native-select-chevron {
  right: 8px;
}

/* Boards Filter & View Toolbar */
.boards-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.search-field {
  position: relative;
  display: flex;
  align-items: center;
  width: min(340px, 100%);
}

.search-field-sm {
  width: min(260px, 100%);
}

.search-field input {
  padding-left: 34px;
  padding-right: 32px;
}

.search-field input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
}

.search-field-icon {
  position: absolute;
  left: 11px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.search-field-clear {
  position: absolute;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 1px solid transparent;
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  border-radius: var(--radius-full);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    border-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out),
    transform var(--duration-instant) var(--ease-out);
}

.search-field-clear:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
  border-color: var(--color-border-strong);
}

.search-field-clear:active {
  transform: scale(0.92);
}

.boards-toolbar-right {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.boards-count-hint {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.view-toggle {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: var(--radius-md);
  background: var(--color-surface-sunken);
  border: 1px solid var(--color-border-strong);
}

.view-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    border-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out),
    box-shadow var(--duration-fast) var(--ease-out);
}

.view-toggle-btn:hover:not(.active) {
  color: var(--color-text);
  background: var(--color-surface-hover);
}

.view-toggle-btn.active {
  background: var(--color-label-bg);
  color: var(--color-label-text);
  border-color: var(--color-label-border);
  box-shadow: var(--shadow-xs);
}

/* Board Grid & List */
.board-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: var(--space-4);
}

.board-list {
  display: grid;
  gap: var(--space-3);
}

.board-tile {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  padding: calc(var(--space-5) + 2px) var(--space-5) var(--space-5);
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  justify-content: space-between;
  gap: var(--space-3);
  box-shadow: var(--shadow-xs);
  transition:
    box-shadow var(--duration-normal) var(--ease-out),
    transform var(--duration-normal) var(--ease-out),
    border-color var(--duration-normal) var(--ease-out);
}

.board-tile-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  flex: 1;
}

.board-tile::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, var(--color-primary-500), var(--color-accent-400));
  opacity: 0.85;
  transition: opacity var(--duration-fast);
}

.board-tile:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-3px);
  border-color: var(--color-primary-400);
  color: inherit;
}

.board-tile:hover::before {
  opacity: 1;
}

.board-list .board-tile {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-5);
  padding: var(--space-4) var(--space-5);
}

.board-list .board-tile::before {
  right: auto;
  bottom: 0;
  width: 3px;
  height: auto;
}

.board-list .board-tile-top {
  justify-content: flex-start;
  gap: var(--space-3);
}

.board-list .board-tile-cta {
  margin-top: 0;
  flex-shrink: 0;
}

.board-list .board-tile p {
  margin: 0;
}

.board-tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.board-tile-kind {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.08em;
  color: var(--color-primary-500);
  font-weight: var(--weight-semibold);
}

.board-tile-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.6875rem;
  color: var(--color-text-muted);
}

.board-tile h2 {
  font-size: var(--text-lg);
  margin: 2px 0;
}

.board-tile p {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  flex: 1;
}

.board-tile-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: var(--space-2);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  color: var(--color-primary-500);
  transition: gap var(--duration-fast);
}

.board-tile:hover .board-tile-cta {
  gap: 10px;
}

/* Pagination */
.pagination {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  justify-content: center;
  margin-top: var(--space-8);
}

.pagination-status {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

/* Empty States */
.empty-state {
  text-align: center;
  padding: var(--space-12) var(--space-6);
  background: var(--color-surface);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-xl);
  display: grid;
  justify-items: center;
  gap: var(--space-3);
}

.empty-state-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: var(--radius-xl);
  background: var(--color-bg-subtle);
  color: var(--color-primary-500);
}

.empty-state h3 {
  font-size: var(--text-lg);
}

.empty-state p {
  max-width: 40ch;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

/* ==========================================================================
   Organization Settings Page & Share Panel
   ========================================================================== */
.settings-hero-card {
  margin-top: var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-4);
  box-shadow: var(--shadow-xs);
}

.settings-hero-main {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
}

.org-emblem {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-lg);
  background: var(--color-label-bg);
  color: var(--color-primary-500);
  border: 1px solid var(--color-label-border);
  flex-shrink: 0;
}

.settings-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin: 4px 0 8px;
}

.settings-meta-pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.settings-card {
  margin-top: var(--space-6);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  box-shadow: var(--shadow-xs);
}

.settings-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.settings-card-title {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.settings-card-title svg {
  margin-top: 3px;
  color: var(--color-primary-500);
}

.settings-card-title p {
  margin-top: 2px;
  font-size: var(--text-sm);
}

.share-error {
  color: var(--color-danger-text);
  font-size: var(--text-sm);
  margin-bottom: var(--space-3);
  padding: 10px 12px;
  background: var(--color-danger-50);
  border: 1px solid var(--color-danger-100);
  border-radius: var(--radius-md);
}

.share-org-note,
.create-studio-note {
  font-size: var(--text-sm);
  line-height: var(--leading-snug);
}

.share-org-note {
  margin-bottom: var(--space-3);
}

.create-studio-note {
  margin-top: var(--space-3);
}

.share-add-form {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
  align-items: center;
}

.share-add-form .input-shell {
  flex: 1 1 200px;
}

.share-add-form .share-email-input,
.share-add-form .custom-select-trigger,
.share-add-form .btn {
  height: 36px;
}

.share-role-select {
  width: auto;
  min-width: 108px;
  padding: 9px 10px;
}

.member-skeletons {
  display: grid;
  gap: var(--space-2);
}

.share-member-list {
  list-style: none;
  display: grid;
  gap: 2px;
}

.share-member-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.share-member-item:last-child {
  border-bottom: none;
}

.share-member-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.share-member-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.share-member-name {
  font-weight: var(--weight-medium);
  font-size: var(--text-sm);
}

.share-member-email {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  overflow: hidden;
  text-overflow: ellipsis;
}

.share-member-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

/* ==========================================================================
   Board Workspace & Kanban Columns
   ========================================================================== */
.board-page {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: var(--space-5) clamp(var(--space-4), 3vw, var(--space-8)) var(--space-6);
  min-width: 0;
}

.board-header-shell {
  display: grid;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.board-breadcrumb-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
  color: var(--color-text-muted);
  text-decoration: none;
}

.back-link:hover {
  color: var(--color-primary-500);
}

.board-meta-strip {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.board-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.board-heading-copy {
  min-width: 0;
  flex: 1;
}

.board-heading-copy h1 {
  font-size: var(--text-2xl);
}

.board-description {
  margin-top: 4px;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  max-width: 72ch;
}

.board-heading .actions {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
  align-items: center;
}

.board-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.board-filter-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  flex: 1;
}

.board-filter-controls .search-field-sm input,
.board-filter-controls .custom-select-trigger,
.board-filter-controls .btn {
  height: 36px;
}

.filter-reset-btn {
  height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  background: var(--color-danger-50);
  color: var(--color-danger-text);
  border: 1px solid var(--color-due-overdue-border);
  box-shadow: var(--shadow-xs);
  gap: 6px;
}

.filter-reset-btn:hover:not(:disabled) {
  background: var(--color-danger-100);
  border-color: var(--color-danger-500);
  color: var(--color-danger-text);
  box-shadow: var(--shadow-sm);
}

.board-toolbar-status {
  display: flex;
  align-items: center;
}

.board-hint {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.saving-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
  color: var(--color-primary-500);
}

.board-skeleton-lanes {
  display: flex;
  gap: var(--space-4);
  margin-top: var(--space-6);
  overflow-x: auto;
}

.board-skeleton-lane {
  flex: 0 0 320px;
  height: 360px;
  border-radius: var(--radius-xl);
}

/* Kanban Lanes */
.kanban {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  overflow-x: auto;
  padding: 2px 2px var(--space-6);
  flex: 1;
}

.column {
  flex: 0 0 var(--column-width);
  min-width: 0;
  background: var(--color-surface-sunken);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 14px;
  display: flex;
  flex-direction: column;
}

.column-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: 10px;
  padding: 2px 2px 8px;
  border-bottom: 1px solid var(--color-border);
}

.column-header h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  min-width: 0;
}

.column-accent-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-primary-500);
  flex-shrink: 0;
}

.column-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column-count {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: var(--weight-medium);
  color: var(--color-text-muted);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  padding: 1px 7px;
  font-variant-numeric: tabular-nums;
}

.column-header .actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.card-list {
  min-height: 54px;
  border-radius: var(--radius-md);
  transition:
    background-color var(--duration-fast) var(--ease-out),
    outline-color var(--duration-fast) var(--ease-out);
}

.drag-over {
  background: var(--drag-over-bg);
  outline: 1.5px dashed var(--drag-over-border);
  outline-offset: -2px;
}

.column-empty {
  padding: 18px 12px;
  text-align: center;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-2);
}

/* Task Card */
.task-card {
  position: relative;
  overflow: hidden;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 12px 13px 12px 16px;
  margin-bottom: 10px;
  box-shadow: var(--shadow-xs);
  transition:
    box-shadow var(--duration-fast) var(--ease-out),
    border-color var(--duration-fast) var(--ease-out),
    transform var(--duration-fast) var(--ease-out);
}

.task-card::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 3px;
  background: var(--color-priority-medium);
}

.task-card[data-priority='low']::before {
  background: var(--color-priority-low);
}

.task-card[data-priority='medium']::before {
  background: var(--color-priority-medium);
}

.task-card[data-priority='high']::before {
  background: var(--color-priority-high);
}

.task-card[data-priority='urgent']::before {
  background: var(--color-priority-urgent);
}

.task-card:hover {
  box-shadow: var(--shadow-sm);
  border-color: var(--color-border-hover);
}

.task-card.is-dragging {
  box-shadow: var(--shadow-lg);
  border-color: var(--color-primary-500);
}

.task-card.is-editing {
  border-color: var(--color-primary-500);
  box-shadow: var(--shadow-md);
}

.task-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 8px;
}

.drag-handle {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  padding: 3px 7px;
  color: var(--color-text-muted);
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xs);
  cursor: grab;
  touch-action: none;
  transition:
    background-color var(--duration-fast),
    color var(--duration-fast),
    border-color var(--duration-fast);
}

.drag-handle:hover:not(:disabled) {
  background: var(--color-label-bg);
  color: var(--color-label-text);
  border-color: var(--color-label-border);
}

.drag-handle:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.task-card-quick-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.task-card-quick-actions .btn-sm {
  padding: 4px 7px;
  font-size: 0.6875rem;
}

.task-delete-btn:hover:not(:disabled) {
  color: var(--color-danger-text);
  background: var(--color-danger-50);
}

.task-card h3 {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  line-height: var(--leading-snug);
  margin-bottom: 5px;
}

.description {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  white-space: pre-wrap;
  line-height: var(--leading-normal);
  margin-bottom: 8px;
}

.metadata {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 8px 0;
}

.move-select {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid var(--color-border);
  font-size: 0.6875rem;
  color: var(--color-text-muted);
}

/* Card Form & Comments */
.card-composer-heading {
  font-size: var(--text-sm);
  margin-bottom: 4px;
}

.card-form {
  display: grid;
  gap: 10px;
  margin-top: 6px;
}

.card-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-columns: minmax(0, 0.88fr) minmax(0, 1.12fr);
  gap: 8px;
}

.card-form-row input[type='date']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.72;
}

.card-form-row input[type='date']::-webkit-calendar-picker-indicator:hover {
  opacity: 1;
}

.card-form .actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.card-comments {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}

.card-comments-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-text-secondary);
  margin-bottom: 8px;
}

.comment-list {
  list-style: none;
  display: grid;
  gap: 6px;
  max-height: 200px;
  overflow-y: auto;
  margin-bottom: 10px;
}

.comment-item {
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 8px 10px;
}

.comment-text {
  font-size: var(--text-xs);
  color: var(--color-text);
  line-height: var(--leading-normal);
  word-break: break-word;
}

.comment-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
}

.comment-time {
  font-family: var(--font-mono);
  font-size: 0.625rem;
  color: var(--color-text-muted);
}

.comment-delete {
  opacity: 0.6;
  min-width: 24px;
  min-height: 24px;
}

.comment-item:hover .comment-delete,
.comment-delete:focus-visible {
  opacity: 1;
  color: var(--color-danger-text);
}

.comment-form {
  display: flex;
  gap: 6px;
  align-items: center;
}

.comment-input {
  flex: 1;
  padding: 7px 10px;
  font-size: var(--text-xs);
}

/* Add Card & New Column */
.add-card-button {
  width: 100%;
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: transparent;
  border: 1px dashed var(--color-border-strong);
  color: var(--color-text-secondary);
  border-radius: var(--radius-md);
  padding: 9px 12px;
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
  cursor: pointer;
  transition:
    border-color var(--duration-fast),
    color var(--duration-fast),
    background-color var(--duration-fast);
}

.add-card-button:hover:not(:disabled) {
  border-color: var(--color-primary-500);
  color: var(--color-primary-500);
  background: var(--color-label-bg);
}

.new-column {
  background: transparent;
  border-style: dashed;
  border-color: var(--color-border-strong);
}

.new-column h2 {
  font-size: var(--text-sm);
  margin-bottom: 4px;
}

.new-column .inline-form {
  margin: 6px 0 0;
  flex-direction: column;
  align-items: stretch;
}

.new-column .inline-form input {
  min-width: 0;
  width: 100%;
}

/* ==========================================================================
   Responsive Breakpoints (Desktop -> Tablet -> Mobile 320px)
   ========================================================================== */
@media (max-width: 960px) {
  .auth-page {
    grid-template-columns: 1fr;
  }

  .auth-panel {
    order: -1;
    padding: 20px var(--space-5) var(--space-8);
    border-bottom: 1px solid var(--color-border);
  }

  .auth-panel-top {
    position: static;
    margin-bottom: var(--space-6);
  }

  .auth-mobile-brand {
    display: inline-flex;
  }

  .auth-showcase {
    padding: var(--space-8) var(--space-5);
    border-right: none;
    border-bottom: 1px solid rgba(52, 211, 153, 0.14);
  }

  .auth-canvas-stage {
    height: 220px;
  }

  .auth-form {
    margin-top: 0;
  }

  .workspace-hero {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 768px) {
  .topbar-divider,
  .topbar-desktop-org,
  .topbar-nav,
  .topbar-user,
  .topbar-signout {
    display: none;
  }

  .mobile-menu-toggle {
    display: inline-flex;
  }

  .mobile-drawer {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-4);
    background: var(--color-surface-raised);
    border-bottom: 1px solid var(--color-border-strong);
    box-shadow: var(--shadow-md);
    animation: fadeDown var(--duration-fast) var(--ease-out);
  }

  .mobile-drawer-section {
    display: grid;
    gap: 6px;
  }

  .mobile-drawer .org-trigger {
    width: 100%;
    max-width: none;
    justify-content: space-between;
  }

  .mobile-drawer-label {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--color-text-muted);
  }

  .mobile-drawer-user {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .mobile-drawer-name {
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
  }

  .mobile-drawer-email {
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }

  .mobile-drawer-links {
    display: grid;
    gap: 4px;
  }

  .mobile-nav-link {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 10px;
    border-radius: var(--radius-md);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-text-secondary);
    text-decoration: none;
  }

  .mobile-nav-link.active {
    background: var(--color-label-bg);
    color: var(--color-label-text);
  }

  .mobile-drawer-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding-top: var(--space-3);
    border-top: 1px solid var(--color-border);
  }

  .column {
    flex-basis: 300px;
  }

  .board-filter-controls {
    width: 100%;
  }

  .board-filter-controls .custom-select {
    flex: 1 1 140px;
  }

  .board-filter-controls .custom-select-trigger {
    width: 100%;
    justify-content: space-between;
  }

  .filter-reset-btn {
    flex: 1 1 100%;
  }

  .search-field-sm {
    width: 100%;
  }

  .board-list .board-tile {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 480px) {
  .auth-panel-top {
    flex-wrap: wrap;
    gap: 10px;
  }

  .auth-mode-switch {
    order: 3;
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    text-align: center;
  }

  .auth-canvas-stage {
    height: 185px;
  }

  .password-checklist {
    grid-template-columns: 1fr;
  }

  .card-form-row {
    grid-template-columns: 1fr;
  }

  .board-heading .actions {
    width: 100%;
  }

  .board-heading .actions .btn {
    flex: 0 0 auto;
  }

  .column {
    flex-basis: min(286px, calc(100vw - 40px));
  }

  .toast-container {
    right: var(--space-3);
    left: var(--space-3);
    bottom: var(--space-3);
  }

  .toast {
    min-width: unset;
  }
}

@media (max-width: 350px) {
  .live-text {
    display: none;
  }

  .live-indicator {
    padding: 6px 8px;
  }
}

@media (pointer: coarse) {
  button,
  select,
  input {
    min-height: 40px;
  }

  .btn-icon {
    min-width: 36px;
    min-height: 36px;
  }
}

@media (hover: none) {
  .board-tile:hover,
  .task-card:hover {
    transform: none;
  }
}

/* ==========================================================================
   Scrollbars
   ========================================================================== */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: var(--color-border-strong);
  border-radius: var(--radius-full);
}

::-webkit-scrollbar-thumb:hover {
  background: var(--color-border-hover);
}

* {
  scrollbar-width: thin;
  scrollbar-color: var(--color-border-strong) transparent;
}
```

## 8. State management

Auth Context handles the account, restoration state, login, registration, logout, and unauthorized events. Board Context tracks the list, selected board, pending writes, errors, and live connection state.

Only one local mutation runs at a time. After writes, including conflicts or ambiguous network errors, the state reloads from REST. Sequence guards prevent older responses replacing newer selections. Socket events, window focus, and a periodic fallback refresh recover missed changes.

Superseded reads are cancelled. Requests have a 15-second deadline. Session revisions prevent old 401 responses from clearing a newer login. Open card edits retain their starting version; stale drafts stay visible but cannot overwrite newer data. Drag layouts stay fixed until drop/cancel. The dashboard uses bounded pagination.

### File: `client/src/features/auth/hooks/AuthContext.jsx`

```jsx
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { authApi } from '../auth.api';
import { errorMessage, errorStatus } from '@/utils/errors';
import { advanceSession } from '@/services/http';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const restoring = useRef(null);
  function invalidate() {
    restoring.current?.abort();
    advanceSession();
    return ++sequence.current;
  }
  async function restore() {
    const seq = invalidate();
    const controller = new AbortController();
    restoring.current = controller;
    setLoading(true);
    setError('');
    try {
      const data = await authApi.me({ signal: controller.signal });
      if (seq === sequence.current) setUser(data.user);
    } catch (err) {
      if (seq !== sequence.current || err.name === 'AbortError') return;
      setUser(null);
      if (errorStatus(err) !== 401) setError(errorMessage(err));
    } finally {
      if (seq === sequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    void restore();
    const expired = () => {
      invalidate();
      setUser(null);
      setLoading(false);
      setError('');
    };
    window.addEventListener('flowboard:unauthorized', expired);
    return () => {
      invalidate();
      window.removeEventListener('flowboard:unauthorized', expired);
    };
  }, []);
  const registerAccount = (input) => authApi.register(input);
  const signIn = async (input) => {
    const seq = invalidate();
    const data = await authApi.login(input);
    if (seq === sequence.current) {
      advanceSession();
      setUser(data.user);
      setLoading(false);
      setError('');
    }
  };
  const signOut = async () => {
    invalidate();
    try {
      await authApi.logout();
    } catch (err) {
      if (errorStatus(err) !== 401) throw err;
    }
    setUser(null);
    setLoading(false);
  };
  return (
    <AuthContext.Provider
      value={{ user, loading, error, restore, registerAccount, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
```

### File: `client/src/features/boards/hooks/BoardContext.jsx`

```jsx
import { createContext, useCallback, useContext, useEffect, useReducer, useRef } from 'react';
import { io } from 'socket.io-client';
import { boardsApi } from '../boards.api';
import { authApi } from '@/features/auth/auth.api';
import { socketOrigin } from '@/services/http';
import { errorMessage, errorStatus } from '@/utils/errors';
const BoardContext = createContext(null);
const initial = {
  boards: [],
  page: 1,
  pages: 1,
  total: 0,
  board: null,
  boardRole: null,
  loadingList: true,
  loadingBoard: false,
  busy: false,
  // Kept apart so a successful reload never hides a failed save.
  error: '',
  listError: '',
  boardError: '',
  live: false,
};
export function BoardProvider({ children }) {
  const [state, dispatch] = useReducer((old, patch) => ({ ...old, ...patch }), initial);
  const activeId = useRef(null);
  const sequence = useRef({ list: 0, board: 0 });
  const pending = useRef(false);
  const heldBoard = useRef(null);
  const notices = useRef([]);
  const mounted = useRef(true);
  const listPage = useRef(1);
  const requests = useRef({ list: null, board: null });
  const patch = useCallback((value) => {
    if (mounted.current) dispatch(value);
  }, []);
  const loadList = useCallback(
    async (page = listPage.current) => {
      listPage.current = page;
      requests.current.list?.abort();
      const controller = new AbortController();
      requests.current.list = controller;
      const seq = ++sequence.current.list;
      try {
        const {
          boards,
          page: currentPage = 1,
          pages = 1,
          total = 0,
        } = await boardsApi.boards(page, { signal: controller.signal });
        if (seq === sequence.current.list) {
          listPage.current = currentPage;
          patch({ boards, page: currentPage, pages, total, loadingList: false, listError: '' });
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (seq === sequence.current.list)
          patch({ listError: errorMessage(error), loadingList: false });
      }
    },
    [patch],
  );
  const loadBoard = useCallback(
    async (id = activeId.current) => {
      if (!id) return;
      requests.current.board?.abort();
      const controller = new AbortController();
      requests.current.board = controller;
      const seq = ++sequence.current.board;
      try {
        const { board, role } = await boardsApi.board(id, { signal: controller.signal });
        if (id === activeId.current && seq === sequence.current.board) {
          heldBoard.current = board;
          patch({ board, boardRole: role || null, loadingBoard: false, boardError: '' });
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (id === activeId.current && seq === sequence.current.board) {
          if (errorStatus(error) === 404) heldBoard.current = null;
          patch({
            boardError: errorMessage(error),
            loadingBoard: false,
            ...(errorStatus(error) === 404 ? { board: null } : {}),
          });
        }
      }
    },
    [patch],
  );
  const selectBoard = useCallback(
    (id) => {
      activeId.current = id;
      heldBoard.current = null;
      requests.current.board?.abort();
      ++sequence.current.board;
      patch({
        board: null,
        boardRole: null,
        loadingBoard: Boolean(id),
        error: '',
        boardError: '',
      });
      if (id) void loadBoard(id);
    },
    [loadBoard, patch],
  );
  const handleNotices = useCallback(
    (items) => {
      // Skip notices about a version this tab already has, such as our own saves.
      const fresh = items.filter(({ boardId, version }) => {
        const held = heldBoard.current;
        return !(held?._id === boardId && Number.isInteger(version) && version <= held.__v);
      });
      if (!fresh.length) return;
      void loadList();
      if (fresh.some(({ boardId }) => boardId === activeId.current)) void loadBoard();
    },
    [loadBoard, loadList],
  );
  const run = useCallback(
    async (operation) => {
      if (pending.current) return null;
      pending.current = true;
      patch({ busy: true, error: '' });
      let result = null;
      try {
        result = await operation();
      } catch (error) {
        patch({ error: errorMessage(error) });
      } finally {
        const saved = result?.board;
        if (saved && saved._id === activeId.current) {
          // The write already returned the saved board, so do not fetch it again.
          requests.current.board?.abort();
          ++sequence.current.board;
          heldBoard.current = saved;
          patch({ board: saved, loadingBoard: false });
          await loadList();
        } else {
          // Also reconcile after 409 conflicts or ambiguous network failures.
          await Promise.all([loadList(), loadBoard()]);
        }
        pending.current = false;
        patch({ busy: false });
        handleNotices(notices.current.splice(0));
      }
      return result;
    },
    [handleNotices, loadBoard, loadList, patch],
  );
  useEffect(() => {
    mounted.current = true;
    void loadList();
    const socket = io(socketOrigin, {
      withCredentials: true,
      // Vercel WebSockets reject Engine.IO's default long-poll handshake.
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    });
    let active = true;
    let reconnectTimer;
    const retrySocket = () => {
      if (!active || reconnectTimer || socket.connected) return;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        if (active && !socket.connected) socket.connect();
      }, 10000);
    };
    const refresh = () => {
      if (active && !socket.connected) socket.connect();
      void loadList();
      void loadBoard();
    };
    socket.on('session:ready', () => {
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      patch({ live: true });
      refresh();
    });
    socket.on('boards:changed', (notice) => {
      // Wait for a running save: its result decides which notices are still news.
      if (pending.current) notices.current.push(notice);
      else handleNotices([notice]);
    });
    socket.on('connect_error', () => {
      patch({ live: false });
      retrySocket();
    });
    socket.on('disconnect', (reason) => {
      patch({ live: false });
      if (reason === 'io server disconnect') {
        void authApi
          .me()
          .then(() => {
            if (active) socket.connect();
          })
          .catch((error) => {
            if (errorStatus(error) !== 401) retrySocket();
          });
      }
    });
    // Re-fetch after a reconnect or missed event; REST remains the source of truth.
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      mounted.current = false;
      ++sequence.current.list;
      ++sequence.current.board;
      requests.current.list?.abort();
      requests.current.board?.abort();
      socket.disconnect();
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [handleNotices, loadList, loadBoard, patch]);
  return (
    <BoardContext.Provider
      value={{
        ...state,
        error: state.error || state.boardError || state.listError,
        run,
        selectBoard,
        loadList,
        loadBoard,
        changePage: (page) => {
          patch({ loadingList: true, error: '', listError: '' });
          void loadList(page);
        },
        clearError: () => patch({ error: '', boardError: '', listError: '' }),
      }}
    >
      {children}
    </BoardContext.Provider>
  );
}
export function useBoards() {
  const context = useContext(BoardContext);
  if (!context) throw new Error('useBoards must be used within BoardProvider');
  return context;
}
```

## 9. CRUD, card details, drag-and-drop, and live updates

Routes delegate HTTP concerns to controllers; services perform database operations. Every nested board operation first resolves a board owned by the signed-in user. Column/card schemas and operations remain within the boards module.

**Add card opens the same full-detail form used by editing:** title, description, priority, due date, and labels. Cancel creates nothing. Failed saves preserve the draft. The native drag button keeps its drag attributes while saving so keyboard focus can be restored. A Move to menu provides an alternative to dragging.

### File: `server/src/modules/boards/boards.routes.js`

```javascript
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { boardController } from './boards.controller.js';

export function boardRoutes(io) {
  const router = Router();
  const controller = boardController(io);

  router.use(requireAuth);
  router.get('/', controller.list);
  router.post('/', controller.create);

  // Every nested operation loads a board the user has access to (owner/editor/viewer).
  router.use('/:boardId', controller.loadAccessible);

  router.get('/:boardId', controller.get);
  router.patch('/:boardId', controller.update);
  router.delete('/:boardId', controller.remove);

  // --- Members ---
  router.get('/:boardId/members', controller.listMembers);
  router.post('/:boardId/members', controller.addMember);
  router.patch('/:boardId/members/:memberId', controller.changeMember);
  router.delete('/:boardId/members/:memberId', controller.removeMember);

  // --- Columns ---
  router.get('/:boardId/columns', controller.columns);
  router.get('/:boardId/columns/:columnId', controller.column);
  router.post('/:boardId/columns', controller.createColumn);
  router.patch('/:boardId/columns/:columnId', controller.updateColumn);
  router.delete('/:boardId/columns/:columnId', controller.deleteColumn);

  // --- Cards ---
  const cardsPath = '/:boardId/columns/:columnId/cards';
  router.get(cardsPath, controller.cards);
  router.get(`${cardsPath}/:cardId`, controller.card);
  router.post(cardsPath, controller.createCard);
  router.patch(`${cardsPath}/:cardId`, controller.updateCard);
  router.delete(`${cardsPath}/:cardId`, controller.deleteCard);

  router.post('/:boardId/cards/:cardId/move', controller.moveCard);

  // --- Comments ---
  const commentsPath = `${cardsPath}/:cardId/comments`;
  router.post(commentsPath, controller.addComment);
  router.delete(`${commentsPath}/:commentId`, controller.deleteComment);

  return router;
}
```

### File: `server/src/modules/boards/boards.controller.js`

```javascript
import { authenticatedUser } from '../../middleware/auth.middleware.js';
import { AppError } from '../../errors/AppError.js';
import {
  boardListInput,
  boardInput,
  columnInput,
  cardInput,
  commentInput,
  versionInput,
  withVersion,
  moveInput,
} from './boards.validation.js';
import { boardService, findColumn, findCard } from './boards.service.js';
import {
  listBoardMembers,
  addBoardMember,
  changeMemberRole,
  removeBoardMember,
} from './members.service.js';
import { getActiveMembership } from '../organizations/organizations.service.js';

function loadedBoard(req) {
  if (!req.board) throw new AppError(404, 'Board not found');
  return req.board;
}

/** Require at least editor role for write operations */
function requireEditor(req) {
  if (req.boardRole === 'viewer') {
    throw new AppError(403, 'Viewers cannot modify this board');
  }
}

/** Require owner role */
function requireOwner(req) {
  if (req.boardRole !== 'owner') {
    throw new AppError(403, 'Only the board owner can perform this action');
  }
}

export function boardController(io) {
  const service = boardService(io);
  return {
    list: async (req, res) => {
      const user = authenticatedUser(req);
      const query = boardListInput.parse(req.query);
      const active = await getActiveMembership(user);
      res.json(await service.list(user._id, query, active?.organization));
    },
    create: async (req, res) => {
      const user = authenticatedUser(req);
      const input = boardInput.parse(req.body);
      const active = await getActiveMembership(user);
      if (active?.role === 'viewer')
        throw new AppError(403, 'Viewers cannot create boards in this organization');
      const board = await service.create(user._id, input, active?.organization);
      res.status(201).json({ board });
    },

    /**
     * Load a board the user has access to (owner, editor, or viewer).
     * Sets req.board and req.boardRole for downstream handlers.
     */
    loadAccessible: async (req, _res, next) => {
      const { board, role } = await service.findAccessible(
        authenticatedUser(req)._id,
        req.params.boardId,
      );
      req.board = board;
      req.boardRole = role;
      next();
    },

    get: (req, res) => {
      const board = loadedBoard(req);
      res.json({ board, role: req.boardRole });
    },
    update: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(boardInput.partial()).parse(req.body);
      res.json({ board: await service.update(loadedBoard(req), input, version) });
    },
    remove: async (req, res) => {
      requireOwner(req);
      const { version } = versionInput.parse(req.body);
      await service.remove(loadedBoard(req), version);
      res.status(204).end();
    },

    // --- Columns ---
    columns: (req, res) => {
      res.json({ columns: loadedBoard(req).columns });
    },
    column: (req, res) => {
      res.json({ column: findColumn(loadedBoard(req), req.params.columnId) });
    },
    createColumn: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(columnInput).parse(req.body);
      res.status(201).json({ board: await service.createColumn(loadedBoard(req), input, version) });
    },
    updateColumn: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(columnInput).parse(req.body);
      res.json({
        board: await service.updateColumn(loadedBoard(req), req.params.columnId, input, version),
      });
    },
    deleteColumn: async (req, res) => {
      requireEditor(req);
      const { version } = versionInput.parse(req.body);
      res.json({
        board: await service.deleteColumn(loadedBoard(req), req.params.columnId, version),
      });
    },

    // --- Cards ---
    cards: (req, res) => {
      res.json({ cards: findColumn(loadedBoard(req), req.params.columnId).cards });
    },
    card: (req, res) => {
      res.json({
        card: findCard(findColumn(loadedBoard(req), req.params.columnId), req.params.cardId),
      });
    },
    createCard: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(cardInput).parse(req.body);
      res.status(201).json({
        board: await service.createCard(loadedBoard(req), req.params.columnId, input, version),
      });
    },
    updateCard: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(cardInput.partial()).parse(req.body);
      res.json({
        board: await service.updateCard(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          input,
          version,
        ),
      });
    },
    deleteCard: async (req, res) => {
      requireEditor(req);
      const { version } = versionInput.parse(req.body);
      res.json({
        board: await service.deleteCard(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          version,
        ),
      });
    },
    moveCard: async (req, res) => {
      requireEditor(req);
      const input = moveInput.parse(req.body);
      res.json({ board: await service.moveCard(loadedBoard(req), req.params.cardId, input) });
    },
    addComment: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(commentInput).parse(req.body);
      res.status(201).json({
        board: await service.addComment(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          input,
          version,
        ),
      });
    },
    deleteComment: async (req, res) => {
      requireEditor(req);
      const { version } = versionInput.parse(req.body);
      res.json({
        board: await service.deleteComment(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          req.params.commentId,
          version,
        ),
      });
    },

    // --- Members ---
    listMembers: async (req, res) => {
      const members = await listBoardMembers(loadedBoard(req)._id);
      res.json({ members });
    },
    addMember: async (req, res) => {
      const { email, role } = req.body;
      if (!email || !role) throw new AppError(400, 'Email and role are required');
      const member = await addBoardMember(loadedBoard(req)._id, req.boardRole, email, role);
      res.status(201).json({ member });
    },
    changeMember: async (req, res) => {
      const { role } = req.body;
      if (!role) throw new AppError(400, 'Role is required');
      await changeMemberRole(loadedBoard(req)._id, req.boardRole, req.params.memberId, role);
      res.json({ success: true });
    },
    removeMember: async (req, res) => {
      await removeBoardMember(loadedBoard(req)._id, req.boardRole, req.params.memberId);
      res.status(204).end();
    },
  };
}
```

### File: `server/src/modules/boards/boards.service.js`

```javascript
import { Board } from './boards.model.js';
import { boardTemplates } from '@flowboard/shared/constants';
import { objectId } from './boards.validation.js';
import { AppError } from '../../errors/AppError.js';
import {
  createOwnerMembership,
  ensureOwnerMembership,
  getBoardUserIds,
  getUserBoardIds,
  getUserBoardRole,
  removeAllMemberships,
} from './members.service.js';
import { getOrgBoardRole, getOrgUserIds } from '../organizations/organizations.service.js';
// Weakest to strongest
const roleOrder = [null, 'viewer', 'editor', 'owner'];
const strongerRole = (a, b) => (roleOrder.indexOf(a) >= roleOrder.indexOf(b) ? a : b);
export function findColumn(board, id) {
  const found = board.columns.id(objectId.parse(id));
  if (!found) throw new AppError(404, 'Column not found');
  return found;
}
export function findCard(column, id) {
  const found = column.cards.id(objectId.parse(id));
  if (!found) throw new AppError(404, 'Card not found');
  return found;
}
export function findComment(card, id) {
  const found = card.comments.id(objectId.parse(id));
  if (!found) throw new AppError(404, 'Comment not found');
  return found;
}
function checkVersion(board, version) {
  if (board.__v !== version)
    throw new AppError(409, 'This board changed. Reload it and retry your action.');
}
export function boardService(io) {
  // Everyone who can open the board: its owner, direct members and organization members.
  const roomsFor = async (board) => {
    let userIds = [];
    try {
      userIds = (
        await Promise.all([getBoardUserIds(board._id), getOrgUserIds(board.organization)])
      ).flat();
    } catch {
      // Live notices are optional: the change is already saved, so never fail the request.
    }
    return [...new Set([board.owner, ...userIds].map((id) => `user:${id}`))];
  };
  const notify = async (board) => {
    // The version lets a tab ignore notices about changes it already has.
    const notice = { boardId: board._id.toString(), version: board.__v };
    io.to(await roomsFor(board)).emit('boards:changed', notice);
  };
  const save = async (board) => {
    await board.save();
    await notify(board);
    return board;
  };
  return {
    async list(userId, { page, limit }, organizationId) {
      // In an organization, its members see all of its boards (the caller checks membership).
      // In the personal workspace: boards shared with the user directly, plus boards they own.
      const filter = organizationId
        ? { organization: organizationId }
        : { $or: [{ _id: { $in: await getUserBoardIds(userId) } }, { owner: userId }] };
      const total = await Board.countDocuments(filter);
      const pages = Math.max(1, Math.ceil(total / limit));
      const currentPage = Math.min(page, pages);
      const boards = await Board.find(filter)
        .select('-columns')
        .sort({ updatedAt: -1, _id: -1 })
        .skip((currentPage - 1) * limit)
        .limit(limit)
        .lean();
      return { boards, page: currentPage, pages, total };
    },
    async create(owner, input, organizationId) {
      const { template: templateId, ...fields } = input;
      const template = boardTemplates.find((t) => t.id === templateId) || boardTemplates[0];
      const board = await Board.create({
        ...fields,
        owner,
        organization: organizationId || null,
        columns: template.columns.map((title) => ({ title })),
      });
      // Automatically create an owner membership entry
      await createOwnerMembership(board._id, owner);
      await notify(board);
      return board;
    },
    /**
     * Find a board the user has access to (any role), directly or through its organization.
     * When both apply, the stronger role counts.
     * Returns { board, role } so the controller can enforce permission checks.
     */
    async findAccessible(userId, id) {
      const boardId = objectId.parse(id);
      const board = await Board.findById(boardId);
      if (!board) throw new AppError(404, 'Board not found');
      let role = await getUserBoardRole(boardId, userId);
      if (!role && board.owner.equals(userId)) {
        // Owners of boards created before sharing existed have no membership entry yet.
        await ensureOwnerMembership(boardId, userId);
        role = 'owner';
      }
      if (role !== 'owner')
        role = strongerRole(role, await getOrgBoardRole(board.organization, userId));
      if (!role) throw new AppError(404, 'Board not found');
      return { board, role };
    },
    async update(board, input, version) {
      checkVersion(board, version);
      Object.assign(board, input);
      return save(board);
    },
    async remove(board, version) {
      checkVersion(board, version);
      const result = await Board.deleteOne({ _id: board._id, __v: version });
      if (!result.deletedCount)
        throw new AppError(409, 'This board changed. Reload it and retry your action.');
      // Look up who to tell before their memberships are removed.
      const rooms = await roomsFor(board);
      await removeAllMemberships(board._id);
      io.to(rooms).emit('boards:changed', { boardId: board._id.toString() });
    },
    async createColumn(board, input, version) {
      checkVersion(board, version);
      board.columns.push(input);
      return save(board);
    },
    async updateColumn(board, id, input, version) {
      checkVersion(board, version);
      Object.assign(findColumn(board, id), input);
      return save(board);
    },
    async deleteColumn(board, id, version) {
      checkVersion(board, version);
      findColumn(board, id).deleteOne();
      return save(board);
    },
    async createCard(board, columnId, input, version) {
      checkVersion(board, version);
      findColumn(board, columnId).cards.push(input);
      return save(board);
    },
    async updateCard(board, columnId, cardId, input, version) {
      checkVersion(board, version);
      Object.assign(findCard(findColumn(board, columnId), cardId), input);
      return save(board);
    },
    async deleteCard(board, columnId, cardId, version) {
      checkVersion(board, version);
      findCard(findColumn(board, columnId), cardId).deleteOne();
      return save(board);
    },
    async moveCard(board, cardId, input) {
      checkVersion(board, input.version);
      const source = findColumn(board, input.sourceColumnId);
      const target = findColumn(board, input.targetColumnId);
      const moving = findCard(source, cardId);
      const data = moving.toObject(); // Preserve ID, metadata and creation timestamp.
      moving.deleteOne();
      if (input.targetIndex > target.cards.length)
        throw new AppError(400, 'Destination index is out of range');
      target.cards.splice(input.targetIndex, 0, data);
      // Removing and inserting the card commit atomically in one document save.
      return save(board);
    },
    async addComment(board, columnId, cardId, input, version) {
      checkVersion(board, version);
      findCard(findColumn(board, columnId), cardId).comments.push(input);
      return save(board);
    },
    async deleteComment(board, columnId, cardId, commentId, version) {
      checkVersion(board, version);
      findComment(findCard(findColumn(board, columnId), cardId), commentId).deleteOne();
      return save(board);
    },
  };
}
```

### File: `server/src/modules/boards/boards.validation.js`

```javascript
export {
  boardListInput,
  boardInput,
  columnInput,
  cardInput,
  commentInput,
  objectId,
  versionInput,
  withVersion,
  moveInput,
} from '@flowboard/shared/schemas';
```

### File: `client/src/features/boards/components/CardComposer.jsx`

```jsx
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { CardForm } from './CardForm';

export function CardComposer({ columnTitle, busy, onSubmit }) {
  const [open, setOpen] = useState(false);

  if (!open)
    return (
      <button
        className="add-card-button"
        type="button"
        disabled={busy}
        aria-label={`Add card to ${columnTitle}`}
        onClick={() => setOpen(true)}
      >
        <Plus size={14} aria-hidden="true" />
        Add card
      </button>
    );

  return (
    <div className="task-card card-composer is-editing">
      <h3 className="card-composer-heading">New card</h3>
      <CardForm
        busy={busy}
        submitLabel="Create card"
        onSubmit={onSubmit}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
```

### File: `client/src/features/boards/components/CardForm.jsx`

```jsx
import { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { priorities } from '@shared/constants';
import { errorMessage } from '@/utils/errors';

export function CardForm({
  card = {},
  busy,
  stale = false,
  onSubmit,
  onCancel,
  submitLabel = 'Save card',
}) {
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const locked = busy || saving;
  const [input, setInput] = useState({
    title: card.title || '',
    description: card.description || '',
    priority: card.priority || 'medium',
    dueDate: card.dueDate?.slice(0, 10) || '',
    labels: (card.labels || []).join(', '),
  });

  const field = (key) => ({
    disabled: locked,
    value: input[key],
    onChange: (event) => setInput((old) => ({ ...old, [key]: event.target.value })),
  });

  const [error, setError] = useState('');

  return (
    <form
      className="card-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (locked || stale || pending.current) return;
        setError('');
        if (!input.title.trim()) {
          setError('Enter a card title.');
          return;
        }
        const labels = input.labels
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean);
        if (labels.length > 10 || labels.some((value) => value.length > 32)) {
          setError('Use up to 10 labels, each at most 32 characters.');
          return;
        }
        pending.current = true;
        setSaving(true);
        try {
          const success = await onSubmit({
            ...input,
            title: input.title.trim(),
            labels,
            dueDate:
              input.dueDate === card.dueDate?.slice(0, 10)
                ? card.dueDate
                : input.dueDate
                  ? `${input.dueDate}T00:00:00.000Z`
                  : null,
          });
          if (success) onCancel();
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          pending.current = false;
          setSaving(false);
        }
      }}
    >
      {stale && (
        <div className="error" role="status">
          This board changed while you were editing. Your draft is preserved. Copy any text you
          need, then cancel and reopen the card to review the latest details before saving.
        </div>
      )}
      <label>
        Card title
        <input autoFocus required maxLength={160} {...field('title')} />
      </label>
      <label>
        Description
        <textarea maxLength={5000} rows={3} {...field('description')} />
      </label>
      <div className="card-form-row">
        <label>
          Priority
          <div className="native-select-wrap">
            <select
              disabled={locked}
              value={input.priority}
              onChange={(event) => {
                const priority = priorities.find((value) => value === event.target.value);
                if (priority) setInput((old) => ({ ...old, priority }));
              }}
            >
              {priorities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <ChevronDown size={14} className="native-select-chevron" aria-hidden="true" />
          </div>
        </label>
        <label>
          Due date
          <input type="date" {...field('dueDate')} onInput={field('dueDate').onChange} />
        </label>
      </div>
      <label>
        Labels, separated by commas
        <input maxLength={340} placeholder="design, urgent, v2" {...field('labels')} />
      </label>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <div className="actions">
        <button className="btn btn-primary btn-sm" disabled={locked || stale}>
          {locked && <span className="spinner spinner-sm" aria-hidden="true" />}
          {locked ? 'Saving…' : submitLabel}
        </button>
        <button
          className="btn btn-secondary btn-sm"
          type="button"
          disabled={locked}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
```

### File: `client/src/features/boards/components/Kanban.jsx`

```jsx
import { useEffect, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import {
  Calendar,
  ChevronDown,
  GripVertical,
  MessageSquare,
  Pencil,
  Send,
  Tag,
  Trash2,
} from 'lucide-react';
import { boardsApi as api } from '../boards.api';
import { useBoards } from '../hooks/BoardContext';
import { CardComposer } from './CardComposer';
import { CardForm } from './CardForm';
import { TitleForm } from '@/components/common/TitleForm';
import { ConfirmDialog, PromptDialog } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastContext';
import { dueDateStatus, formatDueDate } from '@/utils/dates';

const priorityBadge = (priority) => {
  const map = {
    low: 'badge-low',
    medium: 'badge-medium',
    high: 'badge-high',
    urgent: 'badge-urgent',
  };
  return `badge ${map[priority] || 'badge-medium'}`;
};

const dueDateBadge = (status) => {
  const map = {
    overdue: 'badge-overdue',
    'due-soon': 'badge-due-soon',
    upcoming: 'badge-upcoming',
  };
  return `badge ${map[status] || ''}`;
};

function relativeTime(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function CardComments({ board, columnId, cardId, comments, run, busy, onRequestDelete }) {
  const [text, setText] = useState('');
  return (
    <div className="card-comments">
      <h4 className="card-comments-title">
        <MessageSquare size={13} aria-hidden="true" />
        Comments ({comments.length})
      </h4>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <li key={comment._id} className="comment-item">
              <p className="comment-text">{comment.text}</p>
              <div className="comment-meta">
                <time className="comment-time" dateTime={comment.createdAt}>
                  {relativeTime(comment.createdAt)}
                </time>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm comment-delete"
                  disabled={busy}
                  aria-label="Delete comment"
                  onClick={() => onRequestDelete(columnId, cardId, comment._id)}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        className="comment-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!text.trim() || busy) return;
          const saved = await run(() =>
            api.addComment(board._id, columnId, cardId, { text: text.trim() }, board.__v),
          );
          if (saved) setText('');
        }}
      >
        <input
          className="comment-input"
          aria-label="Add a comment"
          placeholder="Add a comment…"
          maxLength={1000}
          value={text}
          disabled={busy}
          onChange={(event) => setText(event.target.value)}
        />
        <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>
          <Send size={12} aria-hidden="true" />
          Post
        </button>
      </form>
    </div>
  );
}

const DEFAULT_FILTER = { query: '', priority: 'all', due: 'all' };

function matchesFilter(card, filter) {
  const q = filter.query?.trim().toLowerCase();
  if (q) {
    const inTitle = card.title.toLowerCase().includes(q);
    const inDesc = card.description?.toLowerCase().includes(q);
    const inLabels = card.labels?.some((l) => l.toLowerCase().includes(q));
    if (!inTitle && !inDesc && !inLabels) return false;
  }
  if (filter.priority && filter.priority !== 'all' && card.priority !== filter.priority) {
    return false;
  }
  if (filter.due && filter.due !== 'all') {
    if (dueDateStatus(card.dueDate) !== filter.due) return false;
  }
  return true;
}

export function Kanban({ board: currentBoard, readOnly = false, filter = DEFAULT_FILTER }) {
  const { run, busy, error } = useBoards();
  const toast = useToast();
  const [editing, setEditing] = useState(null);
  const [dragBoard, setDragBoard] = useState(null);
  const [renameColumn, setRenameColumn] = useState(null);
  const [confirmDeleteCol, setConfirmDeleteCol] = useState(null);
  const [confirmDeleteCard, setConfirmDeleteCard] = useState(null);
  const [confirmDeleteComment, setConfirmDeleteComment] = useState(null);

  const isFiltered =
    Boolean(filter.query?.trim()) ||
    (filter.priority && filter.priority !== 'all') ||
    (filter.due && filter.due !== 'all');

  useEffect(() => {
    if (
      editing &&
      !currentBoard.columns.some((column) => column.cards.some((card) => card._id === editing.id))
    ) {
      setEditing(null);
    }
  }, [currentBoard, editing]);

  // Auto-sync the editing version when only comments changed — not card content.
  useEffect(() => {
    if (!editing || editing.version === currentBoard.__v) return;
    const card = currentBoard.columns.flatMap((col) => col.cards).find((c) => c._id === editing.id);
    if (!card) return;
    const prev = editing.card;
    if (
      card.title === prev.title &&
      card.description === prev.description &&
      card.priority === prev.priority &&
      card.dueDate === prev.dueDate &&
      JSON.stringify(card.labels) === JSON.stringify(prev.labels)
    ) {
      setEditing({ id: editing.id, card: prev, version: currentBoard.__v });
    }
  }, [currentBoard, editing]);

  // Keep the drag layout and expected version stable until drop/cancel.
  const board = dragBoard || currentBoard;
  const move = (cardId, sourceColumnId, targetColumnId, targetIndex) =>
    run(() =>
      api.moveCard(board._id, cardId, { sourceColumnId, targetColumnId, targetIndex }, board.__v),
    );

  return (
    <>
      <DragDropContext
        onBeforeCapture={() => setDragBoard(currentBoard)}
        onDragEnd={({ draggableId, source, destination }) => {
          setDragBoard(null);
          if (
            !destination ||
            busy ||
            (source.droppableId === destination.droppableId && source.index === destination.index)
          )
            return;
          void move(draggableId, source.droppableId, destination.droppableId, destination.index);
        }}
      >
        <div className="kanban" aria-label="Board columns">
          {board.columns.map((column) => {
            const visibleCards = isFiltered
              ? column.cards.filter((card) => matchesFilter(card, filter))
              : column.cards;

            return (
              <section className="column" key={column._id}>
                <header className="column-header">
                  <h2>
                    <span className="column-accent-dot" aria-hidden="true" />
                    <span className="column-title-text">{column.title}</span>
                    <span className="column-count">{column.cards.length}</span>
                  </h2>
                  <div className="actions">
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          disabled={busy}
                          aria-label={`Rename column ${column.title}`}
                          title="Rename column"
                          onClick={() => setRenameColumn(column)}
                        >
                          <Pencil size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          disabled={busy}
                          aria-label={`Delete column ${column.title}`}
                          title="Delete column"
                          onClick={() => setConfirmDeleteCol(column)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </header>

                <Droppable droppableId={column._id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`card-list ${snapshot.isDraggingOver ? 'drag-over' : ''}`}
                    >
                      {visibleCards.length === 0 && !snapshot.isDraggingOver && (
                        <div className="column-empty">
                          {isFiltered ? 'No matching cards' : 'No cards yet'}
                        </div>
                      )}

                      {visibleCards.map((card, index) => {
                        const isEditingCard = editing?.id === card._id;
                        const dueStatus = dueDateStatus(card.dueDate);

                        return (
                          <Draggable
                            key={card._id}
                            draggableId={card._id}
                            index={index}
                            isDragDisabled={editing !== null || readOnly || isFiltered}
                            disableInteractiveElementBlocking
                          >
                            {(drag, dragSnapshot) => (
                              <article
                                className={`task-card ${isEditingCard ? 'is-editing' : ''} ${dragSnapshot.isDragging ? 'is-dragging' : ''}`}
                                data-priority={card.priority}
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                              >
                                <div className="task-card-top">
                                  {/* Keep handle attributes during save so the drag library can restore focus. */}
                                  <button
                                    type="button"
                                    className="drag-handle"
                                    disabled={busy || isFiltered}
                                    {...drag.dragHandleProps}
                                    aria-label={`Drag ${card.title}`}
                                  >
                                    <GripVertical size={13} aria-hidden="true" />
                                    <span>Drag</span>
                                  </button>

                                  {!isEditingCard && !readOnly && (
                                    <div className="task-card-quick-actions">
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        disabled={busy}
                                        onClick={() =>
                                          setEditing({ id: card._id, card, version: board.__v })
                                        }
                                      >
                                        <Pencil size={12} aria-hidden="true" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm task-delete-btn"
                                        disabled={busy}
                                        onClick={() =>
                                          setConfirmDeleteCard({
                                            columnId: column._id,
                                            cardId: card._id,
                                            title: card.title,
                                          })
                                        }
                                      >
                                        <Trash2 size={12} aria-hidden="true" />
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>

                                {isEditingCard ? (
                                  <>
                                    <CardForm
                                      card={editing.card}
                                      stale={editing.version !== currentBoard.__v}
                                      busy={busy}
                                      onCancel={() => setEditing(null)}
                                      onSubmit={(input) =>
                                        run(() =>
                                          api.updateCard(
                                            board._id,
                                            column._id,
                                            card._id,
                                            input,
                                            editing.version,
                                          ),
                                        )
                                      }
                                    />
                                    <CardComments
                                      board={currentBoard}
                                      columnId={column._id}
                                      cardId={card._id}
                                      comments={card.comments || []}
                                      run={run}
                                      busy={busy}
                                      onRequestDelete={(colId, cId, commentId) =>
                                        setConfirmDeleteComment({ colId, cardId: cId, commentId })
                                      }
                                    />
                                  </>
                                ) : (
                                  <>
                                    <h3>{card.title}</h3>
                                    {card.description && (
                                      <p className="description">{card.description}</p>
                                    )}
                                    <div className="metadata">
                                      <span className={priorityBadge(card.priority)}>
                                        {card.priority}
                                      </span>
                                      {dueStatus && (
                                        <time
                                          className={dueDateBadge(dueStatus)}
                                          dateTime={card.dueDate}
                                          data-due-status={dueStatus}
                                        >
                                          <Calendar size={11} aria-hidden="true" />
                                          {formatDueDate(card.dueDate)}
                                        </time>
                                      )}
                                      {card.labels.map((label, i) => (
                                        <span className="badge badge-label" key={`${label}-${i}`}>
                                          <Tag size={10} aria-hidden="true" />
                                          {label}
                                        </span>
                                      ))}
                                      {card.comments?.length > 0 && (
                                        <span className="badge badge-comment">
                                          <MessageSquare size={11} aria-hidden="true" />
                                          {card.comments.length}
                                        </span>
                                      )}
                                    </div>
                                    {!readOnly && (
                                      <label className="move-select">
                                        <span>Move to</span>
                                        <div className="native-select-wrap native-select-compact">
                                          <select
                                            aria-label={`Move ${card.title} to column`}
                                            disabled={busy}
                                            value={column._id}
                                            onChange={(event) => {
                                              const target = board.columns.find(
                                                (value) => value._id === event.target.value,
                                              );
                                              if (target)
                                                void move(
                                                  card._id,
                                                  column._id,
                                                  target._id,
                                                  target.cards.length,
                                                );
                                            }}
                                          >
                                            {board.columns.map((value) => (
                                              <option key={value._id} value={value._id}>
                                                {value.title}
                                              </option>
                                            ))}
                                          </select>
                                          <ChevronDown
                                            size={13}
                                            className="native-select-chevron"
                                            aria-hidden="true"
                                          />
                                        </div>
                                      </label>
                                    )}
                                  </>
                                )}
                              </article>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
                {!readOnly && (
                  <CardComposer
                    columnTitle={column.title}
                    busy={busy}
                    onSubmit={(input) =>
                      run(() => api.createCard(board._id, column._id, input, board.__v))
                    }
                  />
                )}
              </section>
            );
          })}
          {!readOnly && (
            <section className="column new-column">
              <h2>New column</h2>
              <TitleForm
                label="Add column"
                maxLength={80}
                busy={busy}
                onSubmit={(title) => run(() => api.createColumn(board._id, { title }, board.__v))}
              />
            </section>
          )}
        </div>
      </DragDropContext>

      <PromptDialog
        open={Boolean(renameColumn)}
        title="Rename column"
        label="Column name"
        initialValue={renameColumn?.title || ''}
        maxLength={80}
        submitLabel="Save name"
        busy={busy}
        error={error}
        onSubmit={async (title) => {
          const ok = await run(() =>
            api.updateColumn(board._id, renameColumn._id, { title }, board.__v),
          );
          if (ok) toast.success('Column renamed');
          return Boolean(ok);
        }}
        onClose={() => setRenameColumn(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCol)}
        title="Delete column"
        message={
          confirmDeleteCol
            ? `Delete "${confirmDeleteCol.title}" and all ${confirmDeleteCol.cards.length} cards inside it?`
            : ''
        }
        confirmLabel="Delete column"
        busy={busy}
        onConfirm={async () => {
          const col = confirmDeleteCol;
          setConfirmDeleteCol(null);
          const ok = await run(() => api.deleteColumn(board._id, col._id, board.__v));
          if (ok) toast.info(`Deleted column "${col.title}"`);
        }}
        onClose={() => setConfirmDeleteCol(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCard)}
        title="Delete card"
        message={confirmDeleteCard ? `Delete "${confirmDeleteCard.title}" from this column?` : ''}
        confirmLabel="Delete card"
        busy={busy}
        onConfirm={async () => {
          const target = confirmDeleteCard;
          setConfirmDeleteCard(null);
          const ok = await run(() =>
            api.deleteCard(board._id, target.columnId, target.cardId, board.__v),
          );
          if (ok) toast.info(`Deleted "${target.title}"`);
        }}
        onClose={() => setConfirmDeleteCard(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteComment)}
        title="Delete comment"
        message="Delete this comment permanently?"
        confirmLabel="Delete comment"
        busy={busy}
        onConfirm={async () => {
          const target = confirmDeleteComment;
          setConfirmDeleteComment(null);
          await run(() =>
            api.deleteComment(board._id, target.colId, target.cardId, target.commentId, board.__v),
          );
        }}
        onClose={() => setConfirmDeleteComment(null)}
      />
    </>
  );
}
```

## 10. API integration and errors

All paths below are under `/api`:

- POST `/auth/register`, POST `/auth/login`, GET `/auth/me`, POST `/auth/logout`.
- GET `/health` for liveness; GET `/ready` for database readiness (503 during an outage).
- GET/POST `/boards`; GET/PATCH/DELETE `/boards/:boardId`.
- GET/POST `/boards/:boardId/columns`; GET/PATCH/DELETE `/boards/:boardId/columns/:columnId`.
- GET/POST `/boards/:boardId/columns/:columnId/cards`; GET/PATCH/DELETE that path plus `/:cardId`.
- POST `/boards/:boardId/cards/:cardId/move` with source column, target column, target index, and version.

Writes to existing boards require `version: board.__v`. Board creation and nested creates return 201. Deleting a board and logout return 204. Other successful reads and updates return 200.

The board list accepts `page` (default 1) and `limit` (default 24, maximum 100), returning `{ boards, page, pages, total }`. Summaries exclude columns. See [the API contract](docs/architecture.md#api-contract).

The transport sends cookies and protection headers, handles empty 204 responses, preserves cancellation, and emits unauthorized events when a protected request returns 401. Components display loading, saving, and error states rather than discarding failed drafts.

### File: `client/src/services/http.js`

```javascript
const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const socketOrigin = new URL(base, window.location.origin).origin;
let sessionRevision = 0;
// Responses started under an older session must not sign out a newly logged-in user.
export const advanceSession = () => ++sessionRevision;
export class ApiError extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export async function request(path, { method = 'GET', body, signal, timeoutMs = 15000 } = {}) {
  const revision = sessionRevision;
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${base}${path}`, {
      method,
      signal: controller.signal,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Flowboard-Request': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null;
    if (response.status !== 204) {
      try {
        data = await response.json();
      } catch (error) {
        if (error.name === 'AbortError') throw error;
      }
    }
    if (!response.ok) {
      if (
        response.status === 401 &&
        revision === sessionRevision &&
        !['/auth/login', '/auth/register'].includes(path)
      ) {
        window.dispatchEvent(new Event('flowboard:unauthorized'));
      }
      const message =
        typeof data?.error === 'string' ? data.error : `Request failed (${response.status})`;
      throw new ApiError(response.status, message);
    }
    if (data === null && response.status !== 204)
      throw new ApiError(502, 'The server returned an invalid response');
    return data;
  } catch (error) {
    if (timedOut)
      throw new ApiError(
        408,
        'The request timed out. Refresh before retrying; your last change may have been saved.',
      );
    if (error instanceof ApiError) throw error;
    if (
      typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      error.name === 'AbortError'
    )
      throw error;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and retry.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
export const write = (path, method, body) => request(path, { method, body });
```

### File: `client/src/utils/errors.js`

```javascript
export const errorMessage = (error) =>
  typeof error === 'object' &&
  error !== null &&
  'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : 'Something went wrong. Please retry.';
export const errorStatus = (error) =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  typeof error.status === 'number'
    ? error.status
    : undefined;
```

### File: `client/src/features/auth/auth.api.js`

```javascript
import { request, write } from '@/services/http';
export const authApi = {
  register: (body) => write('/auth/register', 'POST', body),
  login: (body) => write('/auth/login', 'POST', body),
  me: (options) => request('/auth/me', options),
  logout: () => write('/auth/logout', 'POST', {}),
};
```

### File: `client/src/features/auth/index.js`

```javascript
export { authApi } from './auth.api';
export { AuthProvider, useAuth } from './hooks/AuthContext';
```

### File: `client/src/features/boards/boards.api.js`

```javascript
import { request, write } from '@/services/http';

const boardPath = (id) => `/boards/${id}`;
const colPath = (id, col) => `${boardPath(id)}/columns/${col}`;
const cardPath = (id, col, card) => `${colPath(id, col)}/cards/${card}`;
const commentPath = (id, col, card, comment) => `${cardPath(id, col, card)}/comments/${comment}`;
const memberPath = (id, memberId) => `${boardPath(id)}/members/${memberId}`;

export const boardsApi = {
  boards: (page = 1, options) => request(`/boards?page=${page}`, options),
  board: (id, options) => request(boardPath(id), options),
  createBoard: (input) => write('/boards', 'POST', input),
  updateBoard: (id, input, version) => write(boardPath(id), 'PATCH', { ...input, version }),
  deleteBoard: (id, version) => write(boardPath(id), 'DELETE', { version }),
  columns: (id) => request(`${boardPath(id)}/columns`),
  column: (id, col) => request(colPath(id, col)),
  createColumn: (id, input, version) =>
    write(`${boardPath(id)}/columns`, 'POST', { ...input, version }),
  updateColumn: (id, col, input, version) =>
    write(colPath(id, col), 'PATCH', { ...input, version }),
  deleteColumn: (id, col, version) => write(colPath(id, col), 'DELETE', { version }),
  cards: (id, col) => request(`${colPath(id, col)}/cards`),
  card: (id, col, card) => request(cardPath(id, col, card)),
  createCard: (id, col, input, version) =>
    write(`${colPath(id, col)}/cards`, 'POST', { ...input, version }),
  updateCard: (id, col, card, input, version) =>
    write(cardPath(id, col, card), 'PATCH', { ...input, version }),
  deleteCard: (id, col, card, version) => write(cardPath(id, col, card), 'DELETE', { version }),
  moveCard: (id, card, input, version) =>
    write(`${boardPath(id)}/cards/${card}/move`, 'POST', { ...input, version }),
  addComment: (id, col, card, input, version) =>
    write(`${cardPath(id, col, card)}/comments`, 'POST', { ...input, version }),
  deleteComment: (id, col, card, comment, version) =>
    write(commentPath(id, col, card, comment), 'DELETE', { version }),

  // --- Members ---
  listMembers: (id) => request(`${boardPath(id)}/members`),
  addMember: (id, email, role) => write(`${boardPath(id)}/members`, 'POST', { email, role }),
  changeMemberRole: (id, memberId, role) => write(memberPath(id, memberId), 'PATCH', { role }),
  removeMember: (id, memberId) => write(memberPath(id, memberId), 'DELETE', {}),
};
```

### File: `client/src/features/boards/index.js`

```javascript
export { boardsApi } from './boards.api';
export { BoardProvider, useBoards } from './hooks/BoardContext';
export { Kanban } from './components/Kanban';
export { ShareBoard } from './components/ShareBoard';
```

## 11. Environment variables

### File: `server/.env.example`

```text
# ── Flowboard Server Configuration ──────────────────────────
# Copy this file to .env and fill in values. Never commit .env.

NODE_ENV=development
PORT=4001
HOST=127.0.0.1

# Set only to the address/CIDR of your trusted reverse proxy (e.g. loopback for local nginx).
TRUST_PROXY=

# Defaults to true in production, false otherwise. Build the client first when true.
# SERVE_CLIENT=true

# MongoDB connection string.
# For Atlas, use: mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority
MONGODB_URI=mongodb://127.0.0.1:27017/flowboard_mern

# Client origin — MUST be HTTPS in production (required for __Host- cookie prefix).
CLIENT_ORIGIN=http://localhost:5173

# JWT signing secret — minimum 48 characters. Generate with: npm run setup
JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET_USING_NPM_RUN_SETUP
```

### File: `client/.env.example`

```text
# Public build-time value. Never put secrets in VITE_* variables.
VITE_API_URL=/api
# Used only by the Vite development proxy (not included in browser code).
API_PROXY_TARGET=http://127.0.0.1:4001
```

- Server `MONGODB_URI`: private MongoDB connection string. This project uses that name, not DATABASE_URL. Your Atlas database remains configured in the private file.
- Server `JWT_SECRET`: random secret, at least 48 characters. Setup generates it only when creating a new environment file.
- Server `CLIENT_ORIGIN`: exact origin with no trailing slash; default http://localhost:5173.
- Server `PORT`: default 4001.
- Server `HOST`: default 127.0.0.1; production binding depends on the host network.
- Server `TRUST_PROXY`: empty by default; allow only the real proxy IP/CIDR or local `loopback`.
- Server `SERVE_CLIENT`: defaults to true in production, false otherwise. Requires a client build when enabled.
- Server `NODE_ENV`: development/test/production; production cookies require HTTPS.
- Client `VITE_API_URL`: public API base, normally /api.
- Client `API_PROXY_TARGET`: development proxy target, normally http://127.0.0.1:4001.

Never put database credentials or session secrets in VITE_* variables. Restart the server after changing its environment; client build-time variables require a new build.

## 12. Install, run, and deploy

Use Node.js 24 or a compatible version at least 22.12. MongoDB must be reachable: use your configured Atlas database, or an installed local MongoDB service and its URI.

```powershell
cd 'C:\Akshat\bolt flowboard\Flowboard2\flowboard-mern'
npm.cmd ci
npm.cmd run setup
npm.cmd run dev
```

Open http://localhost:5173/register. The API health endpoint is http://localhost:4001/api/health. Keep the development process running; Ctrl+C stops both services. Restart with the same `npm run dev` command. Do not launch a second copy on occupied ports.

Setup preserves the existing client/server environment files. Your local database copy remains in `.local/mongodb`; this app uses the URI configured in `server/.env`. Earlier accounts and board IDs were not transferred to Atlas, as requested.

### File: `scripts/setup.mjs`

```javascript
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
for (const name of ['server/.env', 'client/.env']) {
  const target = new URL(name, root);
  if (existsSync(target)) {
    console.log(`Keeping existing ${name}`);
    continue;
  }
  let content = readFileSync(new URL(`${name}.example`, root), 'utf8');
  content = content.replace(
    'REPLACE_WITH_A_RANDOM_SECRET_USING_NPM_RUN_SETUP',
    randomBytes(48).toString('hex'),
  );
  writeFileSync(target, content, { flag: 'wx', mode: 0o600 });
  console.log(`Created ${fileURLToPath(target)}`);
}
```

For separate terminals, run `npm run dev -w server` and `npm run dev -w client`. Shared schemas are consumed directly from JavaScript; the server watcher watches them too.

```powershell
npm.cmd run check
npm.cmd run format:check
npm.cmd test
npm.cmd run build
npm.cmd start
```

`build` creates `client/dist`. `start` launches Node directly from `server/src/server.js`; there is no server build output. In production Express serves the built client and SPA deep links by default. Put an HTTPS reverse proxy in front with WebSocket upgrades and an explicit proxy allowlist. See [deployment and nginx instructions](docs/deployment.md). Vite preview is not a production API proxy.

For multi-instance deployments, use a shared rate-limit store and Socket.IO adapter, configure trusted proxies deliberately, and test backups and restores before launch.

For isolated browser acceptance, run `npm run smoke` and use `http://127.0.0.1:4002/register`. This creates a temporary MongoDB database and never copies Atlas data. Stop with Ctrl+C.

### File: `scripts/smoke.mjs`

```javascript
// Disposable browser acceptance environment; never reads the configured database URI.
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
const port = Number(process.env.SMOKE_PORT || 4002);
const mongo = await MongoMemoryServer.create();
Object.assign(process.env, {
  NODE_ENV: 'test',
  HOST: '127.0.0.1',
  PORT: String(port),
  MONGODB_URI: mongo.getUri('flowboard_browser_test'),
  CLIENT_ORIGIN: `http://127.0.0.1:${port}`,
  JWT_SECRET: randomBytes(48).toString('hex'),
  SERVE_CLIENT: 'true',
  TRUST_PROXY: '',
});
let io;
let disconnectDatabase;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  if (io) await new Promise((resolve) => io.close(resolve));
  await disconnectDatabase?.();
  await mongo.stop();
}
try {
  const db = await import('../server/src/config/db.js');
  disconnectDatabase = db.disconnectDatabase;
  await db.connectDatabase();
  const { createApplication } = await import('../server/src/app.js');
  const application = createApplication();
  io = application.io;
  await new Promise((resolve, reject) => {
    application.server.once('error', reject);
    application.server.listen(port, '127.0.0.1', resolve);
  });
  console.log(`Disposable Flowboard: http://127.0.0.1:${port}/register`);
  console.log('This database is temporary. Ctrl+C stops the server and removes its test data.');
  process.once('SIGINT', () => void stop());
  process.once('SIGTERM', () => void stop());
} catch (error) {
  console.error(`Smoke startup failed: ${error.name}`);
  await stop();
  process.exitCode = 1;
}
```

## 13. Verification, CI, and source checks

See [the verification record](docs/verification.md) and [complete audit report](docs/audit-report.md) for reviewed issues, fixes, test results and remaining deployment limits.

Tests use a disposable local MongoDB process and mock browser requests; they do not write to the configured Atlas database. The first server test run may download a MongoDB executable. CI runs the same checks, formatting, tests, build, and guide-regeneration verification.

### File: `scripts/check.mjs`

```javascript
import { readdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
function check(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', '.local', '.test-artifacts'].includes(item.name)) continue;
    const file = resolve(dir, item.name);
    if (item.isDirectory()) check(file);
    else if (['.js', '.mjs'].includes(extname(file))) {
      const result = spawnSync(process.execPath, ['--check', file], {
        stdio: 'inherit',
        windowsHide: true,
      });
      if (result.error) throw result.error;
      if (result.status !== 0) process.exit(result.status ?? 1);
    }
  }
}
check(root);
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error('Run this script using npm run check');
const lint = spawnSync(process.execPath, [npmCli, 'run', 'lint'], {
  stdio: 'inherit',
  windowsHide: true,
});
if (lint.error) throw lint.error;
process.exit(lint.status ?? 1);
```

### File: `.github/workflows/ci.yml`

```yaml
name: Flowboard checks
on:
  push:
  pull_request:

jobs:
  verify:
    runs-on: ubuntu-latest
    env:
      MONGOMS_VERSION: 7.0.24
      MONGOMS_DISABLE_POSTINSTALL: '1'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run check
      - run: npm run format:check
      - run: npm test
      - run: npm run build
      - run: npm run guide && git diff --exit-code -- README.md
```

### File: `eslint.config.js`

```javascript
import js from '@eslint/js';
import react from 'eslint-plugin-react';
import globals from 'globals';

export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '.local/**', '.test-artifacts/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,jsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react },
    rules: {
      'react/jsx-uses-vars': 'error',
      'react/jsx-uses-react': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
];
```

### File: `.prettierrc`

```text
{
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100
}
```

### File: `.prettierignore`

```text
node_modules
**/dist
.local
.test-artifacts
**/.env
package-lock.json
README.md
docs/guide.template.md
```

### File: `.gitignore`

```text
# Dependencies
node_modules/

# Build output
dist/

# Environment (secrets)
.env
.env.*
!.env.example

# Test artifacts
coverage/
.test-artifacts/

# Local dev state
.local/

# Logs
*.log

# OS files
.DS_Store
Thumbs.db

# IDE
.vscode/
.idea/
*.swp
*.swo
```

### File: `shared/tests/auth.test.js`

```javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { credentials, registration } from '../schemas/auth.js';
test('shared password validation preserves Node UTF-8 byte limits in browser-safe code', () => {
  for (const password of [
    'a'.repeat(7),
    'a'.repeat(8),
    'a'.repeat(72),
    'a'.repeat(73),
    '🧩'.repeat(18),
    '🧩'.repeat(19),
    'é'.repeat(36),
    'é'.repeat(37),
    'abcde\ud800'.repeat(9),
    'abcde\ud800'.repeat(10),
  ]) {
    const expected =
      password.length >= 8 && password.length <= 72 && Buffer.byteLength(password, 'utf8') <= 72;
    assert.equal(
      credentials.safeParse({ email: 'person@example.com', password }).success,
      expected,
    );
  }
});
test('registration passwords must start with a capital letter and include letters, a number, and a special character', () => {
  const base = { name: 'Alex', email: 'person@example.com' };
  assert.equal(registration.safeParse({ ...base, password: 'Testing123!safe' }).success, true);
  assert.equal(registration.safeParse({ ...base, password: 'testing123!safe' }).success, false);
  assert.equal(registration.safeParse({ ...base, password: 'TestingSafe!' }).success, false);
  assert.equal(registration.safeParse({ ...base, password: 'Testing123safe' }).success, false);
  assert.equal(registration.safeParse({ ...base, password: 'T1234567' }).success, false);
});
```

### File: `server/tests/api.test.js`

```javascript
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { io as clientIo } from 'socket.io-client';
const testSecret = randomBytes(48).toString('hex');
const testOrigin = 'http://localhost:5173';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = testSecret;
process.env.CLIENT_ORIGIN = testOrigin;
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/unused_test_placeholder';
const { createApplication } = await import('../src/app.js');
const { User } = await import('../src/modules/users/users.model.js');
const { Board } = await import('../src/modules/boards/boards.model.js');
const { BoardMember } = await import('../src/modules/boards/boardMember.model.js');
let mongo;
let app;
let server;
let io;
let origin;
const sockets = [];
const protect = (req) => req.set('X-Flowboard-Request', '1').set('Origin', testOrigin);
const register = (agent, name) =>
  protect(agent.post('/api/auth/register')).send({
    name,
    email: `${name}@example.com`,
    password: 'Testing123!safe',
  });
const registerAndLogin = async (agent, name) => {
  assert.equal((await register(agent, name)).status, 201);
  const response = await protect(agent.post('/api/auth/login')).send({
    email: `${name}@example.com`,
    password: 'Testing123!safe',
  });
  assert.equal(response.status, 200);
  return response;
};
const event = (socket, name) =>
  new Promise((resolve, reject) => {
    const done = (value) => {
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      socket.off(name, done);
      reject(new Error(`Timed out waiting for ${name}`));
    }, 5000);
    socket.once(name, done);
  });
const socketFor = (cookie) => {
  const socket = clientIo(origin, {
    autoConnect: false,
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Cookie: cookie, Origin: testOrigin },
  });
  sockets.push(socket);
  return socket;
};
before(async () => {
  mongo = await MongoMemoryServer.create();
  const { config } = await import('../src/config/env.js');
  config.MONGODB_URI = mongo.getUri('flowboard_test');
  const { connectDatabase } = await import('../src/config/db.js');
  await connectDatabase();
  ({ app, server, io } = createApplication());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  for (const socket of sockets) socket.disconnect();
  if (io) await new Promise((resolve) => io.close(() => resolve()));
  await mongoose.disconnect();
  await mongo?.stop();
});
test('registration, duplicate email, login, safe session response and logout revocation', async () => {
  const agent = request.agent(app);
  const response = await register(agent, 'alice');
  assert.equal(response.status, 201);
  assert.deepEqual(Object.keys(response.body.user).sort(), [
    '_id',
    'activeOrganization',
    'email',
    'name',
    'role',
  ]);
  assert.equal(response.headers['set-cookie'], undefined);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
  assert.equal((await agent.get('/api/boards')).status, 401);
  assert.equal((await register(request.agent(app), 'alice')).status, 409);
  assert.equal(
    (
      await protect(agent.post('/api/auth/login')).send({
        email: 'alice@example.com',
        password: 'wrong-password',
      })
    ).status,
    401,
  );
  const login = await protect(agent.post('/api/auth/login')).send({
    email: 'ALICE@example.com',
    password: 'Testing123!safe',
  });
  assert.equal(login.status, 200);
  assert.match(login.headers['set-cookie'][0], /HttpOnly/);
  assert.match(login.headers['set-cookie'][0], /SameSite=Lax/);
  const oldCookie = login.headers['set-cookie'][0].split(';')[0];
  assert.equal((await agent.get('/api/auth/me')).body.user._id, response.body.user._id);
  const socket = socketFor(oldCookie);
  const connected = event(socket, 'session:ready');
  socket.connect();
  await connected;
  const disconnected = event(socket, 'disconnect');
  assert.equal((await protect(agent.post('/api/auth/logout')).send({})).status, 204);
  await disconnected;
  assert.equal((await request(app).get('/api/auth/me').set('Cookie', oldCookie)).status, 401);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
});
test('board, column and card CRUD with order persistence and atomic cross-column moves', async () => {
  const agent = request.agent(app);
  await registerAndLogin(agent, 'bob');
  const response = await protect(agent.post('/api/boards')).send({ title: 'Launch' });
  assert.equal(response.status, 201);
  let board = response.body.board;
  const path = `/api/boards/${board._id}`;
  assert.equal((await agent.get('/api/boards')).body.boards.length, 1);
  assert.equal((await agent.get(path)).body.board.title, 'Launch');
  assert.equal((await agent.get(`${path}/columns`)).body.columns.length, 3);
  async function write(method, suffix, body = {}, expected = 200) {
    const result = await protect(agent[method](`${path}${suffix}`)).send({
      ...body,
      version: board.__v,
    });
    assert.equal(result.status, expected, JSON.stringify(result.body));
    if (result.body.board) board = result.body.board;
    return result;
  }
  await write('patch', '', { title: 'Product launch', description: 'September' });
  await write('post', '/columns', { title: 'Review' }, 201);
  const reviewId = board.columns.at(-1)._id;
  await write('patch', `/columns/${reviewId}`, { title: 'QA' });
  assert.equal((await agent.get(`${path}/columns/${reviewId}`)).body.column.title, 'QA');
  const sourceId = board.columns[0]._id;
  const targetId = board.columns[1]._id;
  for (const title of ['First', 'Second', 'Third'])
    await write('post', `/columns/${sourceId}/cards`, { title }, 201);
  const [first, second, third] = board.columns[0].cards;
  const firstPath = `/columns/${sourceId}/cards/${first._id}`;
  await write('patch', firstPath, {
    description: 'Keep this text',
    priority: 'high',
    labels: ['release'],
    dueDate: '2026-10-01T00:00:00.000Z',
  });
  assert.equal((await agent.get(`${path}${firstPath}`)).body.card.priority, 'high');
  assert.equal((await agent.get(`${path}/columns/${sourceId}/cards`)).body.cards.length, 3);
  await write('post', `/cards/${first._id}/move`, {
    sourceColumnId: sourceId,
    targetColumnId: sourceId,
    targetIndex: 2,
  });
  assert.deepEqual(
    board.columns[0].cards.map((card) => card._id),
    [second._id, third._id, first._id],
  );
  await write('post', `/cards/${first._id}/move`, {
    sourceColumnId: sourceId,
    targetColumnId: targetId,
    targetIndex: 0,
  });
  assert.equal(board.columns[0].cards.length, 2);
  assert.equal(board.columns[1].cards[0]._id, first._id);
  assert.equal(board.columns[1].cards[0].description, 'Keep this text');
  const persisted = (await agent.get(path)).body.board;
  assert.deepEqual(persisted.columns[1].cards, board.columns[1].cards);
  await write('delete', `/columns/${targetId}/cards/${first._id}`);
  assert.equal(board.columns[1].cards.length, 0);
  await write('delete', `/columns/${sourceId}`);
  assert.equal(
    board.columns.some((col) => col._id === sourceId),
    false,
  );
  await write('delete', '', {}, 204);
  assert.equal((await agent.get(path)).status, 404);
  assert.equal((await agent.get('/api/boards')).body.boards.length, 0);
});
test('ownership, malformed IDs, strict input, CSRF header and CORS checks', async () => {
  const owner = request.agent(app),
    stranger = request.agent(app);
  await registerAndLogin(owner, 'carol');
  await registerAndLogin(stranger, 'dave');
  const board = (await protect(owner.post('/api/boards')).send({ title: 'Private' })).body.board;
  const path = `/api/boards/${board._id}`;
  assert.equal((await stranger.get(path)).status, 404);
  assert.equal(
    (await protect(stranger.patch(path)).send({ title: 'Stolen', version: board.__v })).status,
    404,
  );
  assert.equal((await protect(stranger.delete(path)).send({ version: board.__v })).status, 404);
  assert.equal((await stranger.get(`${path}/columns/${board.columns[0]._id}/cards`)).status, 404);
  assert.equal((await stranger.get('/api/boards')).body.boards.length, 0);
  assert.equal((await request(app).get('/api/boards')).status, 401);
  assert.equal((await owner.get('/api/boards/not-an-id')).status, 400);
  assert.equal(
    (
      await protect(owner.patch(path)).send({
        owner: new mongoose.Types.ObjectId().toString(),
        version: board.__v,
      })
    ).status,
    400,
  );
  assert.equal(
    (await protect(owner.patch(path)).send({ title: '   ', version: board.__v })).status,
    400,
  );
  assert.equal((await owner.post('/api/boards').send({ title: 'CSRF' })).status, 403);
  assert.equal(
    (
      await protect(owner.post('/api/boards'))
        .set('Origin', 'https://evil.example')
        .send({ title: 'CSRF' })
    ).status,
    403,
  );
  assert.equal(
    (await protect(owner.post('/api/boards')).set('Content-Type', 'application/json').send('{'))
      .status,
    400,
  );
  const preflight = await request(app)
    .options('/api/boards')
    .set('Origin', testOrigin)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'X-Flowboard-Request,Content-Type');
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['access-control-allow-credentials'], 'true');
  assert.equal(preflight.headers['access-control-allow-origin'], testOrigin);
});
test('stale and simultaneous edits return 409; invalid moves never remove a card', async () => {
  const agent = request.agent(app);
  await registerAndLogin(agent, 'eve');
  let board = (await protect(agent.post('/api/boards')).send({ title: 'Concurrent' })).body.board;
  const path = `/api/boards/${board._id}`,
    col = board.columns[0]._id;
  const create = await protect(agent.post(`${path}/columns/${col}/cards`)).send({
    title: 'Keep me',
    version: board.__v,
  });
  assert.equal(create.status, 201);
  board = create.body.board;
  const id = board.columns[0].cards[0]._id;
  const badMove = await protect(agent.post(`${path}/cards/${id}/move`)).send({
    sourceColumnId: col,
    targetColumnId: col,
    targetIndex: 20,
    version: board.__v,
  });
  assert.equal(badMove.status, 400);
  assert.equal((await agent.get(path)).body.board.columns[0].cards[0]._id, id);
  const other = (await protect(agent.post('/api/boards')).send({ title: 'Other' })).body.board;
  assert.equal(
    (
      await protect(agent.post(`${path}/cards/${id}/move`)).send({
        sourceColumnId: col,
        targetColumnId: other.columns[0]._id,
        targetIndex: 0,
        version: board.__v,
      })
    ).status,
    404,
  );
  const results = await Promise.all(
    ['A', 'B'].map((title) => protect(agent.patch(path)).send({ title, version: board.__v })),
  );
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  assert.equal((await protect(agent.delete(path)).send({ version: board.__v })).status, 409);
  assert.equal((await agent.get(path)).body.board.columns[0].cards[0]._id, id);
});
test('real-time notifications require valid cookies and are isolated per user', async () => {
  const owner = request.agent(app),
    other = request.agent(app);
  const response = await registerAndLogin(owner, 'frank');
  const otherResponse = await registerAndLogin(other, 'grace');
  const socket = socketFor(response.headers['set-cookie'][0].split(';')[0]);
  const otherSocket = socketFor(otherResponse.headers['set-cookie'][0].split(';')[0]);
  const invalid = socketFor('flowboard=invalid');
  const rejected = event(invalid, 'connect_error');
  invalid.connect();
  await rejected;
  const exp = jwt.sign({ ver: 0 }, testSecret, {
    subject: response.body.user._id,
    expiresIn: -1,
    algorithm: 'HS256',
    issuer: 'flowboard-api',
    audience: 'flowboard-web',
  });
  assert.equal(
    (await request(app).get('/api/auth/me').set('Cookie', `flowboard=${exp}`)).status,
    401,
  );
  const connected = event(socket, 'session:ready'),
    otherConnected = event(otherSocket, 'session:ready');
  socket.connect();
  otherSocket.connect();
  await Promise.all([connected, otherConnected]);
  const leaked = [];
  otherSocket.on('boards:changed', (payload) => leaked.push(payload));
  const changed = event(socket, 'boards:changed');
  const board = (await protect(owner.post('/api/boards')).send({ title: 'Live' })).body.board;
  assert.deepEqual(await changed, { boardId: board._id, version: board.__v });
  // Give the independent socket's transport a turn to deliver any accidental broadcast.
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(leaked.length, 0);
});
test('UTF-8 password bounds and document limits are validated', async () => {
  const agent = request.agent(app);
  const password = await protect(agent.post('/api/auth/register')).send({
    name: 'Too long',
    email: 'long@example.com',
    password: '🧩'.repeat(25),
  });
  assert.equal(password.status, 400);
  const weak = await protect(agent.post('/api/auth/register')).send({
    name: 'Weak password',
    email: 'weak@example.com',
    password: 'password',
  });
  assert.equal(weak.status, 400);
  const board = new Board({
    owner: new mongoose.Types.ObjectId(),
    title: 'Limits',
    columns: Array.from({ length: 31 }, () => ({ title: 'Column' })),
  });
  await assert.rejects(board.validate());
  board.set('columns', [
    { title: 'Many', cards: Array.from({ length: 501 }, () => ({ title: 'Task' })) },
  ]);
  await assert.rejects(board.validate());
});

async function fixtureSession(name) {
  const user = await User.create({
    name,
    email: `${name}@example.com`,
    passwordHash: 'isolated-test-fixture',
  });
  const token = jwt.sign({ ver: 0 }, testSecret, {
    subject: user._id.toString(),
    expiresIn: 3600,
    algorithm: 'HS256',
    issuer: 'flowboard-api',
    audience: 'flowboard-web',
  });
  return { user, cookie: `flowboard=${token}` };
}

test('board pagination is bounded, ordered, owner-scoped, and clamps deleted/out-of-range pages', async () => {
  const { user, cookie } = await fixtureSession('pagination');
  const created = await Board.create(
    Array.from({ length: 25 }, (_, index) => ({ owner: user._id, title: `Page board ${index}` })),
  );
  await BoardMember.create(
    created.map((board) => ({ board: board._id, user: user._id, role: 'owner' })),
  );
  const first = await request(app).get('/api/boards').set('Cookie', cookie);
  assert.equal(first.status, 200);
  assert.equal(first.body.boards.length, 24);
  assert.equal(first.body.total, 25);
  assert.equal(first.body.pages, 2);
  assert.ok(
    first.body.boards.every(
      (board) => board.owner === user._id.toString() && board.columns === undefined,
    ),
  );
  const last = await request(app).get('/api/boards?page=2').set('Cookie', cookie);
  assert.equal(last.body.boards.length, 1);
  assert.ok(!first.body.boards.some((board) => board._id === last.body.boards[0]._id));
  await Board.deleteOne({ _id: last.body.boards[0]._id });
  const clamped = await request(app).get('/api/boards?page=2').set('Cookie', cookie);
  assert.equal(clamped.body.page, 1);
  for (const query of ['page=-1', 'limit=101', 'page=Infinity', 'page=1&page=2', 'unknown=1']) {
    assert.equal(
      (await request(app).get(`/api/boards?${query}`).set('Cookie', cookie)).status,
      400,
    );
  }
});

test('readiness reports database failures without leaking connection details', async (t) => {
  assert.equal((await request(app).get('/api/ready')).status, 200);
  const stub = t.mock.method(mongoose.connection.db, 'command', async () => {
    throw new Error('private database detail');
  });
  assert.equal((await request(app).get('/api/health')).status, 200);
  const response = await request(app).get('/api/ready');
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { success: false, status: 'unavailable' });
  stub.mock.restore();
  assert.equal((await request(app).get('/api/ready')).status, 200);
});

test('logout revokes a socket whose first authentication lookup was already in flight', async (t) => {
  const { user, cookie } = await fixtureSession('delayed-socket');
  const original = User.findById.bind(User);
  let release;
  let started;
  const captured = new Promise((resolve) => {
    started = resolve;
  });
  let first = true;
  t.mock.method(User, 'findById', (...args) => {
    if (!first) return original(...args);
    first = false;
    return {
      select: async (fields) => {
        const snapshot = await original(...args).select(fields);
        started();
        await new Promise((resolve) => {
          release = resolve;
        });
        return snapshot;
      },
    };
  });
  const socket = socketFor(cookie);
  const notifications = [];
  const ready = [];
  socket.on('boards:changed', (data) => notifications.push(data));
  socket.on('session:ready', () => ready.push(true));
  socket.connect();
  await captured;
  const { revokeSessions } = await import('../src/modules/auth/auth.service.js');
  await revokeSessions(user, io);
  const disconnected = event(socket, 'disconnect');
  release();
  await disconnected;
  io.to(`user:${user._id}`).emit('boards:changed', { boardId: 'private' });
  assert.equal(ready.length, 0);
  assert.equal(notifications.length, 0);
  assert.equal((await request(app).get('/api/auth/me').set('Cookie', cookie)).status, 401);
});

test('an authenticated socket disconnects when its token expires', async () => {
  const { user } = await fixtureSession('expiring-socket');
  const token = jwt.sign({ ver: 0 }, testSecret, {
    subject: user._id.toString(),
    expiresIn: 2,
    algorithm: 'HS256',
    issuer: 'flowboard-api',
    audience: 'flowboard-web',
  });
  const socket = socketFor(`flowboard=${token}`);
  const ready = event(socket, 'session:ready');
  socket.connect();
  await ready;
  assert.equal(await event(socket, 'disconnect'), 'io server disconnect');
});

test('API reconnects to MongoDB after the connection drops', async () => {
  const agent = request.agent(app);
  await registerAndLogin(agent, 'reconnect-user');
  assert.equal((await agent.get('/api/boards')).status, 200);
  await mongoose.disconnect();
  assert.equal(mongoose.connection.readyState, 0);
  assert.equal((await agent.get('/api/boards')).status, 200);
  assert.equal((await request(app).get('/api/ready')).status, 200);
});
test('boards created before sharing existed stay visible and editable for their owner only', async () => {
  const owner = request.agent(app),
    other = request.agent(app);
  const ownerId = (await registerAndLogin(owner, 'legacy-owner')).body.user._id;
  await registerAndLogin(other, 'legacy-other');
  // Written directly, without the membership entry that the API creates today.
  const legacy = await Board.create({ owner: ownerId, title: 'Before sharing', columns: [] });
  const path = `/api/boards/${legacy._id}`;
  assert.equal((await owner.get('/api/boards')).body.total, 1);
  assert.equal((await other.get('/api/boards')).body.total, 0);
  assert.equal((await other.get(path)).status, 404);
  assert.equal(await BoardMember.countDocuments({ board: legacy._id }), 0);
  // Simultaneous first visits must not fail or create duplicate entries.
  const visits = await Promise.all(Array.from({ length: 5 }, () => owner.get(path)));
  for (const visit of visits) {
    assert.equal(visit.status, 200);
    assert.equal(visit.body.role, 'owner');
  }
  assert.equal(await BoardMember.countDocuments({ board: legacy._id }), 1);
  const renamed = await protect(owner.patch(path)).send({ title: 'Renamed', version: 0 });
  assert.equal(renamed.status, 200);
  const shared = await protect(owner.post(`${path}/members`)).send({
    email: 'legacy-other@example.com',
    role: 'viewer',
  });
  assert.equal(shared.status, 201);
  assert.equal((await other.get(path)).body.role, 'viewer');
  assert.equal((await owner.get('/api/boards')).body.total, 1);
});
test('normal heavy use stays below the general rate limit', async () => {
  for (let batch = 0; batch < 20; batch += 1) {
    const responses = await Promise.all(
      Array.from({ length: 25 }, () => request(server).get('/api/auth/me')),
    );
    for (const response of responses) assert.equal(response.status, 401);
  }
});
```

### File: `server/tests/deployment.test.js`

```javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { environmentSchema } from '../src/config/environment.schema.js';
import { mountClient } from '../src/middleware/client.middleware.js';
import { authenticationLimiter } from '../src/middleware/rateLimit.middleware.js';
const base = {
  MONGODB_URI: 'mongodb://127.0.0.1/isolated',
  CLIENT_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: randomBytes(48).toString('hex'),
};

test('production configuration requires HTTPS and explicit proxy addresses', () => {
  assert.equal(environmentSchema.parse(base).HOST, '127.0.0.1');
  for (const TRUST_PROXY of ['true', '1', '0.0.0.0/99', 'my-proxy']) {
    assert.equal(environmentSchema.safeParse({ ...base, TRUST_PROXY }).success, false);
  }
  assert.deepEqual(
    environmentSchema.parse({ ...base, TRUST_PROXY: 'loopback,10.10.0.0/24' }).TRUST_PROXY,
    ['loopback', '10.10.0.0/24'],
  );
  for (const CLIENT_ORIGIN of [
    'not-a-url',
    'ftp://example.com',
    'https://example.com/',
    'https://example.com/path',
  ]) {
    assert.equal(environmentSchema.safeParse({ ...base, CLIENT_ORIGIN }).success, false);
  }
  assert.equal(environmentSchema.safeParse({ ...base, NODE_ENV: 'production' }).success, false);
  assert.equal(
    environmentSchema.safeParse({
      ...base,
      NODE_ENV: 'production',
      CLIENT_ORIGIN: 'https://flowboard.example.com',
    }).success,
    true,
  );
});

test('trusted reverse proxies preserve separate per-client authentication limits', async () => {
  const app = express();
  app.set('trust proxy', ['loopback']);
  app.use(authenticationLimiter());
  app.get('/', (req, res) => res.json({ ip: req.ip }));
  for (let index = 0; index < 30; index++) {
    assert.equal((await request(app).get('/').set('X-Forwarded-For', '198.51.100.1')).status, 200);
  }
  assert.equal((await request(app).get('/').set('X-Forwarded-For', '198.51.100.1')).status, 429);
  const other = await request(app).get('/').set('X-Forwarded-For', '203.0.113.9');
  assert.equal(other.status, 200);
  assert.equal(other.body.ip, '203.0.113.9');
});

test('production hosting serves deep links and cached assets without exposing private files or hiding API 404s', async () => {
  const directory = fileURLToPath(new URL('../../.test-artifacts/hosting/', import.meta.url));
  await mkdir(path.join(directory, 'assets'), { recursive: true });
  await writeFile(
    path.join(directory, 'index.html'),
    '<!doctype html><title>Flowboard test</title>',
  );
  await writeFile(path.join(directory, 'assets', 'index-test.js'), 'window.fixture = true;');
  await writeFile(path.join(directory, '.env'), 'PRIVATE_FIXTURE=not-a-secret');
  const app = express();
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  mountClient(app, directory);
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  const page = await request(app)
    .get('/boards/507f1f77bcf86cd799439012')
    .set('Accept', 'text/html');
  assert.equal(page.status, 200);
  assert.match(page.text, /Flowboard test/);
  assert.equal(page.headers['cache-control'], 'no-cache');
  const asset = await request(app).get('/assets/index-test.js');
  assert.match(asset.headers['cache-control'], /immutable/);
  for (const url of ['/api/missing', '/assets/missing.js', '/.env']) {
    assert.equal((await request(app).get(url)).status, 404);
  }
  assert.throws(
    () => mountClient(express(), path.join(directory, 'missing')),
    /Client build is missing/,
  );
});
```

### File: `client/tests/app.test.jsx`

```jsx
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/hooks/AuthContext';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
import { Kanban } from '@/features/boards/components/Kanban';
import App from '@/App';
import { authApi } from '@/features/auth/auth.api';
import { boardsApi as api } from '@/features/boards/boards.api';
import { request } from '@/services/http';
vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), disconnect: vi.fn() }) }));
const user = { _id: '507f1f77bcf86cd799439011', name: 'Test User', email: 'test@example.com' };
const board = {
  _id: '507f1f77bcf86cd799439012',
  owner: user._id,
  title: 'Launch',
  description: '',
  createdAt: '2026-09-15T00:00:00.000Z',
  updatedAt: '2026-09-15T00:00:00.000Z',
  __v: 3,
  columns: [
    {
      _id: '507f1f77bcf86cd799439013',
      title: 'To do',
      createdAt: '2026-09-15T00:00:00.000Z',
      updatedAt: '2026-09-15T00:00:00.000Z',
      cards: [
        {
          _id: '507f1f77bcf86cd799439014',
          title: 'Write guide',
          description: '',
          priority: 'medium',
          labels: [],
          dueDate: null,
          createdAt: '2026-09-15T00:00:00.000Z',
          updatedAt: '2026-09-15T00:00:00.000Z',
        },
      ],
    },
    {
      _id: '507f1f77bcf86cd799439015',
      title: 'Done',
      createdAt: '2026-09-15T00:00:00.000Z',
      updatedAt: '2026-09-15T00:00:00.000Z',
      cards: [],
    },
  ],
};
const json = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
});
describe('API contract and session handling', () => {
  it('sends cookies, protection header, versions and the matching move endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ board }));
    vi.stubGlobal('fetch', fetchMock);
    await api.moveCard(
      board._id,
      board.columns[0].cards[0]._id,
      {
        sourceColumnId: board.columns[0]._id,
        targetColumnId: board.columns[1]._id,
        targetIndex: 0,
      },
      3,
    );
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/boards/${board._id}/cards/${board.columns[0].cards[0]._id}/move`);
    expect(options.credentials).toBe('include');
    expect(options.headers['X-Flowboard-Request']).toBe('1');
    expect(JSON.parse(options.body)).toMatchObject({ version: 3, targetIndex: 0 });
  });
  it('handles 204 responses, network errors and expired sessions', async () => {
    const expired = vi.fn();
    window.addEventListener('flowboard:unauthorized', expired);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(null, 204))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(json({ error: 'Please sign in again' }, 401));
    vi.stubGlobal('fetch', fetchMock);
    expect(await authApi.logout()).toBeNull();
    await expect(api.boards()).rejects.toMatchObject({ status: 0 });
    await expect(api.boards()).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce();
    window.removeEventListener('flowboard:unauthorized', expired);
  });
  it('renders loading, restores a session and creates a board through the UI', async () => {
    let release;
    vi.spyOn(authApi, 'me').mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    vi.spyOn(api, 'boards').mockResolvedValue({ boards: [] });
    vi.spyOn(api, 'board').mockResolvedValue({ board });
    const create = vi.spyOn(api, 'createBoard').mockResolvedValue({ board });
    render(
      <MemoryRouter initialEntries={['/boards']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Restoring');
    release({ user });
    await screen.findByRole('button', { name: 'Create board' });
    await userEvent.type(screen.getByRole('textbox', { name: 'Create board' }), 'Launch');
    await userEvent.click(screen.getByRole('button', { name: 'Create board' }));
    await screen.findByRole('heading', { name: 'Launch' });
    expect(create).toHaveBeenCalledWith({ title: 'Launch', template: 'kanban' });
  });
  it('shows login errors and protects boards when no session exists', async () => {
    vi.spyOn(authApi, 'me').mockRejectedValue({ status: 401 });
    vi.spyOn(authApi, 'login').mockRejectedValue(new Error('Invalid email or password'));
    render(
      <MemoryRouter initialEntries={['/boards']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    await screen.findByRole('button', { name: 'Sign in' });
    await userEvent.type(screen.getByLabelText('Email'), 'test@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'bad-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });
});
it('creates an account, shows login confirmation, and requires a separate sign-in', async () => {
  vi.spyOn(authApi, 'me').mockRejectedValue({ status: 401 });
  const register = vi.spyOn(authApi, 'register').mockResolvedValue({ user });
  const login = vi.spyOn(authApi, 'login').mockResolvedValue({ user });
  const boards = vi.spyOn(api, 'boards').mockResolvedValue({ boards: [] });
  render(
    <MemoryRouter initialEntries={['/register']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('button', { name: 'Create account' });
  await userEvent.type(screen.getByLabelText('Name'), user.name);
  await userEvent.type(screen.getByLabelText('Email'), user.email);
  await userEvent.type(screen.getByLabelText('Password'), 'Testing123!safe');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Account created successfully. Please sign in.',
  );
  expect(register).toHaveBeenCalledWith({
    name: user.name,
    email: user.email,
    password: 'Testing123!safe',
  });
  expect(login).not.toHaveBeenCalled();
  expect(boards).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Password')).toHaveValue('');
  await userEvent.type(screen.getByLabelText('Email'), user.email);
  await userEvent.type(screen.getByLabelText('Password'), 'Testing123!safe');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('button', { name: 'Create board' });
  expect(login).toHaveBeenCalledWith({ email: user.email, password: 'Testing123!safe' });
});
it('keeps failed registration on the account form without signing in', async () => {
  vi.spyOn(authApi, 'me').mockRejectedValue({ status: 401 });
  vi.spyOn(authApi, 'register').mockRejectedValue(
    new Error('An account with that email already exists'),
  );
  const login = vi.spyOn(authApi, 'login');
  render(
    <MemoryRouter initialEntries={['/register']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('button', { name: 'Create account' });
  await userEvent.type(screen.getByLabelText('Name'), user.name);
  await userEvent.type(screen.getByLabelText('Email'), user.email);
  await userEvent.type(screen.getByLabelText('Password'), 'Testing123!safe');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'An account with that email already exists',
  );
  expect(screen.getByLabelText('Name')).toHaveValue(user.name);
  expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  expect(login).not.toHaveBeenCalled();
});
it('moves a card through the accessible column menu with the correct source, destination and version', async () => {
  vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
  const move = vi.spyOn(api, 'moveCard').mockResolvedValue({ board });
  render(
    <BoardProvider>
      <Kanban board={board} />
    </BoardProvider>,
  );
  fireEvent.change(screen.getByLabelText('Move Write guide to column'), {
    target: { value: board.columns[1]._id },
  });
  await waitFor(() =>
    expect(move).toHaveBeenCalledWith(
      board._id,
      board.columns[0].cards[0]._id,
      {
        sourceColumnId: board.columns[0]._id,
        targetColumnId: board.columns[1]._id,
        targetIndex: 0,
      },
      3,
    ),
  );
});
it('preserves AbortError so cancelled requests are not mislabeled as network failures', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')));
  await expect(request('/boards')).rejects.toMatchObject({ name: 'AbortError' });
});
it('allows a native button handle to lift a card with the keyboard and cancel without saving', async () => {
  vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
  const move = vi.spyOn(api, 'moveCard').mockResolvedValue({ board });
  render(
    <BoardProvider>
      <Kanban board={board} />
    </BoardProvider>,
  );
  const handle = screen.getByRole('button', { name: 'Drag Write guide' });
  handle.focus();
  fireEvent.keyDown(handle, { key: ' ', code: 'Space', keyCode: 32, which: 32 });
  await waitFor(() =>
    expect(screen.getByText('You have lifted an item in position 1')).toBeInTheDocument(),
  );
  fireEvent.keyDown(handle, { key: 'Escape', code: 'Escape', keyCode: 27, which: 27 });
  await waitFor(() => expect(screen.getByText(/Movement cancelled/)).toBeInTheDocument());
  expect(move).not.toHaveBeenCalled();
});

it('preserves an open card draft and blocks overwriting a newer live board version', async () => {
  vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
  const update = vi.spyOn(api, 'updateCard');
  const view = render(
    <BoardProvider>
      <Kanban board={board} />
    </BoardProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: /edit/i }));
  await userEvent.type(screen.getByLabelText('Card title'), ' draft');
  const changed = structuredClone(board);
  changed.__v++;
  changed.columns[0].cards[0].title = 'Remote edit';
  view.rerender(
    <BoardProvider>
      <Kanban board={changed} />
    </BoardProvider>,
  );
  expect(screen.getByLabelText('Card title')).toHaveValue('Write guide draft');
  expect(screen.getByRole('status')).toHaveTextContent('board changed');
  expect(screen.getByRole('button', { name: 'Save card' })).toBeDisabled();
  fireEvent.submit(screen.getByLabelText('Card title').closest('form'));
  expect(update).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
  await userEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  expect(screen.getByLabelText('Card title')).toHaveValue('Remote edit');
});

it('loads the next board page through accessible navigation', async () => {
  vi.spyOn(authApi, 'me').mockResolvedValue({ user });
  const list = vi.spyOn(api, 'boards').mockImplementation(async (page) => ({
    boards: [{ ...board, title: page === 2 ? 'Second page board' : 'First page board' }],
    page,
    pages: 2,
    total: 25,
  }));
  render(
    <MemoryRouter initialEntries={['/boards']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByText('First page board');
  expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: /next/i }));
  await screen.findByText('Second page board');
  expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
  expect(list).toHaveBeenLastCalledWith(
    2,
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
});

it('restores drag handles when a card being edited is deleted in another tab', async () => {
  vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
  const withTwoCards = structuredClone(board);
  withTwoCards.columns[0].cards.push({
    ...board.columns[0].cards[0],
    _id: '507f1f77bcf86cd799439099',
    title: 'Remaining task',
  });
  const view = render(
    <BoardProvider>
      <Kanban board={withTwoCards} />
    </BoardProvider>,
  );
  await userEvent.click(screen.getAllByRole('button', { name: /edit/i })[0]);
  const changed = structuredClone(withTwoCards);
  changed.columns[0].cards.shift();
  changed.__v++;
  view.rerender(
    <BoardProvider>
      <Kanban board={changed} />
    </BoardProvider>,
  );
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Drag Remaining task' })).toHaveAttribute(
      'data-rfd-drag-handle-draggable-id',
    ),
  );
});
```

### File: `client/tests/card-create.test.jsx`

```jsx
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { boardsApi as api } from '@/features/boards/boards.api';
import { Kanban } from '@/features/boards/components/Kanban';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), disconnect: vi.fn() }) }));
const board = {
  _id: '507f1f77bcf86cd799439012',
  title: 'Launch',
  description: '',
  owner: '507f1f77bcf86cd799439011',
  createdAt: '2026-09-15T00:00:00.000Z',
  updatedAt: '2026-09-15T00:00:00.000Z',
  __v: 3,
  columns: [
    {
      _id: '507f1f77bcf86cd799439013',
      title: 'To do',
      createdAt: '2026-09-15T00:00:00.000Z',
      updatedAt: '2026-09-15T00:00:00.000Z',
      cards: [],
    },
    {
      _id: '507f1f77bcf86cd799439015',
      title: 'Done',
      createdAt: '2026-09-15T00:00:00.000Z',
      updatedAt: '2026-09-15T00:00:00.000Z',
      cards: [],
    },
  ],
};
const details = {
  title: 'Write release notes',
  description: 'Include the new card fields.',
  priority: 'high',
  dueDate: '2026-10-20T00:00:00.000Z',
  labels: ['release', 'documentation'],
};
function renderBoard() {
  vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
  render(
    <BoardProvider>
      <Kanban board={board} />
    </BoardProvider>,
  );
  return userEvent.setup();
}
async function enterDetails(user) {
  await user.type(screen.getByLabelText('Card title'), `  ${details.title}  `);
  await user.type(screen.getByLabelText('Description'), details.description);
  await user.selectOptions(screen.getByRole('combobox', { name: /Priority/ }), details.priority);
  fireEvent.change(screen.getByLabelText('Due date'), { target: { value: '2026-10-20' } });
  await user.type(screen.getByLabelText('Labels, separated by commas'), 'release, documentation, ');
}
describe('creating cards with full details', () => {
  it('opens the full form and discards a canceled draft without creating a card', async () => {
    const create = vi.spyOn(api, 'createCard').mockResolvedValue({ board });
    const user = renderBoard();
    await user.click(screen.getByRole('button', { name: 'Add card to To do' }));
    expect(screen.getByLabelText('Card title')).toHaveValue('');
    expect(screen.getByLabelText('Description')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: /Priority/ })).toHaveValue('medium');
    expect(screen.getByLabelText('Due date')).toHaveValue('');
    expect(screen.getByLabelText('Labels, separated by commas')).toHaveValue('');
    expect(create).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Card title'), 'Canceled draft');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Card title')).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Add card to To do' }));
    expect(screen.getByLabelText('Card title')).toHaveValue('');
  });
  it('submits every detail to the selected column and waits for success before closing', async () => {
    let finishCreation;
    const create = vi.spyOn(api, 'createCard').mockImplementation(
      () =>
        new Promise((resolve) => {
          finishCreation = resolve;
        }),
    );
    const user = renderBoard();
    await user.click(screen.getByRole('button', { name: 'Add card to Done' }));
    await enterDetails(user);
    await user.click(screen.getByRole('button', { name: 'Create card' }));
    expect(create).toHaveBeenCalledExactlyOnceWith(
      board._id,
      board.columns[1]._id,
      details,
      board.__v,
    );
    expect(screen.getByLabelText('Card title')).toHaveValue(`  ${details.title}  `);
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await act(async () => {
      finishCreation({ board });
    });
    await waitFor(() => expect(screen.queryByLabelText('Card title')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Add card to Done' })).toBeEnabled();
  });
  it('preserves every draft field after a failed request and lets the user retry', async () => {
    const create = vi
      .spyOn(api, 'createCard')
      .mockRejectedValueOnce(new Error('Unable to create card'))
      .mockResolvedValueOnce({ board });
    const user = renderBoard();
    await user.click(screen.getByRole('button', { name: 'Add card to To do' }));
    await enterDetails(user);
    await user.click(screen.getByRole('button', { name: 'Create card' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create card' })).toBeEnabled());
    expect(create).toHaveBeenCalledExactlyOnceWith(
      board._id,
      board.columns[0]._id,
      details,
      board.__v,
    );
    expect(screen.getByLabelText('Card title')).toHaveValue(`  ${details.title}  `);
    expect(screen.getByLabelText('Description')).toHaveValue(details.description);
    expect(screen.getByRole('combobox', { name: /Priority/ })).toHaveValue(details.priority);
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-10-20');
    expect(screen.getByLabelText('Labels, separated by commas')).toHaveValue(
      'release, documentation, ',
    );
    await user.click(screen.getByRole('button', { name: 'Create card' }));
    await waitFor(() => expect(screen.queryByLabelText('Card title')).not.toBeInTheDocument());
    expect(create).toHaveBeenNthCalledWith(2, board._id, board.columns[0]._id, details, board.__v);
  });
});
```

### File: `client/tests/resilience.test.jsx`

```jsx
import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { request, advanceSession } from '@/services/http';
import { AuthProvider, useAuth } from '@/features/auth/hooks/AuthContext';
import { authApi } from '@/features/auth/auth.api';
import { CardForm } from '@/features/boards/components/CardForm';
import { TitleForm } from '@/components/common/TitleForm';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

it('times out stalled requests and preserves explicit cancellation while reading a body', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    ),
  );
  await expect(request('/boards', { timeoutMs: 20 })).rejects.toMatchObject({ status: 408 });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: () => Promise.reject(new DOMException('Aborted', 'AbortError')),
    }),
  );
  await expect(request('/boards')).rejects.toMatchObject({ name: 'AbortError' });
});

it('ignores unauthorized responses from an older session', async () => {
  let finish;
  const expired = vi.fn();
  window.addEventListener('flowboard:unauthorized', expired);
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    ),
  );
  const pending = request('/boards');
  advanceSession();
  finish({ status: 401, ok: false, json: async () => ({ error: 'Expired' }) });
  await expect(pending).rejects.toMatchObject({ status: 401 });
  expect(expired).not.toHaveBeenCalled();
  window.removeEventListener('flowboard:unauthorized', expired);
});

it('discards late session restoration after sign-in, including StrictMode double effects', async () => {
  const releases = [];
  vi.spyOn(authApi, 'me').mockImplementation(
    () => new Promise((resolve) => releases.push(resolve)),
  );
  vi.spyOn(authApi, 'login').mockResolvedValue({ user: { name: 'New session' } });
  function Session() {
    const { user, signIn } = useAuth();
    return (
      <>
        <span>{user?.name || 'Guest'}</span>
        <button onClick={() => signIn({})}>Login</button>
      </>
    );
  }
  render(
    <StrictMode>
      <AuthProvider>
        <Session />
      </AuthProvider>
    </StrictMode>,
  );
  fireEvent.click(screen.getByText('Login'));
  await screen.findByText('New session');
  await act(async () => releases.forEach((resolve) => resolve({ user: { name: 'Old session' } })));
  expect(screen.getByText('New session')).toBeInTheDocument();
});

it('locks draft fields, blocks duplicate submits, and preserves an unchanged due timestamp', async () => {
  let finish;
  const submit = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const cancel = vi.fn();
  render(
    <CardForm
      card={{ title: 'Task', dueDate: '2026-10-20T15:30:00.000Z' }}
      onSubmit={submit}
      onCancel={cancel}
    />,
  );
  const form = screen.getByText('Save card').closest('form');
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(submit).toHaveBeenCalledOnce();
  expect(submit.mock.calls[0][0].dueDate).toBe('2026-10-20T15:30:00.000Z');
  expect(screen.getByLabelText('Card title')).toBeDisabled();
  await act(async () => finish(false));
  expect(screen.getByLabelText('Card title')).toBeEnabled();
  expect(cancel).not.toHaveBeenCalled();
});

it('rejects whitespace titles without a request and preserves the form after errors', async () => {
  const submit = vi.fn().mockRejectedValue(new Error('Unavailable'));
  render(<TitleForm label="Create board" onSubmit={submit} />);
  const input = screen.getByLabelText('Create board');
  fireEvent.change(input, { target: { value: '   ' } });
  fireEvent.submit(input.closest('form'));
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('non-space');
  fireEvent.change(input, { target: { value: 'Keep my draft' } });
  fireEvent.submit(input.closest('form'));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unavailable'));
  expect(input).toHaveValue('Keep my draft');
});

it('renders a recovery screen when a component crashes', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  function Broken() {
    throw new Error('Private stack detail');
  }
  render(
    <ErrorBoundary>
      <Broken />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
  expect(screen.queryByText('Private stack detail')).not.toBeInTheDocument();
});

it('saves a date entered through a native input event', async () => {
  const submit = vi.fn().mockResolvedValue(true);
  render(<CardForm card={{ title: 'Dated task' }} onSubmit={submit} onCancel={vi.fn()} />);
  fireEvent.input(screen.getByLabelText('Due date'), { target: { value: '2026-10-20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save card' }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: '2026-10-20T00:00:00.000Z' }),
    ),
  );
});
```

### File: `client/tests/live-sync.test.jsx`

```jsx
import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
import { boardsApi } from '@/features/boards/boards.api';
const transport = vi.hoisted(() => ({
  handlers: {},
  options: {},
  connected: false,
  connect: vi.fn(),
  disconnect: vi.fn(),
}));
vi.mock('socket.io-client', () => ({
  io: (...args) => {
    transport.options = args[1];
    return {
      ...transport,
      on: (event, callback) => {
        transport.handlers[event] = callback;
      },
    };
  },
}));
it('retries a rejected socket handshake and stops retrying after unmount', async () => {
  vi.useFakeTimers();
  try {
    vi.spyOn(boardsApi, 'boards').mockResolvedValue({ boards: [] });
    const view = render(
      <BoardProvider>
        <p>Workspace</p>
      </BoardProvider>,
    );
    expect(transport.options.transports).toEqual(['websocket']);
    await act(async () => transport.handlers.connect_error());
    await act(async () => vi.advanceTimersByTimeAsync(10000));
    expect(transport.connect).toHaveBeenCalledOnce();
    await act(async () => transport.handlers.connect_error());
    view.unmount();
    await vi.advanceTimersByTimeAsync(10000);
    expect(transport.connect).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});
```

### File: `client/tests/setup.js`

```javascript
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
```

Manual acceptance: create an account, confirm that the login page appears, then sign in explicitly. Create a board and full-detail card; reload to check persistence; edit and move a card; check a second tab receives updates; sign out everywhere and confirm both tabs lose access. Use `git diff main` to review the current changes.

## 14. Common errors and conversion notes

- **Connection refused:** start `npm run dev`, then check API health. A browser page alone does not start the API.
- **Port occupied:** close the earlier app process before starting another. Avoid stopping unrelated Node processes.
- **MongoDB connection fails:** check the URI, database user/password, Atlas IP allowlist, network, or local database service. Encode special characters in URI credentials.
- **401 or JWT expiry:** sign in again. Tokens last one hour; changing the secret or signing out everywhere invalidates sessions.
- **403/CORS:** use the exact CLIENT_ORIGIN, send the request protection header, and keep credentials enabled. localhost and 127.0.0.1 are distinct origins.
- **400/413/415:** correct invalid input, excessive payloads, or missing JSON Content-Type.
- **409:** reload the current board before retrying. Inspect whether a failed network response already saved a create operation.
- **429:** authentication attempts are throttled; wait before retrying.
- **Blank page or broken imports:** install at the root, then run check, tests, and build. Use the new .js/.jsx paths.
- **Live updates reconnecting:** check /socket.io proxying, cookies, session expiry, and WebSocket upgrades.
- **Production login fails:** Secure cookies require HTTPS and matching origin configuration.

For any later migration of the older application, first map existing entities, IDs, account/password formats, and permissions. Preserve workspace memberships and original IDs deliberately, or maintain an explicit ID mapping. Migrate into a separate database, verify counts/references and authorization behavior, then switch traffic with a rollback plan. No such data migration runs automatically in this project.
