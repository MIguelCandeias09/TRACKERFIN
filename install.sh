#!/bin/bash

# TrackerFin Installation Script

echo "🏄 TrackerFin Setup - Quick Install"
echo "===================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    echo "Get it at: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js $(node --version) found"
echo ""

# Frontend Setup
echo -e "${YELLOW}Installing Frontend...${NC}"
cd frontend
npm install
cp .env.example .env

echo -e "${GREEN}Frontend installed!${NC}"
echo "📝 Frontend setup: Edit frontend/.env and add your Mapbox token"
echo ""

# Backend Setup
echo -e "${YELLOW}Installing Backend...${NC}"
cd ../backend
npm install
cp .env.example .env

echo -e "${GREEN}Backend installed!${NC}"
echo "📝 Backend setup: Edit backend/.env and add your MongoDB URI"
echo ""

# Done
echo -e "${GREEN}✅ Setup Complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Edit frontend/.env (add VITE_MAPBOX_TOKEN)"
echo "2. Edit backend/.env (add MONGODB_URI)"
echo "3. Run backend: cd backend && npm run dev"
echo "4. Run frontend: cd frontend && npm run dev"
echo ""
echo "Frontend: http://localhost:5173"
echo "Backend: http://localhost:3000"
