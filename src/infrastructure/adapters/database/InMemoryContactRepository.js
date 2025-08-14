const ContactRepository = require('../../../domain/repositories/ContactRepository');

class InMemoryContactRepository extends ContactRepository {
  constructor() {
    super();
    this.messages = new Map();
  }

  async save(contactMessage) {
    try {
      if (!contactMessage || !contactMessage.id) {
        throw new Error('Mensaje de contacto inválido: ID requerido');
      }
      
      this.messages.set(contactMessage.id, contactMessage.toJSON());
      return contactMessage;
    } catch (error) {
      throw new Error(`Error al guardar el mensaje de contacto: ${error.message}`);
    }
  }
}

module.exports = InMemoryContactRepository;
