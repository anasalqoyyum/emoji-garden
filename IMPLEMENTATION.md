# 🎨 Emoji Garden - Implementation Documentation

## Overview

This document provides a technical overview of the Emoji Garden multiplayer canvas application.

## Architecture

### System Design

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                        │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │           EmojiCanvas Component (src/components/)       │  │
│  │  - HTML5 Canvas Rendering                              │  │
│  │  - Emoji Picker (12 emojis)                            │  │
│  │  - WebSocket Integration                               │  │
│  │  - Cooldown Timer Display                              │  │
│  └─────────────┬──────────────────────────────────────────┘  │
│                │                                               │
└────────────────┼───────────────────────────────────────────────┘
                 │
        tRPC HTTP + WebSocket
                 │
┌────────────────┼───────────────────────────────────────────────┐
│                ▼                                               │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │         BACKEND (Fastify + Node.js 24)                  │ │
│  │  ┌──────────────────────────────────────────────────┐   │ │
│  │  │  tRPC Router (src/trpc/router.ts)                │   │ │
│  │  │  - canvas.getState()                            │   │ │
│  │  │  - canvas.placeEmoji()                          │   │ │
│  │  │  - canvas.generateUserId()                      │   │ │
│  │  │  - canvas.clearCanvas()                         │   │ │
│  │  └──────────────────────────────────────────────────┘   │ │
│  │  ┌──────────────────────────────────────────────────┐   │ │
│  │  │  Canvas Service (src/services/canvas.ts)         │   │ │
│  │  │  - Coordinate Validation                         │   │ │
│  │  │  - Rate Limiting (5-min cooldown)                │   │ │
│  │  │  - State Management                             │   │ │
│  │  └──────────────────────────────────────────────────┘   │ │
│  │  ┌──────────────────────────────────────────────────┐   │ │
│  │  │  WebSocket Server (src/websocket/manager.ts)    │   │ │
│  │  │  - Client Connection Tracking                   │   │ │
│  │  │  - Broadcasting Updates                         │   │ │
│  │  └──────────────────────────────────────────────────┘   │ │
│  │  ┌──────────────────────────────────────────────────┐   │ │
│  │  │  Redis Client (src/redis/client.ts)             │   │ │
│  │  │  - Connection Pool Management                   │   │ │
│  │  │  - Connection Lifecycle                         │   │ │
│  │  └──────────────────────────────────────────────────┘   │ │
│  └──────────────────────────────────────────────────────────┘ │
│                 │                                              │
│                 ▼                                              │
│         ┌──────────────────┐                                  │
│         │   Redis (6379)   │                                  │
│         │  - Canvas State  │                                  │
│         │  - Cooldowns     │                                  │
│         └──────────────────┘                                  │
│                                                               │
│               INFRASTRUCTURE (Docker Compose)                │
└───────────────────────────────────────────────────────────────┘
```

## Data Flow

### User Places Emoji

1. **Client Action**
   - User clicks on canvas at coordinates (x, y)
   - Client validates within bounds

2. **tRPC Mutation**
   - POST /api/trpc/canvas.placeEmoji
   - Payload: `{ x, y, emoji, userId }`

3. **Backend Processing**
   - Validate coordinates (0-999)
   - Check cooldown: `cooldown:{userId}` TTL
   - If active: Return error with remaining time
   - If expired: Proceed

4. **Redis Update**
   - Store in hash: `canvas:emoji[x:y] = emoji`
   - Set cooldown: `cooldown:{userId}` with 5-min TTL

5. **WebSocket Broadcast**
   - Send to all connected clients
   - Message: `{ type: 'emoji-placed', data: { x, y, emoji, timestamp } }`

6. **Client Update**
   - Receive via WebSocket
   - Add to pixel map
   - Redraw canvas

## File Structure

### Backend

```
backend/
├── src/
│   ├── server.ts                    # Fastify server setup
│   ├── redis/
│   │   └── client.ts                # Redis connection & utilities
│   ├── services/
│   │   └── canvas.ts                # Canvas business logic
│   ├── trpc/
│   │   ├── init.ts                  # tRPC initialization
│   │   └── router.ts                # tRPC route definitions
│   └── websocket/
│       └── manager.ts               # WebSocket client management
├── Dockerfile                       # Container image
└── tsconfig.json                    # TypeScript config
```

### Frontend

```
src/
├── components/
│   └── EmojiCanvas.tsx              # Canvas UI component
├── integrations/
│   └── trpc/
│       ├── client.ts                # tRPC client (new)
│       ├── init.ts                  # tRPC context
│       ├── react.ts                 # React integration
│       └── router.ts                # Canvas endpoints
└── routes/
    └── index.tsx                    # Main route
