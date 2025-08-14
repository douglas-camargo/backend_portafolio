class EmailService {
  async enviarEmailContacto(contactMessage) {
    throw new Error('Método enviarEmailContacto debe ser implementado por el adaptador');
  }

  async enviarEmailConfirmacion(contactMessage) {
    throw new Error('Método enviarEmailConfirmacion debe ser implementado por el adaptador');
  }
}

module.exports = EmailService;
