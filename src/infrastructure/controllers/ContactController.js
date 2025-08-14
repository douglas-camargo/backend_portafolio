const CrearContactoUseCase = require('../../domain/use-cases/CrearContactoUseCase');

class ContactController {
  constructor(contactRepository, emailService) {
    this.crearContactoUseCase = new CrearContactoUseCase(contactRepository, emailService);
  }

  async crearContacto(req, res) {
    try {
      const { name, email, subject, message } = req.body;

      const requiredFields = ['name', 'email', 'subject', 'message'];
      const missingFields = requiredFields.filter(field => !req.body[field]);
      
      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Campos requeridos faltantes: ${missingFields.join(', ')}`
        });
      }

      if (typeof name !== 'string' || typeof email !== 'string' || 
          typeof subject !== 'string' || typeof message !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Todos los campos deben ser cadenas de texto'
        });
      }

      // Validación de formato de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          message: 'Formato de email inválido'
        });
      }

      // Validación de longitud de campos
      if (name.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'El nombre no puede exceder 100 caracteres'
        });
      }

      if (email.length > 254) {
        return res.status(400).json({
          success: false,
          message: 'El email no puede exceder 254 caracteres'
        });
      }

      if (subject.length > 200) {
        return res.status(400).json({
          success: false,
          message: 'El asunto no puede exceder 200 caracteres'
        });
      }

      if (message.length > 2000) {
        return res.status(400).json({
          success: false,
          message: 'El mensaje no puede exceder 2000 caracteres'
        });
      }

      // Sanitización básica - eliminar scripts y HTML
      const sanitizeText = (text) => {
        return text
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/<[^>]*>/g, '')
          .trim();
      };

      const sanitizedData = {
        name: sanitizeText(name),
        email: email.toLowerCase().trim(),
        subject: sanitizeText(subject),
        message: sanitizeText(message)
      };

      const resultado = await this.crearContactoUseCase.execute(sanitizedData);

      if (resultado.success) {
        return res.status(201).json(resultado);
      } else {
        return res.status(400).json(resultado);
      }

    } catch (error) {
      return res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
}

module.exports = ContactController;
