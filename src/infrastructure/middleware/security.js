const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');

const createRateLimit = (windowMs = 15 * 60 * 1000, max = 100, message = 'Demasiadas solicitudes desde esta IP') => {
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message,
      retryAfter: Math.ceil(windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
    keyGenerator: (req) => {
      // Detección mejorada de IP real para Render y otros servicios
      let realIP = req.headers['x-forwarded-for'];
      
      if (realIP) {
        // x-forwarded-for puede contener múltiples IPs separadas por comas
        realIP = realIP.split(',')[0].trim();
      } else {
        // Fallbacks para diferentes servicios
        realIP = req.headers['x-real-ip'] ||
                 req.headers['cf-connecting-ip'] ||
                 req.headers['x-client-ip'] ||
                 req.connection?.remoteAddress ||
                 req.socket?.remoteAddress ||
                 req.ip ||
                 'unknown';
      }
      
      // Para Render, si no hay IP real, usar User-Agent como fallback
      if (realIP === 'unknown' || realIP === '::1' || realIP === '127.0.0.1') {
        const userAgent = req.get('User-Agent') || 'unknown';
        realIP = `ua-${userAgent.substring(0, 50)}`;
      }
      
      return realIP;
    },
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
        retryAfter: Math.ceil(windowMs / 1000)
      });
    }
  });
};

const contactRateLimit = createRateLimit(
  15 * 60 * 1000,
  10,
  'Demasiadas solicitudes de contacto. Por favor, espera antes de intentar nuevamente.'
);

const pingRateLimit = createRateLimit(
  13 * 60 * 1000, // 13 minutos
  1, // máximo 1 petición cada 13 minutos
  'Demasiadas solicitudes de ping. Por favor, espera 13 minutos antes de intentar nuevamente.'
);

// Rate limit más flexible para ping (permite peticiones cada 2 minutos)
const pingFlexibleRateLimit = createRateLimit(
  2 * 60 * 1000, // 2 minutos
  1, // máximo 1 petición cada 2 minutos
  'Demasiadas solicitudes de ping. Por favor, espera 2 minutos antes de intentar nuevamente.'
);

const generalRateLimit = createRateLimit(
  15 * 60 * 1000,
  100,
  'Demasiadas solicitudes. Por favor, espera antes de intentar nuevamente.'
);

const corsOptions = {
  origin: function (origin, callback) {
    const envOrigins = process.env.ALLOWED_ORIGINS;
    const allowedOrigins = envOrigins 
      ? envOrigins.split(',').map(origin => origin.trim())
      : [
          'http://localhost:3000',
          'http://localhost:3001',
          'http://localhost:5173',
          'http://localhost:4173',
          'http://localhost:8080',
          'http://localhost:3000',
          'https://portafolio-gray-pi.vercel.app'
        ];
    
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    if (!origin) return callback(null, true);
    
    // Normalizar el origen removiendo la barra final si existe
    const normalizedOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
    
    if (allowedOrigins.indexOf(normalizedOrigin) !== -1) {
      callback(null, true);
    } else {
      console.log(`CORS bloqueado para origen: ${origin} (normalizado: ${normalizedOrigin})`);
      console.log(`Orígenes permitidos:`, allowedOrigins);
      callback(new Error('No permitido por CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-API-Key'],
  exposedHeaders: ['X-Total-Count', 'X-Rate-Limit-Remaining']
};

const validateInput = (req, res, next) => {
  const contentType = req.get('Content-Type');
  if (req.method === 'POST' && (!contentType || !contentType.includes('application/json'))) {
    return res.status(400).json({
      success: false,
      message: 'Content-Type debe ser application/json'
    });
  }

  const contentLength = parseInt(req.get('Content-Length') || '0');
  if (contentLength > 1024 * 1024) {
    return res.status(413).json({
      success: false,
      message: 'Payload demasiado grande'
    });
  }

  next();
};

const securityLogger = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.url,
      ip: req.realIP || req.ip,
      userAgent: req.get('User-Agent')?.substring(0, 100),
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length') || 0
    };

  });

  next();
};

const securityHeaders = (req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
};

