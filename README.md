# 🎨 Emoji Garden

A multiplayer real-time emoji canvas application built with React, Fastify, Redis, and WebSocket. Similar to r/place but with emoji!

## 🌟 Features

- **Real-time Multiplayer**: Place emojis simultaneously with others using WebSocket
- **1000x1000 Canvas**: Large creative canvas for collaborative art
- **Rate Limiting**: 5-minute cooldown per user to prevent spam
- **Persistent State**: Canvas state stored in Redis
- **Type-Safe API**: Full TypeScript + tRPC for type-safe RPC calls
- **Responsive UI**: Built with React and Tailwind CSS
- **Docker Support**: Easy local development with Docker Compose

## 🚀 Quick Start

### Prerequisites

- Node.js 24+
- pnpm (or npm/yarn)
- Docker & Docker Compose (optional, for Redis)

### Installation

```bash
# Install dependencies
pnpm install

# Start Redis in Docker (recommended)
npm run docker:up

# In one terminal: Start backend
npm run dev:backend

# In another terminal: Start frontend
npm run dev

# Access the app at http://localhost:3000
```

### Alternative: Run Everything Together

```bash
# Terminal 1: Start Redis
npm run docker:up

# Terminal 2: Start both frontend and backend
npm run dev:full
```

## 📋 Available Scripts

```bash
# Development
npm run dev                 # Start frontend (Vite)
npm run dev:backend        # Start backend (Fastify)
npm run dev:full           # Run both frontend and backend

# Infrastructure
npm run docker:up          # Start Redis in Docker
npm run docker:down        # Stop Redis container

# Code Quality
npm run check              # Run type checking and formatting
npm run lint               # Lint code with Biome
npm run format             # Format code with Biome
npm run build              # Build frontend for production

# Testing
npm run test               # Run tests with Vitest
```

## 🏗️ Project Structure

```
emoji-garden/
├── backend/
│   ├── src/
│   │   ├── server.ts                 # Fastify HTTP + WebSocket server
│   │   ├── redis/
│   │   │   └── client.ts             # Redis connection management
│   │   ├── services/
│   │   │   └── canvas.ts             # Canvas business logic
│   │   ├── trpc/
│   │   │   ├── init.ts               # tRPC initialization
│   │   │   └── router.ts             # tRPC endpoints
│   │   └── websocket/
│   │       └── manager.ts            # WebSocket client management
│   ├── Dockerfile
│   └── tsconfig.json
├── src/
│   ├── components/
│   │   ├── EmojiCanvas.tsx           # Main canvas component
│   │   └── Header.tsx
│   ├── integrations/
│   │   └── trpc/
│   │       ├── client.ts
│   │       ├── init.ts
│   │       ├── react.ts
│   │       └── router.ts
│   ├── routes/
│   │   └── index.tsx
│   └── styles.css
├── docker-compose.yml
├── package.json
└── README.md
```

## 🎮 How to Use

1. **Open the App**: Navigate to http://localhost:3000
2. **Pick an Emoji**: Select from 12 available emojis (😀😂❤️👍🎉🔥✨🚀🌟💯🎨🌈)
3. **Click Canvas**: Click anywhere on the 1000x1000 canvas to place your emoji
4. **Wait for Cooldown**: After placing, you'll see a 5-minute countdown timer
5. **See Others**: Watch other users place emojis in real-time via WebSocket

## 🔌 API Endpoints

### tRPC Endpoints

All endpoints are accessed at `/api/trpc/:path`

#### `canvas.generateUserId` (GET)
Generate a unique user ID
```bash
curl "http://localhost:3001/api/trpc/canvas.generateUserId"
# Response: { userId: "unique-nanoid" }
```

#### `canvas.getState` (GET)
Get full canvas state
```bash
curl "http://localhost:3001/api/trpc/canvas.getState"
# Response: { canvasSize: 1000, pixels: { "x:y": "emoji", ... } }
```

#### `canvas.placeEmoji` (POST)
Place emoji on canvas
```bash
curl -X POST "http://localhost:3001/api/trpc/canvas.placeEmoji" \
  -H "Content-Type: application/json" \
  -d '{"x": 50, "y": 50, "emoji": "😀", "userId": "user-id"}'
# Response: { success: true, pixel: { x: 50, y: 50, emoji: "😀", timestamp: 123456 } }
```

#### `canvas.clearCanvas` (POST)
Clear entire canvas (admin function)
```bash
curl -X POST "http://localhost:3001/api/trpc/canvas.clearCanvas" \
  -H "Content-Type: application/json" \
  -d '{}'
# Response: { success: true }
```

### WebSocket

Connect to `/ws?userId={uuid}` for real-time updates

