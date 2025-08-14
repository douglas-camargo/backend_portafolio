class ContactRepository {
  async save(contactMessage) {
    throw new Error('Método save debe ser implementado por el adaptador');
  }
}

module.exports = ContactRepository;
