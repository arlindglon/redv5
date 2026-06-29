# Roulette AI Predictor — Windows Setup Guide

## Prerequisites

1. **Node.js 18+** — Download from https://nodejs.org
2. **Bun** — Download from https://bun.sh
   ```powershell
   powershell -c "irm bun.sh/install.ps1 | iex"
   ```
3. **Git** — Download from https://git-scm.com

## Installation Steps

### Step 1: Clone / Copy the project
```powershell
git clone <repo-url>
cd dozen-v38v5
```
Or just copy the project folder to your Windows machine.

### Step 2: Install dependencies
```powershell
bun install
```

### Step 3: Setup database
```powershell
bun run db:push
```
This creates `db/custom.db` (SQLite file — no server needed).

### Step 4: Start the dev server
```powershell
bun run dev
```

### Step 5: Open browser
Go to `http://localhost:3000`

---

## What works on Windows (no changes needed)

- ✅ **Next.js 16** — fully cross-platform
- ✅ **TypeScript** — fully cross-platform
- ✅ **SQLite (Prisma)** — works on Windows (file-based, no server)
- ✅ **XGBoost Engine** — pure TypeScript, no Python needed
- ✅ **Survivor X (83 models)** — runs in browser
- ✅ **All AI/ML** — in-process TypeScript
- ✅ **Tailwind CSS + shadcn/ui** — cross-platform

## What was changed for Windows

1. **`.env`** — Changed from Linux absolute path to relative path:
   - Before: `file:/home/z/my-project/db/custom.db`
   - After: `file:./db/custom.db`

2. **`package.json` scripts** — Removed Linux-only commands (`tee`, `cp -r`):
   - `dev` — simplified to just `next dev -p 3000`
   - `build` — simplified to just `next build`
   - `start` — uses `cross-env` for NODE_ENV

3. **`.zscripts/*.sh`** — These are bash supervisor scripts. On Windows:
   - Just run `bun run dev` in a terminal (PowerShell or CMD)
   - The terminal stays open as long as you need the server

---

## Quick Start (PowerShell)

```powershell
# One-time setup
bun install
bun run db:push

# Run the app
bun run dev
```

## Quick Start (CMD)

```cmd
bun install
bun run db:push
bun run dev
```

---

## Troubleshooting

### Port 3000 already in use
```powershell
# Find and kill the process
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### Database not creating
```powershell
# Make sure the db folder exists
mkdir db
bun run db:push
```

### Prisma client not generated
```powershell
bun run db:generate
```
