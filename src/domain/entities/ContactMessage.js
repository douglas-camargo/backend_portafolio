const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class ContactMessage {
  constructor(id, name, email, subject, message, fechaCreacion, status = 'pendiente') {
    this.id = id;
    this.name = name;
    this.email = email;
    this.subject = subject;
    this.message = message || '';
    this.fechaCreacion = fechaCreacion;
    this.status = status;
    
    this.validate();
  }

  validate() {
    if (!this.id || typeof this.id !== 'string') {
      throw new Error('ID de mensaje es requerido y debe ser una cadena');
    }
    
    if (!this.name || typeof this.name !== 'string' || this.name.trim().length < 2) {
      throw new Error('Nombre es requerido y debe tener al menos 2 caracteres');
    }
    
    if (!this.email || !this.isValidEmail(this.email)) {
      throw new Error('Email es requerido y debe tener un formato válido');
    }
    
    if (!this.subject || typeof this.subject !== 'string' || this.subject.trim().length < 3) {
      throw new Error('Asunto es requerido y debe tener al menos 3 caracteres');
    }
    
    if (!this.message || typeof this.message !== 'string' || this.message.trim().length < 10) {
      throw new Error('Mensaje es requerido y debe tener al menos 10 caracteres');
    }
    
    if (this.message && this.message.length > 2000) {
      throw new Error('Mensaje no puede exceder 2000 caracteres');
    }
    
    if (!this.fechaCreacion || !(this.fechaCreacion instanceof Date)) {
      throw new Error('Fecha de creación es requerida y debe ser una fecha válida');
    }
  }

  isValidEmail(email) {
    return EMAIL_REGEX.test(email);
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      subject: this.subject,
      message: this.message,
      fechaCreacion: this.fechaCreacion.toISOString(),
      status: this.status
    };
  }

  static create(datosContacto) {
    const id = datosContacto.id || `MSG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const fechaCreacion = datosContacto.fechaCreacion ? new Date(datosContacto.fechaCreacion) : new Date();
    
    return new ContactMessage(
      id,
      datosContacto.name.trim(),
      datosContacto.email.trim().toLowerCase(),
      datosContacto.subject.trim(),
      datosContacto.message ? datosContacto.message.trim() : '',
      fechaCreacion,
      datosContacto.status || 'pendiente'
    );
  }
}

module.exports = ContactMessage;
