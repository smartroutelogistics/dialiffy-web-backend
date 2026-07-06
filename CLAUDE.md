# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Poster Mail Server is a NestJS monorepo application for email domain management and SMTP services. The project integrates with GoDaddy for domain services, Stripe for payments, WildDuck for email handling, and RabbitMQ for async processing.

## Architecture

### Monorepo Structure

The project uses NestJS monorepo with four separate applications:

- **client** (port 8083): Main API server for client-facing operations
- **worker** (port 8085): RabbitMQ consumer for async payment/webhook processing
- **rest-api** (port 8088): REST API application
- **admin**: Admin panel application

Applications are in `apps/` directory, shared code in `libs/`.

### Shared Libraries

**libs/modules/**: Feature modules shared across apps (auth, domains, users, stripe, etc.). Many modules use `.register(appName)` pattern to configure differently per app context.

**libs/schemas/**: Mongoose schema definitions (user, domain, subscription, transaction, etc.)

**libs/common/**:
- `configs/`: Environment config loading from YAML
- `guards/`: Auth guards (JWT, roles, etc.)
- `decorators/`: Custom decorators
- `interceptors/`: Request context, auth interceptors
- `modules/`: Common services (logger, request-context, rabbitmq)

### Configuration

All config is in `config/default.yml` with structure loaded via `libs/common/configs/env/`. Config is type-safe via ConfigService<TAllConfig>. The YAML includes:
- Database URLs (MongoDB)
- Service ports
- JWT secrets
- OAuth credentials (Google, GitHub)
- Stripe keys
- Email SMTP settings
- GoDaddy integration
- RabbitMQ connection
- CORS origins

**Path aliases**: Use `@/*` to reference from project root (configured in tsconfig.json).

### Key Integrations

- **MongoDB**: Main database with Mongoose ODM
- **RabbitMQ**: Message queue for async processing (payment events via worker app)
- **Stripe**: Payment processing with webhook handling
- **GoDaddy**: Domain purchase and management
- **WildDuck**: Email server integration (baseUrl in config)
- **Redis**: Optional rate limiting storage
- **Swagger**: API docs at `/api/docs` (basic auth protected)

## Development Commands

### Running Applications

```bash
# Client app (development)
npm run start:client:dev

# Client app (debug mode)
npm run start:client:debug

# Worker app (development)
npm run start:pworker:dev

# Worker app (debug mode)
npm run start:pworker:debug

# Generic start
npm run start:dev
```

### Production

```bash
# Build all apps
npm run build

# Run client in production
npm run start:client:prod

# Run worker in production
npm run start:pworker:prod
```

### Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:cov

# Debug tests
npm run test:debug

# E2E tests
npm run test:e2e
```

### Code Quality

```bash
# Lint (auto-fix)
npm run lint

# Format
npm run format
```

### Database

```bash
# Seed database
npm run seed
```

### Infrastructure

```bash
# Start RabbitMQ via Docker
npm run rabbitmq

# Run payment worker directly (ts-node)
npm run payment-worker
```

## Testing

Jest config is in package.json with test root at `<rootDir>/apps/`. Test files use `*.spec.ts` pattern.

## Important Conventions

### Module Registration Pattern

Many feature modules support multiple app contexts via `.register(appName)`:
```typescript
DomainsModule.register('client')
UsersModule.register('worker')
```

This allows same module with different routes/guards per app.

### Request Context

Uses custom RequestContextInterceptor to track request metadata. Access via RequestContextService.

### Authentication

- JWT-based auth with access/refresh tokens
- OAuth support (Google, GitHub)
- Cookie-based session for web clients
- Special auth secret for certain endpoints
- Email verification flow with separate JWT secret

### Global Setup

All apps configure:
- Global validation pipe with class-validator
- CORS with explicit origin list (credentials enabled)
- Cookie parser
- Custom exception filters
- Mongoose exception handling
- Logger service (custom implementation)
- API prefix from config
- Swagger with basic auth

### Database

MongoDB logging can be toggled via `database.logging` config. Uses Mongoose with full TypeScript schemas in `libs/schemas/`.

### Rate Limiting

Throttler configured globally with custom limits for login endpoint. Can use memory or Redis storage.

## Working Directory

The actual project root is `Poster-Mail-Server/` subdirectory. All commands should be run from there, not the parent `backend/` folder.
