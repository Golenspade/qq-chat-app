# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

QQ Chat Application - A modern chat application built with Electron + Vue 3 + Node.js, featuring real-time messaging via Socket.IO and SQLite database. This is a monorepo managed with npm workspaces containing client (Electron app) and server (Node.js API) packages.

## Development Commands

### Quick Start
```bash
# Install all dependencies
npm run install:all

# Start both server and client in development mode
npm run dev

# Or start individually
npm run dev:server  # Server only (port 3000)
npm run dev:client  # Client only (port 5173)

# Run Electron app
npm run electron
```

### Testing
```bash
# Run all tests
npm run test

# Run server tests (Jest)
npm run test:server

# Run client tests (Vitest)
npm run test:client

# Coverage reports
npm run test:coverage
```

### Building
```bash
# Build all packages
npm run build

# Build Electron distributable
npm run electron:build
```

### Code Quality
```bash
# Lint all code
npm run lint

# Auto-fix linting issues
npm run lint:fix

# Format code with Prettier
npm run format

# Type checking
npm run type-check

# Run all quality checks
npm run quality
```

### Database Management
```bash
# Server database operations
npm run db:migrate --workspace=packages/server
npm run db:seed --workspace=packages/server
```

## Architecture Overview

### Monorepo Structure
- **packages/client**: Electron + Vue 3 frontend
- **packages/server**: Node.js + Express backend
- **packages/shared**: Shared TypeScript types used by both client and server

### Key Architectural Patterns

#### 1. Real-time Communication Architecture
The application uses a dual-channel communication pattern:
- **HTTP/REST API**: For CRUD operations, authentication, and file uploads
- **Socket.IO WebSocket**: For real-time events (messages, typing indicators, user status)

**Critical Pattern**: When HTTP APIs modify data that needs real-time updates, the server broadcasts Socket.IO events. Example: `POST /api/messages` creates a message via HTTP and then broadcasts `message:receive` via Socket.IO to notify recipients.

Location: `packages/server/src/socket/index.ts` (Socket.IO handlers) and route files in `packages/server/src/routes/`

#### 2. Server-Side io.set() Pattern for Broadcasting
The Socket.IO server instance is attached to the Express app via `app.set('io', io)` in `packages/server/src/index.ts`. This allows HTTP route handlers to access the Socket.IO server and broadcast real-time events:

```typescript
// In any route handler
const io = req.app.get('io')
io.to(socketId).emit('message:receive', message)
```

This pattern is used throughout the route files to bridge HTTP and WebSocket communications.

#### 3. Client State Management (Pinia Stores)
Location: `packages/client/src/renderer/stores/`

- **auth.ts**: Authentication state, login/logout, JWT token management with auto-refresh
- **messages.ts**: Message history, chat sessions, real-time message handling
- **friends.ts**: Friend list, friend requests, relationship management
- **groups.ts**: Group memberships, group chat management

**Important**: Socket.IO events are received in components/stores and update the Pinia state, which triggers Vue reactivity to update the UI.

#### 4. Authentication Flow
Uses JWT with dual-token system:
- **Access Token**: Short-lived (default 1 hour), sent in `Authorization: Bearer <token>` header
- **Refresh Token**: Long-lived (default 7 days), used to obtain new access tokens

The client (`packages/client/src/renderer/utils/api.ts`) automatically refreshes tokens before expiration. Token verification is handled by middleware at `packages/server/src/middleware/auth.ts`.

#### 5. Socket.IO Authentication
Socket connections are authenticated via token in handshake:
```typescript
io('http://localhost:3000', {
  auth: { token: accessToken }
})
```

Server validates tokens in Socket.IO middleware before allowing connections (see `packages/server/src/socket/index.ts:19-42`).

#### 6. Database Models Pattern
Location: `packages/server/src/models/`

All models follow a consistent pattern:
- Static methods for CRUD operations
- Return types match shared TypeScript interfaces from `@shared/types`
- Use prepared statements for SQLite queries
- Models include: User, Message, Friendship, Group, GroupMember, etc.

#### 7. Room-based Socket.IO Communication
- **Private Chats**: Use room pattern `private_${minId}_${maxId}` to ensure consistent room naming
- **Group Chats**: Use room pattern `group_${groupId}`
- Clients must explicitly join rooms via `chat:join` or `room:join` events to receive messages

### Environment Configuration

