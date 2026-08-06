const { solicitudService } = require('../services/solicitudService');
const { pdfService } = require('../services/pdfService');

// Errores que son culpa del capturista/solicitante, no del servidor.
// `no encontr` cubre las tres formas que usan los servicios: "no encontrada",
// "no encontrado" y "No encontramos ninguna solicitud...".
const esErrorDeCaptura = (mensaje) =>
    /inválid|inválida|Capture|Indique|no puede ser|ya fue|no encontr|mínimo/i.test(mensaje);

class SolicitudController {
    /** Público: alta desde /solicitud/empleado y /solicitud/cliente */
    static async crear(req, res) {
        try {
            const resultado = await solicitudService.crear(req.body, req.ip);
            res.status(201).json(resultado);
        } catch (error) {
            console.error('Error al crear solicitud:', error.message);

            if (esErrorDeCaptura(error.message)) {
                return res.status(400).json({ error: error.message });
            }
            res.status(500).json({ error: 'No se pudo registrar la solicitud' });
        }
    }

    /** Público: consulta del propio solicitante con acuse + correo */
    static async consultar(req, res) {
        try {
            const { folioSolicitud, correo } = req.body || {};
            res.json(await solicitudService.consultar(folioSolicitud, correo));
        } catch (error) {
            // No se registra el correo capturado: sería dejar datos personales
            // regados en los logs por cada intento fallido.
            console.error('Consulta de solicitud fallida:', error.message);

            if (esErrorDeCaptura(error.message)) {
                return res.status(400).json({ error: error.message });
            }
            res.status(500).json({ error: 'No se pudo consultar la solicitud' });
        }
    }

    /**
     * Público: descarga del pase ya emitido.
     *
     * Va protegido por el hash del folio —el mismo del QR, 64 hexadecimales
     * imposibles de adivinar— y el servicio verifica además que el pase siga
     * vigente, para que revocarlo también corte esta descarga.
     */
    static async descargarPase(req, res) {
        try {
            const folio = await solicitudService.folioDescargable(req.params.hash);
            const doc = await pdfService.regeneratePDF(folio.id);

            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="pase-${folio.folio}.pdf"`);
            doc.pipe(res);
            doc.end();
        } catch (error) {
            console.error('Error al descargar el pase:', error.message);

            if (/inválido|no encontrado|desactivado/i.test(error.message)) {
                return res.status(404).json({ error: error.message });
            }
            res.status(500).json({ error: 'No se pudo generar el pase' });
        }
    }

    /** Panel: listado con filtros y paginación */
    static async filtrar(req, res) {
        try {
            res.json(await solicitudService.filtrar(req.body));
        } catch (error) {
            console.error('Error al filtrar solicitudes:', error);
            res.status(500).json({ error: 'Error al obtener las solicitudes' });
        }
    }

    /** Panel: contador para el indicador de pendientes */
    static async contarPendientes(req, res) {
        try {
            res.json({ pendientes: await solicitudService.contarPendientes() });
        } catch (error) {
            console.error('Error al contar solicitudes pendientes:', error);
            res.status(500).json({ error: 'Error al contar solicitudes pendientes' });
        }
    }

    /** Panel: aprobar y emitir el pase */
    static async aprobar(req, res) {
        try {
            const solicitud = await solicitudService.aprobar(
                req.params.id,
                req.body || {},
                req.user.username
            );
            res.json(solicitud);
        } catch (error) {
            console.error('Error al aprobar solicitud:', error.message);

            if (esErrorDeCaptura(error.message)) {
                return res.status(400).json({ error: error.message });
            }
            res.status(500).json({ error: 'No se pudo aprobar la solicitud' });
        }
    }

    /** Panel: rechazar indicando motivo */
    static async rechazar(req, res) {
        try {
            const solicitud = await solicitudService.rechazar(
                req.params.id,
                req.body?.motivoRechazo,
                req.user.username
            );
            res.json(solicitud);
        } catch (error) {
            console.error('Error al rechazar solicitud:', error.message);

            if (esErrorDeCaptura(error.message)) {
                return res.status(400).json({ error: error.message });
            }
            res.status(500).json({ error: 'No se pudo rechazar la solicitud' });
        }
    }
}

module.exports = { SolicitudController };
