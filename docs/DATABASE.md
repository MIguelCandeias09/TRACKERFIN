# Database Schema - MongoDB

## Overview

A base de dados TrackerFin foi desenhada para armazenar informações sobre utilizadores, suas sessões de surf, e zonas de segurança configuradas. Utiliza MongoDB com geospatial indexes para queries eficientes de localização.

---

## Collections

### 1. **Users** 

Armazena informações de utilizadores da plataforma.

```javascript
{
  _id: ObjectId,
  
  // Personal Info
  name: String,              // Nome completo
  email: String,             // Email único
  password: String,          // Hash bcrypt
  phone: String,             // Telefone (opcional)
  profileImage: String,      // URL da imagem
  
  // Emergency Contact
  emergencyContact: {
    name: String,
    phone: String,
    email: String
  },
  
  // Preferences
  preferences: {
    notificationsEnabled: Boolean,  // Default: true
    sharePerformanceData: Boolean   // Default: false
  },
  
  // Role & Status
  role: String,              // 'user' | 'lifeguard' | 'admin'
  isActive: Boolean,         // Default: true
  
  // Timestamps
  createdAt: Date,
  updatedAt: Date
}
```

**Índices:**
- `email` (unique)
- `createdAt`

---

### 2. **Sessions**

Armazena dados de cada sessão de surf do utilizador.

```javascript
{
  _id: ObjectId,
  
  // Identificação
  userId: ObjectId,          // Referência ao User
  finId: String,             // ID único da quilha
  
  // Timings
  startTime: Date,           // Início da sessão
  endTime: Date,             // Fim (só tem valor se completado)
  status: String,            // 'active' | 'completed' | 'paused'
  
  // Location (GeoJSON)
  location: {
    type: "Point",
    coordinates: [longitude, latitude]  // GeoJSON format
  },
  safeZoneId: ObjectId,      // Referência à Safe Zone
  
  // Metrics (Agregados)
  metrics: {
    totalDistance: Number,    // Em metros
    maxSpeed: Number,         // Em km/h
    averageSpeed: Number,     // Em km/h
    timeInMotion: Number,     // Em segundos
    timeStationary: Number,   // Em segundos
    wavesCaught: Number       // Número de ondas
  },
  
  // Tracking Points (Histórico de localização)
  trackingPoints: [
    {
      timestamp: Date,
      latitude: Number,
      longitude: Number,
      speed: Number,          // km/h
      altitude: Number        // metros (opcional)
    }
  ],
  
  // Alerts
  alerts: [
    {
      type: String,           // 'zone_exit' | 'device_disconnect' | 'low_battery'
      timestamp: Date,
      message: String
    }
  ],
  
  // Notes
  notes: String,             // Notas do utilizador sobre a sessão
  
  // Timestamps
  createdAt: Date,
  updatedAt: Date
}
```

**Índices:**
- `userId` (lookup por utilizador)
- `location` (2dsphere para queries geoespaciais)
- `finId` (lookup rápido pelo device)
- `startTime` (para ordenação temporal)

**Exemplo Query:**
```javascript
// Encontrar todas as sessões de um utilizador no último mês
db.sessions.find({
  userId: ObjectId("..."),
  startTime: { $gte: new Date(Date.now() - 30*24*60*60*1000) }
}).sort({ startTime: -1 })

// Encontrar sessões perto de uma localização (5km)
db.sessions.find({
  location: {
    $near: {
      $geometry: { type: "Point", coordinates: [-8.0, 37.0] },
      $maxDistance: 5000  // metros
    }
  }
})
```

---

### 3. **SafeZones**

Armazena as zonas de segurança configuradas por cada utilizador.

```javascript
{
  _id: ObjectId,
  
  // Ownership
  userId: ObjectId,          // Utilizador que criou
  
  // Info
  name: String,              // Ex: "Praia da Costa"
  description: String,       // Descrição opcional
  
  // Geolocation (GeoJSON)
  center: {
    type: "Point",
    coordinates: [longitude, latitude]
  },
  radius: Number,            // Em metros (ex: 500)
  
  // Status & Alerts
  isActive: Boolean,         // Default: true
  alertsEnabled: Boolean,    // Default: true
  
  alertChannels: {
    push: Boolean,           // Default: true
    email: Boolean,          // Default: true
    sms: Boolean             // Default: false
  },
  
  // Timestamps
  createdAt: Date,
  updatedAt: Date
}
```

