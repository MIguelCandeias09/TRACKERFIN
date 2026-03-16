# API Documentation

## Base URL
```
Development: http://localhost:3000/api
Production: https://api.trackerfin.com
```

## Authentication
As rotas protegidas requerem JWT token no header:
```
Authorization: Bearer <token>
```

---

## Endpoints - Users

### 1. Registar Utilizador
**POST** `/api/auth/register`

**Request:**
```json
{
  "name": "João Silva",
  "email": "joao@example.com",
  "password": "senha123",
  "phone": "+351912345678"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "_id": "507f...",
      "name": "João Silva",
      "email": "joao@example.com"
    },
    "token": "eyJhbGc..."
  }
}
```

---

### 2. Login
**POST** `/api/auth/login`

**Request:**
```json
{
  "email": "joao@example.com",
  "password": "senha123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGc...",
    "user": {
      "_id": "507f...",
      "name": "João Silva",
      "email": "joao@example.com"
    }
  }
}
```

---

### 3. Obter Perfil (Protegido)
**GET** `/api/users/me`

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "_id": "507f...",
    "name": "João Silva",
    "email": "joao@example.com",
    "phone": "+351912345678",
    "emergencyContact": { ... },
    "preferences": { ... }
  }
}
```

---

### 4. Atualizar Perfil (Protegido)
**PUT** `/api/users/me`

**Request:**
```json
{
  "name": "João Silva",
  "phone": "+351912345678",
  "emergencyContact": {
    "name": "Maria Silva",
    "phone": "+351987654321",
    "email": "maria@example.com"
  }
}
```

**Response (200):**
```json
{
  "success": true,
  "data": { ... }
}
```

---

## Endpoints - Sessions

### 5. Criar Sessão
**POST** `/api/sessions` (Protegido)

**Request:**
```json
{
  "finId": "TF-001-2024",
  "safeZoneId": "507f..."
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "_id": "507f...",
    "userId": "507f...",
    "finId": "TF-001-2024",
    "startTime": "2024-03-16T10:00:00Z",
    "status": "active",
    "metrics": { ... }
  }
}
```

---

### 6. Obter Todas as Sessões
**GET** `/api/sessions` (Protegido)

**Query Parameters:**
```
?limit=20&skip=0&sortBy=startTime&order=desc
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "sessions": [ ... ],
    "total": 45,
    "limit": 20,
    "skip": 0
  }
}
```

---

### 7. Obter Sessão por ID
**GET** `/api/sessions/:id` (Protegido)

**Response (200):**
```json
{
  "success": true,
  "data": { ... }
}
```

---

### 8. Encerrar Sessão
**PUT** `/api/sessions/:id/end` (Protegido)

**Request:**
```json
{
  "notes": "Ótimo dia!"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "status": "completed",
    "endTime": "2024-03-16T11:00:00Z"
  }
}
```

---

### 9. Atualizar Localização em Tempo Real
**POST** `/api/sessions/:id/tracking` (Protegido)

**Request:**
```json
{
  "latitude": 37.0,
  "longitude": -8.0,
  "speed": 15.5,
  "altitude": 20
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "trackingPoint": { ... }
  }
}
```

---

## Endpoints - Safe Zones

### 10. Criar Zona Segura
**POST** `/api/zones` (Protegido)

**Request:**
```json
{
  "name": "Praia Costa",
  "description": "Zona segura perto da praia principal",
  "latitude": 37.0,
  "longitude": -8.0,
  "radius": 500,
  "alertChannels": {
    "push": true,
    "email": true,
    "sms": false
  }
}
```

**Response (201):**
```json
{
  "success": true,
  "data": { ... }
}
```

---

### 11. Obter Zonas Seguras
**GET** `/api/zones` (Protegido)

**Response (200):**
```json
{
  "success": true,
  "data": [ ... ]
}
```

---

### 12. Atualizar Zona Segura
**PUT** `/api/zones/:id` (Protegido)

**Request:**
```json
{
  "name": "Praia Costa Nova",
  "radius": 600
}
```

**Response (200):**
```json
{
  "success": true,
  "data": { ... }
}
```

---

### 13. Eliminar Zona Segura
**DELETE** `/api/zones/:id` (Protegido)

**Response (200):**
```json
{
  "success": true,
  "message": "Zone deleted successfully"
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "status": 400,
  "message": "Invalid request data"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "status": 401,
  "message": "Invalid or missing token"
}
```

### 404 Not Found
```json
{
  "success": false,
  "status": 404,
  "message": "Resource not found"
}
```

### 500 Server Error
```json
{
  "success": false,
  "status": 500,
  "message": "Internal server error"
}
```

---

## Real-time Events (Socket.io)

### Connect
```javascript
socket.on('connect', () => {
  socket.emit('join_session', { sessionId: '507f...' })
})
```

### Track Position Update
```javascript
socket.on('location_updated', (data) => {
  // { sessionId, latitude, longitude, speed, timestamp }
})
```

### Alert
```javascript
socket.on('alert', (data) => {
  // { sessionId, type, message, timestamp }
})
```

---

Última Actualização: Março 2024
