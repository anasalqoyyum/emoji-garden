## **Prelude / Concept**

Let's say it's pretty similar to one million checkboxes and Reddit's r/place but with Emoji. It's multiplayer (so, gonna need Websocket)

## **Tech Stacks**

#### 1. Redis (or any Key/Value Database)

- **Why it works**: Redis is an excellent choice for storing the canvas state because it’s fast, in-memory, and supports data structures like hashes, which can be useful for managing canvas state.
- **Considerations**:
  - Redis is ephemeral by default, so might want to implement periodic snapshots or backups to persist the canvas state in case of server restarts.
  - For a massive canvas, ensure Redis (well, the VM) has enough memory to handle the data size.

#### 2. WebSocket

- **Why it works**: WebSocket is ideal for real-time communication between the server and clients. It allows to broadcast canvas updates to all connected players instantly.
- **Considerations**:
  - Ensure WebSocket server can handle a large number of concurrent connections.
  - Implement rate limiting to prevent abuse (e.g., a single user spamming pixel updates).
  - Use a library like **Socket.IO** (for Node.js) or **gorilla/websocket** (for Golang) to simplify WebSocket implementation.

#### 3. Golang/Node.js Server

- **Why it works**:
  - **Node.js**: Great for real-time applications due to its event-driven architecture. It pairs well with WebSocket and Redis.
  - **Golang**: Excellent for high-performance, concurrent systems. It’s a good choice if you expect heavy traffic or need low-latency updates.
- **Considerations**:
  - If you’re more comfortable with JavaScript/TypeScript, Node.js might be easier to develop with.
  - Golang might require more boilerplate code but can handle higher loads more efficiently.

#### Additional Considerations:

1. **Canvas Rendering**:
   - Use **HTML5 Canvas** to render the canvas in the browser.
   - Optimize rendering to handle frequent updates efficiently.
2. **Scalability**:
   - If you expect a large number of users, consider horizontal scaling. Use a load balancer to distribute WebSocket connections across multiple server instances.
   - Redis can also be scaled using Redis Cluster or a managed service like AWS ElastiCache.
3. **Authentication and User Data**:
   - If you want to track user actions (e.g., who placed which pixel), you’ll need a traditional database like PostgreSQL or MongoDB.
   - Use JWT or sessions for user authentication.
4. **Rate Limiting and Abuse Prevention**:
   - Implement server-side checks to prevent users from placing pixels too frequently or flooding the server with requests.
   - Use Redis to track user activity and enforce limits.
5. **Frontend Framework**:
   - React is a good choice for the frontend. Use **React hooks** or a state management library like **Redux** or **Recoil** to manage the canvas state and updates.
6. **Deployment**:
   - Use a platform like **Docker** for containerization and **Kubernetes** for orchestration if you plan to scale.
   - Consider cloud providers like AWS, GCP, or Azure for hosting.

#### Suggested Tech Stack:

- **Frontend**: React + HTML5 Canvas (or React Konva)
- **Backend**: Node.js (with Socket.IO) or Golang (with gorilla/websocket)
- **Database**: Redis (for canvas state) + PostgreSQL/MongoDB (for user data if needed)
- **Deployment**: Docker + Kubernetes (optional, for scaling)

## Workflow:

1. A user places a pixel on the canvas.
2. The frontend sends the pixel data to the server via WebSocket.
3. The server updates the canvas state in Redis.
4. The server broadcasts the updated pixel to all connected clients via WebSocket.
5. Clients update their local canvas state and re-render the affected area.

---

## Implementation Complete ✅

### What Was Built

#### Backend (Node.js + Fastify)

- **Server**: `backend/src/server.ts` - Fastify HTTP/WebSocket server
- **Redis Client**: `backend/src/redis/client.ts` - Connection management
- **Canvas Service**: `backend/src/services/canvas.ts` - Core logic
  - 1000x1000 canvas grid
  - Emoji placement with validation
  - Rate limiting (5-minute cooldown per UUID)
  - Redis hash storage
- **tRPC Router**: `backend/src/trpc/router.ts` - API endpoints
  - `canvas.getState()` - Fetch full canvas
  - `canvas.placeEmoji()` - Place emoji (with cooldown check)
  - `canvas.generateUserId()` - Create user ID
- **WebSocket Manager**: `backend/src/websocket/manager.ts`
  - Real-time broadcasting to all clients
  - Connection tracking

#### Frontend (React + TanStack Start)

- **EmojiCanvas Component**: `src/components/EmojiCanvas.tsx`
  - HTML5 Canvas rendering with grid
  - Real-time emoji placement
  - WebSocket client integration
  - Cooldown display
  - Emoji picker (12 emojis)
  - Error handling

#### Infrastructure

- **Docker Compose**: `docker-compose.yml`
  - Redis service (redis:7-alpine)
  - Backend service (Node 24)
  - Volume mounts for development
- **Dockerfile**: `backend/Dockerfile` - Backend containerization
- **Environment**: `.env.local` - Configuration

#### Package Updates

Added dependencies:

- `fastify@^4.25.2` - HTTP server
- `@fastify/websocket@^11.2.0` - WebSocket support
- `@fastify/cors@^8.5.0` - CORS handling
- `redis@^4.7.1` - Redis client
- `nanoid@^4.0.2` - UUID generation
- `ws@^8.18.3` - WebSocket client types

Dev dependencies:

- `tsx@^4.21.0` - TypeScript runner
- `concurrently@^8.2.2` - Run multiple commands
- `@types/ws@^8.18.1` - WebSocket types

### Type Safety

✅ Backend fully type-safe (tsc --noEmit: PASS)
✅ Frontend types checked (some pre-existing TanStack issues)
✅ Biome formatting configured

### Scripts Added

- `dev:backend` - Run backend with tsx watch
- `dev:full` - Run frontend + backend concurrently
- `docker:up` - Start Docker Compose
- `docker:down` - Stop Docker Compose
- `check` - Full type checking (biome + tsc)

### How to Run

#### Quick Start

```bash
# Terminal 1: Start infrastructure
npm run docker:up

# Terminal 2: Start frontend
npm run dev

# Terminal 3: Start backend
npm run dev:backend
```

Or use:

```bash
npm run dev:full  # Runs both frontend and backend
```

#### Access

- Frontend: http://localhost:3000
- Backend: http://localhost:3001
- Redis: localhost:6379

### Features

✅ 1000x1000 canvas grid
✅ Real-time multiplayer with WebSocket
✅ 5-minute cooldown per user
✅ 12 emoji picker
✅ UUID-based user tracking
✅ Redis persistent state
✅ Type-safe tRPC endpoints
✅ Docker containerization
✅ Responsive UI with Tailwind CSS

### Next Steps (Optional Enhancements)

- [ ] User authentication (JWT tokens)
- [ ] Canvas persistence to disk
- [ ] Admin console for analytics
- [ ] Canvas chunking for large scaling
- [ ] Mobile touch support
- [ ] Sound effects
- [ ] Leaderboard by emoji count