**Índices:**
- `userId` (lookup por utilizador)
- `center` (2dsphere para queries geoespaciais)

**Exemplo Query:**
```javascript
// Verificar se ponto está dentro de zona segura
db.safezones.findOne({
  userId: ObjectId("..."),
  center: {
    $near: {
      $geometry: { type: "Point", coordinates: [-8.0, 37.0] },
      $maxDistance: zone.radius
    }
  }
})
```

---

## Relações Entre Collections

```
┌─────────┐
│  Users  │
└────┬────┘
     │
     ├──> Sessions (userId)
     │    └──> SafeZones (safeZoneId)
     │
     └──> SafeZones (userId)
```

---

## Exemplo de Documento Completo

### User
```json
{
  "_id": ObjectId("507f1f77bcf86cd799439011"),
  "name": "João Silva",
  "email": "joao@example.com",
  "password": "$2a$10$...",
  "phone": "+351912345678",
  "profileImage": "https://...",
  "emergencyContact": {
    "name": "Maria Silva",
    "phone": "+351987654321",
    "email": "maria@example.com"
  },
  "preferences": {
    "notificationsEnabled": true,
    "sharePerformanceData": false
  },
  "role": "user",
  "isActive": true,
  "createdAt": "2024-03-16T10:30:00Z",
  "updatedAt": "2024-03-16T15:45:00Z"
}
```

### Session
```json
{
  "_id": ObjectId("507f1f77bcf86cd799439012"),
  "userId": ObjectId("507f1f77bcf86cd799439011"),
  "finId": "TF-001-2024",
  "startTime": "2024-03-16T08:00:00Z",
  "endTime": "2024-03-16T09:30:00Z",
  "status": "completed",
  "location": {
    "type": "Point",
    "coordinates": [-8.0, 37.0]
  },
  "safeZoneId": ObjectId("507f1f77bcf86cd799439013"),
  "metrics": {
    "totalDistance": 2500,
    "maxSpeed": 25.5,
    "averageSpeed": 18.2,
    "timeInMotion": 4500,
    "timeStationary": 1500,
    "wavesCaught": 8
  },
  "trackingPoints": [
    {
      "timestamp": "2024-03-16T08:00:00Z",
      "latitude": 37.0,
      "longitude": -8.0,
      "speed": 0,
      "altitude": 20
    }
    // ... mais pontos a cada 10 segundos
  ],
  "alerts": [
    {
      "type": "zone_exit",
      "timestamp": "2024-03-16T08:45:00Z",
      "message": "Saiu da zona de segurança"
    }
  ],
  "notes": "Ótimo dia! Muitas ondas",
  "createdAt": "2024-03-16T08:00:00Z",
  "updatedAt": "2024-03-16T09:30:00Z"
}
```

### SafeZone
```json
{
  "_id": ObjectId("507f1f77bcf86cd799439013"),
  "userId": ObjectId("507f1f77bcf86cd799439011"),
  "name": "Praia Costa",
  "description": "Zona segura perto da praia principal",
  "center": {
    "type": "Point",
    "coordinates": [-8.0, 37.0]
  },
  "radius": 500,
  "isActive": true,
  "alertsEnabled": true,
  "alertChannels": {
    "push": true,
    "email": true,
    "sms": false
  },
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-03-16T10:00:00Z"
}
```

---

## Considerações de Performance

1. **Indexação Geoespacial**
   - `Sessions.location` e `SafeZones.center` têm índices `2dsphere`
   - Essencial para queries de localização eficientes

2. **Bulk Tracking Points**
   - Considerar compressão de dados históricos
   - Implementar archiving após X dias

3. **Replicação**
   - Usar MongoDB Replica Set em produção
   - Necessário para proper transactions

4. **Sharding** (Futuro)
   - Quando crescer, considerar sharding por `userId`

---

## Migrações & Updates

Para adicionar novos campos:
1. Editar schema no modelo
2. Escrever migration script
3. Testar em desenvolvimento
4. Rodar migration em produção
5. Documentar mudanças

---

Última Actualização: Março 2024
