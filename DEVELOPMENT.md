# TrackerFin Development Guide

## 🎯 Project Overview

TrackerFin é uma aplicação web full-stack para monitorização inteligente de sessões de surf com rastreamento GPS em tempo real.

**Stack:**
- Frontend: React 18 + Vite + Tailwind CSS
- Backend: Node.js + Express + MongoDB
- Real-time: Socket.io
- Maps: Mapbox GL JS

---

## 📋 Development Workflow

### Frontend Development

#### Creating New Components
1. Create in `src/components/` with `.jsx` extension
2. Use named exports
3. Follow naming convention: PascalCase for component files
4. Accept props and keep components reusable

**Example:**
```jsx
// src/components/features/MyFeature/MyComponent.jsx
import React from 'react'
import { FiIcon } from 'react-icons/fi'

function MyComponent({ title, onAction }) {
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-bold text-primary-900">{title}</h2>
      <button
        onClick={onAction}
        className="mt-4 px-4 py-2 bg-accent-500 text-white rounded-lg hover:bg-accent-600"
      >
        Action
      </button>
    </div>
  )
}

export default MyComponent
```

#### Using API Services
```jsx
import sessionService from '../services/sessionService'

async function loadSessions() {
  try {
    const sessions = await sessionService.getAll(20, 0)
    setSessionList(sessions)
  } catch (error) {
    console.error('Failed to load sessions:', error)
  }
}
```

#### State Management
- Use React hooks (`useState`, `useEffect`) for local state
- Use Zustand for global state (if needed)
- Use React Query for server state (in future)

#### Styling
- Use Tailwind CSS utility classes
- Respect design tokens in `src/styles/theme.js`
- Custom styles in `.css` files if needed

### Backend Development

#### Creating New Routes
1. Create route file in `src/routes/`
2. Create corresponding controller in `src/controllers/`
3. Export router from route file

**Example:**
```javascript
// src/routes/myFeature.js
import express from 'express'
import { getMyFeature, createMyFeature } from '../controllers/myFeatureController.js'
import { authenticateToken } from '../middleware/auth.js'

const router = express.Router()

router.get('/', authenticateToken, getMyFeature)
router.post('/', authenticateToken, createMyFeature)

export default router
```

#### Creating New Models
1. Define schema in `src/models/`
2. Add indexes for common queries
3. Use proper validation

```javascript
// src/models/MyModel.js
import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true })

export default mongoose.model('MyModel', schema)
```

#### Error Handling
- Always use try-catch for async operations
- Return meaningful error messages
- Use HTTP status codes correctly (400, 401, 404, 500)

---

## 🎨 Design Standards

### Colors
```
Primary: #0a1628 (Dark Navy)
Accent: #00b4d8 (Cyan)
Success: #10b981
Warning: #f59e0b
Error: #ef4444
```

### Component Patterns
- Cards: `bg-white rounded-lg shadow-md p-6 border border-neutral-200`
- Buttons: `px-4 py-2 rounded-lg font-semibold transition-colors`
- Inputs: `w-full px-4 py-2 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-accent-500`

---

## 🚀 Common Tasks

### Add New Page
1. Create file in `src/pages/`
2. Create route in `src/App.jsx`
3. Import in appropriate layout

### Add New API Endpoint
1. Create route file in `backend/src/routes/`
2. Create controller in `backend/src/controllers/`
3. Mount in `backend/src/server.js`
4. Create service in `frontend/src/services/`

### Integrate New API Service
1. Create service file in `src/services/`
2. Use `api` instance from `api.js`
3. Export functions that match backend endpoints
4. Use in components with try-catch or React Query

---

## 🔐 Authentication

- JWT tokens stored in localStorage
- Token sent in Authorization header: `Bearer <token>`
- Invalid token redirects to `/login`
- Implement proper logout when token expires

---

## 📱 Responsive Design

- Mobile-first approach
- Tailwind breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px)
- Test on multiple screen sizes

---

## 🧪 Testing Reminders

- Test API calls with real data
- Mock Mapbox token for development
- Check console for errors
- Validate forms before submission
- Test error states

---

## 📚 Documentation

- Update FRONTEND.md when adding new features
- Document custom hooks and services
- Comment complex logic
- Keep API docs in sync with actual endpoints

---

## ⚡ Performance Tips

1. Code split pages with `React.lazy()`
2. Memoize expensive components with `React.memo()`
3. Use `useCallback` for event handlers in lists
4. Lazy load maps when not in viewport
5. Compress images

---

## 🐛 Debugging

**Frontend:**
- React DevTools extension
- Vite debug in browser
- Network tab for API calls

**Backend:**
- Console.log during development
- MongoDB Compass to inspect DB
- Postman/Thunder Client for endpoints

---

## 📞 Quick Reference

| Need | Location |
|------|----------|
| Color tokens | `src/styles/theme.js` |
| API routes | `backend/src/routes/` |
| Components | `src/components/` |
| Services | `src/services/` |
| Design docs | `docs/FRONTEND.md` |

---

**Last Updated:** March 16, 2024
