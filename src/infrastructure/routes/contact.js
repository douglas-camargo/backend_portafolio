const express = require('express');
const router = express.Router();
const ContactController = require('../controllers/ContactController');
const { citasRateLimit: contactRateLimit, validateInput, authenticateToken } = require('../middleware/security');
const { decryptAuthToken } = require('../middleware/encryption');

const createContactRoutes = (contactRepository, emailService) => {
  const contactController = new ContactController(contactRepository, emailService);

  router.post('/', 
    decryptAuthToken,
    authenticateToken,
    contactRateLimit,
    validateInput,
    contactController.crearContacto.bind(contactController)
  );

  return router;
};

module.exports = createContactRoutes;
