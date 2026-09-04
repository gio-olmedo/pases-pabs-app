const {
    NOTIFICACION_BASE_URL,
    NOTIFICACION_USER,
    NOTIFICACION_PASSWORD,
    NOTIFICACIONES_ACTIVAS
} = require('../config/constants');

// Notifica por correo el estatus de una solicitud usando el servicio externo
// api-notificacion. Nunca debe tumbar el flujo principal (crear/aprobar/
// rechazar): si el correo falla, sólo se registra en consola.
class NotificacionService {
    constructor() {
        this.baseUrl = NOTIFICACION_BASE_URL;
    }

    authHeader() {
        const credenciales = Buffer
            .from(`${NOTIFICACION_USER}:${NOTIFICACION_PASSWORD}`)
            .toString('base64');
        return `Basic ${credenciales}`;
    }

    async enviarEstatusPaseMedico({ to, name, status, solicitudNo, folioPase, motivo, url }) {
        const payload = { to, name, status, solicitud_no: solicitudNo };
        if (folioPase) payload.folio_pase = folioPase;
        if (motivo) payload.motivo = motivo;
        if (url) payload.url = url;

        const response = await fetch(`${this.baseUrl}/send-pase-medico-status`, {
            method: 'POST',
            headers: {
                'Authorization': this.authHeader(),
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error en api-notificacion (${response.status}): ${errorText}`);
        }

        return await response.json();
    }

    // Envoltura que traga el error: la notificación es un efecto secundario,
    // no debe impedir que la solicitud se haya creado/aprobado/rechazado.
    // Respeta el switch NOTIFICACIONES_ACTIVAS para no mandar correos fuera
    // de producción.
    async notificarSinFallar(datos) {
        if (!NOTIFICACIONES_ACTIVAS) {
            console.log(`Notificación de estatus omitida (NOTIFICACIONES_ACTIVAS=false): ${datos.solicitudNo} -> ${datos.status}`);
            return;
        }

        try {
            await this.enviarEstatusPaseMedico(datos);
        } catch (error) {
            console.error('No se pudo enviar la notificación de estatus:', error.message);
        }
    }
}

const notificacionServiceInstance = new NotificacionService();

module.exports = {
    NotificacionService,
    notificacionService: notificacionServiceInstance
};
