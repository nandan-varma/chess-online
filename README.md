# Chess Online

Play chess with friends or AI. Built with TanStack Start, React 19, and TypeScript.

## 🚀 Quick Start

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000

## 🚀 Deploy

The app is a static SPA served as an assets-only Cloudflare Worker (`chess-online`) on
https://chess.nandanvarma.com. The `VITE_PUBLIC_FIREBASE_*` variables (see `.env.example`) are
public build-time values and must be present when building.

```bash
pnpm build
pnpm deploy
```

## ✨ Features

- **Play vs AI** - Challenge the computer with js-chess-engine
- **Local Game** - Play on the same device with a friend
- **Multiplayer** - Play online with friends using Firebase Realtime Database
- **Authentication** - Firebase Auth with email/password sign up
- **Real-time Sync** - Live game state synchronization across devices

## 🛠️ Tech Stack

- **Framework**: [TanStack Router](https://tanstack.com/router/latest) - Type-safe React SPA routing
- **Build Tool**: [Vite](https://vite.dev) - Next generation frontend tooling
- **Hosting**: [Cloudflare Workers](https://workers.cloudflare.com) - Static assets
- **React**: 19 - Latest React with improved performance
- **TypeScript**: 7 - Strict type checking
- **Styling**: Tailwind CSS 4 - Utility-first CSS
- **UI Components**: Radix UI + custom components
- **Database**: Firebase Realtime Database - Real-time game synchronization
- **Authentication**: Firebase Auth - Secure user management
- **Chess Engine**:
  - [chess.js](https://github.com/jhlywa/chess.js) - Chess logic and validation
  - [js-chess-engine](https://github.com/bsaleh/js-chess-engine) - AI opponent
- **Drag & Drop**: react-dnd - Chess piece movement
- **Notifications**: Sonner - Toast notifications
- **Icons**: Lucide React + FontAwesome
