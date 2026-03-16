# Quick Install & Run

## ⚡ Fast Setup (5 minutes)

### 1. Install Frontend
```bash
cd frontend
npm install
cp .env.example .env
# Edit .env: Add your Mapbox token (optional for now)
npm run dev
```
Visit: http://localhost:5173

### 2. Install Backend (new terminal)
```bash
cd backend
npm install
cp .env.example .env
# Edit .env: Add MongoDB URI (use local or Atlas)
npm run dev
```
Visit: http://localhost:3000/api/health

---

## 🎯 What You Get

✅ **Complete UI** - Beautiful dashboard with map
✅ **Routing** - All pages connected (Dashboard, Sessions, Zones, Profile)
✅ **Styling** - Tailwind + Brand colors (#0a1628, #00b4d8)
✅ **Components** - Reusable components (Header, Sidebar, Cards)
✅ **Mapbox** - Live map with safe zones (needs token)
✅ **Services** - API client ready for backend integration
✅ **Icons** - React Icons for beautiful UI

---

## 🗺️ Pages Ready to Use

| Page | Path | Status |
|------|------|--------|
| 🏠 Dashboard | `/` | ✅ With map & stats |
| 📋 Sessions | `/sessions` | ✅ List view |
| 🎯 Session Detail | `/sessions/:id` | 🔄 In progress |
| 🗺️ Safe Zones | `/zones` | ✅ With CRUD buttons |
| 👤 Profile | `/profile` | ✅ Edit form ready |
| 🔐 Login | `/login` | ✅ Beautiful design |

---

## 🔌 Next Steps

### Immediate (Today)
- [ ] Get Mapbox token (free at mapbox.com)
- [ ] Add token to `.env`
- [ ] Run `npm run dev` to see map working

### This Week
- [ ] Implement backend authentication
- [ ] Connect login/register to API
- [ ] Test API calls with real backend
- [ ] Add real session data to Dashboard

### Next Week
- [ ] Socket.io real-time tracking
- [ ] Implement session tracking
- [ ] Add zone alert system
- [ ] Polish UI based on feedback

---

## 🎨 Customizing

### Change Colors
Edit `frontend/tailwind.config.js` colors section

### Add New Page
1. Create in `src/pages/MyPage.jsx`
2. Add route in `src/App.jsx`
3. Add nav item in `src/components/common/Sidebar.jsx`

### Add New Component
1. Create in `src/components/`
2. Import and use in pages

---

## 🚨 Troubleshooting

**Port already in use?**
```bash
# Change in .env or let Vite pick next port
```

**Mapbox not showing?**
- Add token to `.env`
- Check browser console for errors
- Token must have "PUBLIC" access

**API not connecting?**
- Check backend is running on port 3000
- Check VITE_API_URL in frontend `.env`

---

## 📁 File Organization

```
frontend/
├── src/pages/         ← Add new pages here
├── src/components/    ← Add new components here
├── src/services/      ← Add API calls here
└── src/styles/        ← Design tokens

backend/
├── src/routes/        ← Add new endpoints
├── src/controllers/   ← Add business logic
├── src/models/        ← Add data models
└── src/middleware/    ← Add middlewares
```

---

## ✨ Features Included

✅ React Router for navigation
✅ Axios for API calls
✅ Mapbox GL for maps
✅ React Icons for UI
✅ Tailwind CSS for styling
✅ Responsive design
✅ Dark/Light mode ready
✅ Error handling

---

## 🎓 Learning Resources

- **Tailwind**: tailwindcss.com/docs
- **React**: react.dev
- **Mapbox**: docs.mapbox.com
- **Express**: expressjs.com

---

**Ready to code! 🚀**

Start with `npm run dev` in frontend folder.
