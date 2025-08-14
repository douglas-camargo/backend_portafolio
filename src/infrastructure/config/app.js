require('dotenv').config({ path: './config.env' });

const express = require('express');
const cors = require('cors');
const { 
  helmet, 
  corsOptions, 
  generalRateLimit, 
  pingRateLimit,
  pingFlexibleRateLimit,
  securityLogger, 
  securityHeaders,
  validateApiKey,
  generateToken,
  ddosProtection,
  renderDebug,
  sensitiveEndpointProtection
} = require('../middleware/security');

const { handleEncryptedCredentials } = require('../middleware/encryption');

const InMemoryContactRepository = require('../adapters/database/InMemoryContactRepository');
const NodemailerAdapter = require('../adapters/email/NodemailerAdapter');
const createContactRoutes = require('../routes/contact');

const validateEnvironment = () => {
  try {
    require('crypto-js');
  } catch (error) {
    process.exit(1);
  }
  
  const requiredVars = ['EMAIL_USER', 'EMAIL_PASS', 'JWT_SECRET', 'ENCRYPTION_KEY'];
  const missing = requiredVars.filter(varName => !process.env[varName]);
  
  if (process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.length < 32) {
    process.exit(1);
  }
  
  if (process.env.VALID_CLIENT_CREDENTIALS) {
    try {
      JSON.parse(process.env.VALID_CLIENT_CREDENTIALS);
    } catch (error) {
      process.exit(1);
    }
  }
  
  if (missing.length > 0) {
    process.exit(1);
  }
};

class App {
  constructor() {
    validateEnvironment();
    this.app = express();
    this.port = process.env.PORT || 3000;
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  setupMiddleware() {
    this.app.use(helmet);
    this.app.use(cors(corsOptions));
    this.app.use(generalRateLimit);
    this.app.use(securityLogger);
    this.app.use(securityHeaders);
    this.app.use(validateApiKey);
    this.app.use(express.json({ limit: '1mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '1mb' }));
    this.app.use((req, res, next) => {
      const realIP = req.headers['x-forwarded-for'] || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress ||
                     (req.connection.socket ? req.connection.socket.remoteAddress : null);
      req.realIP = realIP;
      next();
    });
  }

  setupRoutes() {
    const contactRepository = new InMemoryContactRepository();
    const emailService = new NodemailerAdapter();
    this.app.use('/api/contact', createContactRoutes(contactRepository, emailService));

    // Endpoint ping para mantener el servidor activo
    this.app.get('/ping', renderDebug, ddosProtection, pingRateLimit, (req, res) => {
      res.status(200).json({
        success: true,
        message: 'Servidor activo',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });

    this.app.post('/api/auth/token', ddosProtection, sensitiveEndpointProtection, handleEncryptedCredentials, (req, res) => {
      try {
        const { clientId, clientSecret } = req.body;
        
        if (!clientId || !clientSecret) {
          return res.status(400).json({
            success: false,
            message: 'clientId y clientSecret son requeridos (pueden ser cifrados o sin cifrar)',
            received: {
              clientId: !!clientId,
              clientSecret: !!clientSecret
            }
          });
        }

        const validCredentials = process.env.VALID_CLIENT_CREDENTIALS;
        if (validCredentials) {
          try {
            const credentials = JSON.parse(validCredentials);
            const isValid = credentials.some(cred => 
              cred.clientId === clientId && cred.clientSecret === clientSecret
            );
            
            if (!isValid) {
              return res.status(401).json({
                success: false,
                message: 'Credenciales inválidas',
                details: process.env.NODE_ENV === 'development' ? {
                  receivedClientId: clientId,
                  expectedClientIds: credentials.map(c => c.clientId)
                } : undefined
              });
            }
          } catch (parseError) {
            return res.status(500).json({
              success: false,
              message: 'Error de configuración del servidor',
              details: process.env.NODE_ENV === 'development' ? parseError.message : undefined
            });
          }
        }

        const token = generateToken({
          clientId,
          role: 'client',
          timestamp: new Date().toISOString()
        });

        res.status(200).json({
          success: true,
          message: 'Token generado exitosamente',
          data: {
            token,
            expiresIn: process.env.JWT_EXPIRES_IN || '24h',
            type: 'Bearer',
            environment: process.env.NODE_ENV || 'development',
            clientId: clientId
          }
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: 'Error al generar token',
          details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
      }
    });

    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        message: 'Endpoint no encontrado',
        path: req.originalUrl,
        method: req.method
      });
    });
  }

  setupErrorHandling() {
    this.app.use((error, req, res, next) => {
      if (error.isJoi) {
        return res.status(400).json({
          success: false,
          message: 'Datos de entrada inválidos',
          errors: error.details.map(detail => detail.message)
        });
      }

      if (error.message === 'No permitido por CORS') {
        return res.status(403).json({
          success: false,
          message: 'Acceso no permitido desde este origen'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    });
  }

  start() {
    this.app.listen(this.port);
  }
}

module.exports = App;