const validateApiKey = (req, res, next) => {
  const apiKey = req.get('X-API-Key');
  const validApiKeys = process.env.API_KEYS ? process.env.API_KEYS.split(',') : [];
  
  if (validApiKeys.length === 0) {
    return next();
  }
  
  if (!apiKey || !validApiKeys.includes(apiKey)) {
    return res.status(401).json({
      success: false,
      message: 'API key inválida o faltante'
    });
  }
  
  next();
};

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Token de acceso requerido. Formato: Authorization: Bearer <token>'
    });
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: 'Error de configuración del servidor'
      });
    }

    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expirado'
      });
    } else if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token inválido'
      });
    } else {
      return res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  }
};

const generateToken = (payload) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET no configurado');
  }
  
  return jwt.sign(payload, secret, { 
    expiresIn: process.env.JWT_EXPIRES_IN || '24h' 
  });
};

// Middleware para detectar patrones sospechosos de DDoS
const ddosProtection = (req, res, next) => {
  const userAgent = req.get('User-Agent') || '';
  const ip = req.realIP || req.ip;
  
  // Detectar User-Agents sospechosos
  const suspiciousPatterns = [
    /bot/i, /crawler/i, /spider/i, /scraper/i,
    /curl/i, /wget/i, /python/i, /java/i,
    /masscan/i, /nmap/i, /sqlmap/i
  ];
  
  const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(userAgent));
  
  if (isSuspicious) {
    console.log(`Petición sospechosa detectada - IP: ${ip}, User-Agent: ${userAgent}`);
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado'
    });
  }
  
  next();
};

// Middleware de debug específico para Render
const renderDebug = (req, res, next) => {
  const realIP = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
                 req.headers['x-real-ip'] ||
                 req.headers['cf-connecting-ip'] ||
                 req.headers['x-client-ip'] ||
                 req.connection?.remoteAddress ||
                 req.socket?.remoteAddress ||
                 req.ip ||
                 'unknown';
  
  const userAgent = req.get('User-Agent') || 'unknown';
  const finalIP = realIP === 'unknown' || realIP === '::1' || realIP === '127.0.0.1' 
    ? `ua-${userAgent.substring(0, 50)}` 
    : realIP;
  
  console.log(`[RENDER DEBUG] Endpoint: ${req.url}`);
  console.log(`[RENDER DEBUG] IP detectada: ${finalIP}`);
  console.log(`[RENDER DEBUG] Headers relevantes:`, {
    'x-forwarded-for': req.headers['x-forwarded-for'],
    'x-real-ip': req.headers['x-real-ip'],
    'cf-connecting-ip': req.headers['cf-connecting-ip'],
    'x-client-ip': req.headers['x-client-ip'],
    'user-agent': userAgent.substring(0, 100)
  });
  
  next();
};

// Middleware adicional para endpoints sensibles (auth, contact)
const sensitiveEndpointProtection = (req, res, next) => {
  const userAgent = req.get('User-Agent') || '';
  const ip = req.realIP || req.ip;
  const contentType = req.get('Content-Type') || '';
  
  // Detectar patrones más específicos para endpoints sensibles
  const sensitivePatterns = [
    /sqlmap/i, /burp/i, /zap/i, /nikto/i, /dirb/i, /gobuster/i,
    /hydra/i, /medusa/i, /john/i, /hashcat/i, /aircrack/i,
    /metasploit/i, /nmap/i, /masscan/i, /angryip/i,
    /postman/i, /insomnia/i, /thunder/i, /restclient/i
  ];
  
  // Verificar Content-Type para endpoints POST
  if (req.method === 'POST' && !contentType.includes('application/json')) {
    console.log(`Content-Type inválido detectado - IP: ${ip}, Content-Type: ${contentType}`);
    return res.status(400).json({
      success: false,
      message: 'Content-Type debe ser application/json'
    });
  }
  
  const isSuspicious = sensitivePatterns.some(pattern => pattern.test(userAgent));
  
  if (isSuspicious) {
    console.log(`Herramienta de hacking detectada - IP: ${ip}, User-Agent: ${userAgent}`);
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado'
    });
  }
  
  next();
};

module.exports = {
  citasRateLimit: contactRateLimit,
  pingRateLimit,
  pingFlexibleRateLimit,
  generalRateLimit,
  corsOptions,
  validateInput,
  securityLogger,
  securityHeaders,
  validateApiKey,
  authenticateToken,
  generateToken,
  ddosProtection,
  renderDebug,
  sensitiveEndpointProtection,
  helmet: helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "https://portafolio-gray-pi.vercel.app"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
};
