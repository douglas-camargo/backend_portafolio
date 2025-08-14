const CryptoJS = require('crypto-js');

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

const encrypt = (plainText) => {
  if (!ENCRYPTION_KEY) {
    throw new Error('Clave de encriptación no configurada');
  }
  
  if (!plainText?.trim()) {
    throw new Error('Texto a cifrar inválido o vacío');
  }
  
  try {
    const encrypted = CryptoJS.AES.encrypt(plainText, ENCRYPTION_KEY).toString();
    return encrypted;
  } catch (error) {
    throw new Error(`Error al cifrar los datos: ${error.message}`);
  }
};

const decrypt = (encryptedText) => {
  if (!ENCRYPTION_KEY) {
    throw new Error('Clave de encriptación no configurada');
  }
  
  if (!encryptedText?.trim()) {
    throw new Error('Texto cifrado inválido o vacío');
  }
  
  try {
    const decrypted = CryptoJS.AES.decrypt(encryptedText, ENCRYPTION_KEY);
    const result = decrypted.toString(CryptoJS.enc.Utf8);
    
    if (!result || result.length === 0) {
      throw new Error('Resultado del descifrado está vacío');
    }
    
    return result;
  } catch (error) {
    throw new Error(`Error al descifrar los datos: ${error.message}`);
  }
};

const decryptCredentials = (encryptedClientId, encryptedClientSecret) => {
  try {
    const credentials = {
      clientId: decrypt(encryptedClientId),
      clientSecret: decrypt(encryptedClientSecret)
    };
    
    return credentials;
  } catch (error) {
    throw new Error(`Error al descifrar las credenciales: ${error.message}`);
  }
};

const handleEncryptedCredentials = (req, res, next) => {
  try {
    const { encryptedClientId, encryptedClientSecret, clientId, clientSecret } = req.body;
    
    if (!encryptedClientId || !encryptedClientSecret) {
      return res.status(400).json({
        success: false,
        message: 'Las credenciales deben enviarse cifradas. Use encryptedClientId y encryptedClientSecret.',
        requiredFields: ['encryptedClientId', 'encryptedClientSecret']
      });
    }
    
    if (!ENCRYPTION_KEY) {
      return res.status(500).json({
        success: false,
        message: 'Servidor no configurado para cifrado de credenciales. Configure ENCRYPTION_KEY.'
      });
    }
    
    if (clientId || clientSecret) {
      return res.status(400).json({
        success: false,
        message: 'No envíe credenciales en texto plano. Solo use encryptedClientId y encryptedClientSecret.'
      });
    }
    
    const decrypted = decryptCredentials(encryptedClientId, encryptedClientSecret);
    
    req.body.clientId = decrypted.clientId;
    req.body.clientSecret = decrypted.clientSecret;
    delete req.body.encryptedClientId;
    delete req.body.encryptedClientSecret;
    
    next();
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: 'Error al procesar credenciales cifradas',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

const decryptAuthToken = (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'Token de autorización requerido. Formato: Authorization: Bearer <encrypted_token>'
      });
    }
    
    const encryptedToken = authHeader.startsWith('Bearer ') 
      ? authHeader.slice(7) 
      : authHeader;
    
    if (!encryptedToken) {
      return res.status(401).json({
        success: false,
        message: 'Token cifrado no proporcionado'
      });
    }
    
    if (!ENCRYPTION_KEY) {
      return res.status(500).json({
        success: false,
        message: 'Clave de descifrado no configurada en el servidor'
      });
    }
    
    const decryptedToken = decrypt(encryptedToken);
    
    req.headers['authorization'] = `Bearer ${decryptedToken}`;
    
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Error al descifrar el token',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

module.exports = {
  encrypt,
  decrypt,
  decryptCredentials,
  handleEncryptedCredentials,
  decryptAuthToken,
  ENCRYPTION_KEY
};