```

## Key Features

### 1. Canvas System

- **Size**: 1000x1000 grid
- **Storage**: Redis hash (`canvas:emoji`)
- **Key Format**: `x:y` → emoji value
- **Rendering**: HTML5 Canvas with 20px cell size

### 2. Rate Limiting

- **Duration**: 5 minutes (300 seconds)
- **Mechanism**: Redis TTL keys
- **User Identification**: UUID (nanoid)
- **Storage**: `cooldown:{uuid}` → timestamp

### 3. Real-time Updates

- **Protocol**: WebSocket (ws://)
- **Message Format**: JSON
- **Broadcasting**: To all connected clients except sender
- **Connection Tracking**: Map of userId → WebSocket

### 4. Type Safety

- **Frontend**: React + TypeScript
- **Backend**: TypeScript with strict mode
- **API**: tRPC for type-safe RPC
- **Validation**: Zod schemas on input

## API Reference

### tRPC Endpoints

#### `canvas.getState()`

Get entire canvas state.

**Response:**
```typescript
{
  canvasSize: number;
  pixels: Record<string, string>; // x:y -> emoji
}
```

#### `canvas.generateUserId()`

Generate unique user ID.

**Response:**
```typescript
{
  userId: string; // nanoid
}
```

#### `canvas.placeEmoji(input)`

Place emoji on canvas with cooldown check.

**Input:**
```typescript
{
  x: number;           // 0-999
  y: number;           // 0-999
  emoji: string;       // Single character or emoji
  userId: string;      // User identifier
}
```

**Response:**
```typescript
{
  success: boolean;
  error?: string;      // Error message if failed
  pixel?: {
    x: number;
    y: number;
    emoji: string;
    timestamp: number;
  };
}
```

#### `canvas.clearCanvas()`

Clear entire canvas (admin function).

**Response:**
```typescript
{
  success: boolean;
}
```

### WebSocket Messages

#### Incoming (from client)

Currently not used for client-to-server. All mutations go through tRPC.

#### Outgoing (to client)

```typescript
{
  type: 'emoji-placed';
  data: {
    x: number;
    y: number;
    emoji: string;
    timestamp: number;
  };
}
```

## Deployment

### Docker

Build and run with Docker Compose:

```bash
npm run docker:up
```

Services:
- **Redis**: redis:7-alpine on port 6379
- **Backend**: Node 24 Alpine on port 3001

### Environment Variables

```env
REDIS_URL=redis://localhost:6379
NODE_ENV=development
PORT=3001
VITE_API_URL=http://localhost:3001
```

## Performance Considerations

### Current Limits

- **Canvas Size**: 1000x1000 (1M pixels max)
- **Concurrent Users**: Tested with typical browser limits
- **Update Frequency**: 5-minute per user cooldown
- **Storage**: ~2KB per 1000 emojis in Redis

### Optimization Opportunities

1. **Canvas Chunking**: Divide into regions, load only visible chunks
2. **Differential Updates**: Only send changes, not full canvas
3. **Compression**: Compress WebSocket messages
4. **Database**: Migrate to PostgreSQL for persistence
5. **Caching**: Add CDN for frontend assets

## Error Handling

### Client Errors

- Out of bounds coordinates
- WebSocket connection loss
- tRPC request failures
- Invalid emoji input

### Server Errors

- Redis connection failure
- Invalid input validation
- Cooldown check failure
- WebSocket disconnection

All errors display to user with appropriate messaging.

## Security Considerations

### Current Implementation

- **No Authentication**: Uses UUID only
- **Rate Limiting**: Server-side cooldown
- **Input Validation**: Zod schemas
- **CORS**: Configured in Fastify

### Future Hardening

- [ ] JWT authentication
- [ ] User accounts with persistent history
- [ ] Moderation/report system
- [ ] Admin panel with analytics
- [ ] Rate limiting per IP
- [ ] Canvas state versioning

## Testing

### Manual Testing

1. Open http://localhost:3000 in multiple browsers
2. Place emojis in each browser
3. Verify real-time sync across tabs
4. Test cooldown timer
5. Reload page and verify state persists

### Automated Testing

```bash
npm run test           # Run vitest
npm run check          # Type checking
npm run lint           # Code style
npm run format         # Auto-format
```

## Development

### Local Setup

```bash
# Install dependencies
pnpm install

# Start all services
npm run dev:full

# Or separately:
npm run docker:up     # Redis in Docker
npm run dev:backend   # Backend (Terminal 2)
npm run dev           # Frontend (Terminal 3)
```

### Hot Reload

- Frontend: Vite dev server with HMR
- Backend: tsx watch with auto-restart

### Debugging

```bash
# Backend logs appear in terminal
# Frontend: Browser DevTools

# Check Redis directly
docker exec emoji-garden-redis redis-cli
```

## Future Enhancements

1. **User System**
   - Authentication with JWT
   - User profiles
   - Placement history

2. **Canvas Features**
   - Undo/redo functionality
   - Zoom and pan
   - Export as image
   - Canvas themes

3. **Social**
   - Leaderboards
   - Collaborative challenges
   - Chat integration

4. **Infrastructure**
   - Kubernetes deployment
   - Multi-region replication
   - Analytics dashboard
   - Admin controls

## Support

For issues, refer to PLAN.md or check error messages in browser console and server logs.
