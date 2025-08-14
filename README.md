# API Backend - Portafolio

API REST para formulario de contacto con autenticación JWT y envío automático de emails.

## 🚀 Inicio Rápido

### 1. Configuración
```bash
npm install
# crear config.env con tus datos reales
npm run dev
```

### 2. Variables de Entorno Requeridas
```env
# Servidor
PORT=3000
NODE_ENV=development

# JWT (OBLIGATORIO)
JWT_SECRET=JWT_SECRET
JWT_EXPIRES_IN=24h

# Email (OBLIGATORIO)
EMAIL_SERVICE=EMAIL_SERVICE
EMAIL_USER=tu_email@gmail.com
EMAIL_PASS=tu_password_de_aplicacion_gmail

# Portafolio (OBLIGATORIO)
PORTFOLIO_NAME=Tu Nombre Completo
PORTFOLIO_EMAIL=contacto@tuportafolio.com

# Seguridad (OBLIGATORIO)
ENCRYPTION_KEY=ENCRYPTION_KEY
VALID_CLIENT_CREDENTIALS=[{"clientId":"clientId","clientSecret":"clientSecret"}]

# CORS (OPCIONAL)
ALLOWED_ORIGINS=http://localhost:5173,https://tu-dominio.com
```

## 📡 Integración de APIs

### Paso 1: Obtener Token
```javascript
// Frontend - Obtener token de acceso
const response = await fetch('http://localhost:3000/api/auth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    encryptedClientId: "TU_CLIENT_ID_CIFRADO",
    encryptedClientSecret: "TU_CLIENT_SECRET_CIFRADO"
  })
});

const { data } = await response.json();
const token = data.token;
```

### Paso 2: Enviar Mensaje de Contacto
```javascript
// Frontend - Enviar formulario
const contactData = {
  name: "Juan Pérez",
  email: "juan@ejemplo.com", 
  subject: "Consulta de proyecto",
  message: "Hola, me interesa tu trabajo..."
};

const response = await fetch('http://localhost:3000/api/contact', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${encryptedToken}`
  },
  body: JSON.stringify(contactData)
});

## 📋 Endpoints Disponibles

| Método | Endpoint | Descripción | Autenticación |
|--------|----------|-------------|---------------|
| POST | `/api/auth/token` | Generar token de acceso | ❌ |
| POST | `/api/contact` | Enviar mensaje de contacto | ✅ Bearer Token |