#### Server (.env file in packages/server/)
Required variables:
- `PORT`: Server port (default: 3000)
- `CLIENT_URL`: Frontend URL for CORS (default: http://localhost:5173)
- `JWT_SECRET`: Secret key for JWT signing (MUST change in production)
- `DATABASE_PATH`: SQLite database file path
- `NODE_ENV`: Environment mode (development/production)

See `packages/server/.env.example` for full list.

#### Client (Environment variables)
- `VITE_API_URL`: Backend API URL (default: http://localhost:3000/api)
- `VITE_WS_URL`: WebSocket server URL (default: ws://localhost:3000/socket.io/)

### Shared Types System
**Critical**: All API request/response types and Socket.IO event payloads are defined in `packages/shared/types.ts`. When adding new APIs or Socket events, ALWAYS update this file first to maintain type safety across client and server.

Import shared types via the `@shared/types` alias in both client and server.

### File Upload Architecture
Location: `packages/server/src/routes/upload.ts` and `packages/server/src/services/uploadService.ts`

- Handled by multer middleware with separate directories for avatars and files
- Avatar uploads: Max 5MB, JPEG/PNG/GIF/WebP
- File uploads: Max 50MB, common file types
- Files stored in `packages/server/uploads/` and served via `/uploads/` static route
- Delete endpoints available for cleanup

### Error Handling
- Server uses centralized error handling middleware at `packages/server/src/middleware/errorHandler.ts`
- All API responses follow format: `{ success: boolean, data?, message?, error? }`
- Socket.IO errors are emitted via `message:error` or specific error events

### Testing Conventions
- **Server**: Jest with Supertest for API integration tests
- **Client**: Vitest with Vue Test Utils for component tests
- Test files should be co-located with source files or in `__tests__` directories

## Development Tips

### Adding New Features

#### 1. Adding a New API Endpoint
1. Define request/response types in `packages/shared/types.ts`
2. Create/update model in `packages/server/src/models/`
3. Create route handler in `packages/server/src/routes/`
4. Register route in `packages/server/src/index.ts`
5. Add client API method in `packages/client/src/renderer/utils/api.ts`
6. Update relevant Pinia store if needed

#### 2. Adding a New Socket.IO Event
1. Define event payload types in `packages/shared/types.ts` (SocketEvents interface)
2. Add server-side handler in `packages/server/src/socket/index.ts`
3. Add client-side listener in `packages/client/src/renderer/utils/socket.ts` setupEventHandlers()
4. Emit events from components/stores and handle in state management

#### 3. Adding a New Vue Component
- Use shadcn-vue components from `packages/client/src/renderer/components/ui/`
- Follow component organization: ui/, chat/, contact/, friend/, group/
- Use Composition API with `<script setup>` syntax
- Import shared types via `@shared/types`

### Important Code Locations

- **API Routes**: `packages/server/src/routes/` - REST endpoints
- **Socket Handlers**: `packages/server/src/socket/index.ts` - Real-time event handlers
- **Database Models**: `packages/server/src/models/` - Data layer
- **Pinia Stores**: `packages/client/src/renderer/stores/` - Client state management
- **Vue Views**: `packages/client/src/renderer/views/` - Top-level page components
- **Socket Service**: `packages/client/src/renderer/utils/socket.ts` - Client Socket.IO wrapper
- **API Client**: `packages/client/src/renderer/utils/api.ts` - HTTP API wrapper
- **Shared Types**: `packages/shared/types.ts` - TypeScript definitions for both client/server

### Database Schema
SQLite schema defined in `packages/server/src/database/init.ts`. Key tables:
- users: User accounts and status
- friendships: Friend relationships with status and groups
- messages: Chat messages (private and group)
- groups: Group chat metadata
- group_members: Group membership with roles
- friend_verifications: Friend request verification questions
- friend_recommendations: Friend suggestion system
- user_contacts: Imported contacts for friend discovery

### Socket.IO Event Reference
See `docs/API.md` for complete Socket.IO event documentation. Key events:
- **Client → Server**: message:send, message:typing, chat:join, room:join, user:changeStatus
- **Server → Client**: message:receive, message:sent, user:online, user:offline, friend:requestReceived

### CORS and Multi-Origin Support
Server automatically supports multiple origins (development, proxy, production). Origins configured in `packages/server/src/index.ts:26-41` using `getAllowedOrigins()` function.

### Production Deployment
Deployment scripts and Docker configuration in `deploy/` directory:
- `deploy/deploy.sh`: Automated deployment with Nginx + SSL
- `deploy/quick-start.sh`: Local testing and management
- `deploy/docker-compose.yml`: Production container orchestration

See `deploy/README.md` and main `README.md` for deployment details.

### Debugging
- Server logs use winston logger at `packages/server/src/utils/logger.ts`
- Socket.IO connection issues: Check token validity and CORS settings
- Database issues: Check `packages/server/database/chat.db` and init scripts