```javascript
const ws = new WebSocket(`ws://localhost:3001/ws?userId=${userId}`);

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.type === 'emoji-placed') {
    const { x, y, emoji, timestamp } = message.data;
    // Update canvas
  }
};
```

## 🛠️ Technology Stack

### Frontend
- **Framework**: React 19 with TanStack Start
- **State Management**: TanStack Query (React Query)
- **API Client**: tRPC with superjson
- **Styling**: Tailwind CSS
- **Build Tool**: Vite
- **Language**: TypeScript

### Backend
- **Runtime**: Node.js 24
- **HTTP Server**: Fastify 5.x
- **RPC**: tRPC 11.x
- **Real-time**: WebSocket (ws library)
- **Database**: Redis (in-memory key-value store)
- **Validation**: Zod
- **Language**: TypeScript

### Infrastructure
- **Containerization**: Docker
- **Orchestration**: Docker Compose
- **Code Quality**: Biome (formatting & linting)

## 📊 Data Model

### Canvas Storage (Redis)

```
HASH: canvas:emoji
  Key: "x:y" (e.g., "50:100")
  Value: emoji (e.g., "😀")

Key: cooldown:{userId}
  Value: timestamp
  TTL: 300 seconds
```

### Example
```
canvas:emoji:
  "50:100" -> "😀"
  "150:200" -> "😂"
  "250:300" -> "❤️"

cooldown:user123:
  value: 1766911248171
  ttl: 300s
```

## 🔒 Security & Limitations

### Current Implementation
- **No Authentication**: Uses UUID only (anonymous users)
- **Server-side Rate Limiting**: 5-minute cooldown per user
- **Input Validation**: Zod schema validation
- **CORS**: Configured for localhost development

### Future Security Enhancements
- JWT-based authentication
- User accounts with persistent history
- IP-based rate limiting
- Moderation system
- Admin dashboard

## 📈 Performance

### Canvas Specifications
- **Size**: 1000x1000 pixels
- **Max Pixels**: 1,000,000 (currently ~2 pixels with test data)
- **Storage Size**: ~2KB per 1,000 emojis in Redis
- **Concurrent Users**: Depends on server resources

### Optimization Opportunities
1. Canvas chunking for large grids
2. Differential updates (only send changes)
3. Message compression for WebSocket
4. Database persistence (PostgreSQL)
5. CDN for static assets
6. Server clustering with load balancing

## 🐛 Troubleshooting

### Backend won't start
```bash
# Ensure Redis is running
docker ps | grep redis

# If not, start it
npm run docker:up

# Check if port 3001 is free
lsof -i :3001
```

### Frontend can't connect to backend
```bash
# Verify backend is running on port 3001
curl http://localhost:3001/health

# Check browser console for WebSocket errors
# Ensure VITE_API_URL is set correctly in .env.local
```

### Canvas not syncing in real-time
```bash
# Check WebSocket connection in browser DevTools
# Verify backend is broadcasting messages
# Check browser console for errors

# Inspect Redis data
docker exec emoji-garden-redis redis-cli
> HGETALL canvas:emoji
```

### Type errors
```bash
# Run full type check
npm run check

# Fix formatting issues
npx biome format --write .
```

## 🔧 Environment Variables

Create `.env.local` file:

```env
# Frontend
VITE_API_URL=http://localhost:3001

# Backend
REDIS_URL=redis://localhost:6379
NODE_ENV=development
PORT=3001
```

## 📚 Documentation

- [PLAN.md](./PLAN.md) - Project planning and architecture
- [IMPLEMENTATION.md](./IMPLEMENTATION.md) - Technical implementation details
- [package.json](./package.json) - Dependencies and scripts

## 🚢 Deployment

### Docker Compose (Local)
```bash
npm run docker:up
npm run dev:backend
npm run dev
```

### Docker Image (Production)
```bash
# Build backend image
docker build -t emoji-garden-backend ./backend

# Run with Docker Compose
docker-compose up -d
```

### Environment Variables for Production
```env
REDIS_URL=redis://production-redis-host:6379
NODE_ENV=production
PORT=3001
VITE_API_URL=https://your-api-domain.com
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `npm run check` to verify code quality
5. Submit a pull request

## 📝 License

MIT

## 🎯 Future Enhancements

### Planned Features
- [ ] User authentication (JWT)
- [ ] Persistent database (PostgreSQL)
- [ ] Canvas history/undo
- [ ] Admin dashboard
- [ ] Analytics and leaderboard
- [ ] Mobile touch support
- [ ] Sound effects and animations
- [ ] Collaborative challenges
- [ ] Canvas themes
- [ ] Export as image

### Architecture Improvements
- [ ] Database persistence layer
- [ ] Caching layer (Redis Cluster)
- [ ] API rate limiting per IP
- [ ] Load balancing
- [ ] Kubernetes deployment
- [ ] Monitoring and observability
- [ ] Error tracking (Sentry)
- [ ] Performance monitoring

## 💬 Support

For issues or questions:
1. Check the [Troubleshooting](#-troubleshooting) section
2. Review [IMPLEMENTATION.md](./IMPLEMENTATION.md) for technical details
3. Open an issue on GitHub
4. Check browser console and backend logs

---

Made with 🎨 and ❤️ using React, Node.js, and Redis
