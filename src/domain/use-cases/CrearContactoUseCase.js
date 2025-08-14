const ContactMessage = require('../entities/ContactMessage');

class CrearContactoUseCase {
  constructor(contactRepository, emailService) {
    this.contactRepository = contactRepository;
    this.emailService = emailService;
  }

  async execute(datosContacto) {
    try {
      const contactMessage = ContactMessage.create(datosContacto);
      const mensajeGuardado = await this.contactRepository.save(contactMessage);
      const emailPromises = [
        this.emailService.enviarEmailContacto(mensajeGuardado),
        this.emailService.enviarEmailConfirmacion(mensajeGuardado)
      ];
      await Promise.allSettled(emailPromises);

      return {
        success: true,
        message: 'Tu mensaje ha sido enviado exitosamente. Te hemos enviado un email de confirmación.',
        messageId: mensajeGuardado.id
      };

    } catch (error) {
      return {
        success: false,
        message: error.message || 'Error al enviar el mensaje'
      };
    }
  }
}

module.exports = CrearContactoUseCase;
