const nodemailer = require('nodemailer');
const EmailService = require('../../../application/services/EmailService');

// Función para escapar HTML y prevenir XSS
const escapeHtml = (text) => {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

const FECHA_OPTIONS = {
  timeZone: 'America/Caracas',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
};

class NodemailerAdapter extends EmailService {
  constructor() {
    super();
    this.transporter = this.createTransporter();
    this.verifyConnection();
  }

  createTransporter() {
    return nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || 'gmail',
      port: 465,
      secure: true,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  verifyConnection() {
    this.transporter.verify((error, success) => {
      if (error) {
        throw error;
      }
    });
  }

  formatearFecha(fechaCreacion) {
    return new Date(fechaCreacion).toLocaleString('es-ES', FECHA_OPTIONS);
  }

  async enviarEmailContacto(contactMessage) {
    const { id, name, email, subject, message, fechaCreacion } = contactMessage;
    const fechaFormateada = this.formatearFecha(fechaCreacion);

    const mailOptions = {
      from: `"Portafolio - ${process.env.PORTFOLIO_NAME}" <${process.env.EMAIL_USER}>`,
      to: process.env.PORTFOLIO_EMAIL,
      cc: process.env.EMAIL_USER,
      subject: `Nuevo Mensaje de Contacto - ${subject} - ${name}`,
      html: this.generateEmailContactoHTML(id, name, email, subject, message, fechaFormateada)
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      return info;
    } catch (error) {
      throw error;
    }
  }

  async enviarEmailConfirmacion(contactMessage) {
    const { id, name, email, subject, fechaCreacion } = contactMessage;
    const fechaFormateada = this.formatearFecha(fechaCreacion);

    const mailOptions = {
      from: `"${process.env.PORTFOLIO_NAME}" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Confirmación de Mensaje Recibido - ${subject}`,
      html: this.generateEmailConfirmacionHTML(id, name, subject, fechaFormateada)
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      return info;
    } catch (error) {
      throw error;
    }
  }

  generateEmailContactoHTML(id, name, email, subject, message, fechaFormateada) {
    // Escapar todos los datos del usuario para prevenir XSS
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message);
    const safePortfolioName = escapeHtml(process.env.PORTFOLIO_NAME);
    const safePortfolioEmail = escapeHtml(process.env.PORTFOLIO_EMAIL);
    
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin: 0; font-size: 28px;">💼 ${safePortfolioName}</h1>
            <p style="color: #6b7280; margin: 10px 0 0 0; font-size: 16px;">Nuevo Mensaje de Contacto</p>
          </div>
          
          <div style="background-color: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h2 style="color: #1e40af; margin: 0 0 15px 0; font-size: 20px;">📋 Detalles del Mensaje</h2>
            <p style="margin: 5px 0; color: #374151;"><strong>ID de Mensaje:</strong> ${id}</p>
            <p style="margin: 5px 0; color: #374151;"><strong>Fecha de Envío:</strong> ${fechaFormateada}</p>
            <p style="margin: 5px 0; color: #374151;"><strong>Asunto:</strong> ${safeSubject}</p>
          </div>
          
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="color: #374151; margin: 0 0 15px 0; font-size: 18px;">👤 Información del Contacto</h3>
            <p style="margin: 8px 0; color: #374151;"><strong>Nombre:</strong> ${safeName}</p>
            <p style="margin: 8px 0; color: #374151;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color: #2563eb;">${safeEmail}</a></p>
          </div>
          
          <div style="background-color: #fef3c7; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="color: #92400e; margin: 0 0 15px 0; font-size: 18px;">💬 Mensaje</h3>
            <p style="margin: 0; color: #78350f; line-height: 1.6; white-space: pre-wrap;">${safeMessage}</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; margin: 0; font-size: 14px;">
              Este mensaje fue enviado automáticamente desde el portafolio de ${safePortfolioName}
            </p>
            <p style="color: #6b7280; margin: 5px 0 0 0; font-size: 14px;">
              Email: ${safePortfolioEmail}
            </p>
          </div>
        </div>
      </div>
    `;
  }

  generateEmailConfirmacionHTML(id, name, subject, fechaFormateada) {
    // Escapar todos los datos del usuario para prevenir XSS
    const safeName = escapeHtml(name);
    const safeSubject = escapeHtml(subject);
    const safePortfolioName = escapeHtml(process.env.PORTFOLIO_NAME);
    const safePortfolioEmail = escapeHtml(process.env.PORTFOLIO_EMAIL);
    
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin: 0; font-size: 28px;">✅ Mensaje Recibido</h1>
            <p style="color: #6b7280; margin: 10px 0 0 0; font-size: 16px;">${safePortfolioName}</p>
          </div>
          
          <div style="background-color: #d1fae5; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h2 style="color: #065f46; margin: 0 0 15px 0; font-size: 20px;">🎉 ¡Gracias por contactarme!</h2>
            <p style="margin: 0; color: #065f46; line-height: 1.6;">
              Hola <strong>${safeName}</strong>, he recibido tu mensaje exitosamente. 
              Revisaré tu consulta y te responderé lo antes posible.
            </p>
          </div>
          
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="color: #374151; margin: 0 0 15px 0; font-size: 18px;">📋 Detalles de tu Mensaje</h3>
            <p style="margin: 8px 0; color: #374151;"><strong>ID de Mensaje:</strong> ${id}</p>
            <p style="margin: 8px 0; color: #374151;"><strong>Asunto:</strong> ${safeSubject}</p>
            <p style="margin: 8px 0; color: #374151;"><strong>Fecha de Envío:</strong> ${fechaFormateada}</p>
            <p style="margin: 8px 0; color: #374151;"><strong>Estado:</strong> <span style="color: #f59e0b; font-weight: bold;">En Revisión</span></p>
          </div>
          
          <div style="background-color: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="color: #1e40af; margin: 0 0 15px 0; font-size: 18px;">⏰ Próximos Pasos</h3>
            <ul style="margin: 0; padding-left: 20px; color: #1e40af;">
              <li style="margin-bottom: 8px;">Revisaré tu mensaje cuidadosamente</li>
              <li style="margin-bottom: 8px;">Te responderé en las próximas 24-48 horas</li>
              <li style="margin-bottom: 8px;">Si es necesario, programaremos una llamada</li>
              <li style="margin-bottom: 0;">Mantén este email como referencia</li>
            </ul>
          </div>
          
          <div style="background-color: #fef3c7; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="color: #92400e; margin: 0 0 15px 0; font-size: 18px;">💼 Sobre mi trabajo</h3>
            <p style="margin: 0; color: #78350f; line-height: 1.6;">
              Soy desarrollador de software especializado en crear soluciones digitales innovadoras. 
              Puedes ver más de mi trabajo en mi portafolio y conectar conmigo en redes sociales.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; margin: 0; font-size: 14px;">
              Gracias por tu interés en mi trabajo - ${safePortfolioName}
            </p>
            <p style="color: #6b7280; margin: 5px 0 0 0; font-size: 14px;">
              📧 Email: ${safePortfolioEmail}
            </p>
          </div>
        </div>
      </div>
    `;
  }
}

module.exports = NodemailerAdapter;
