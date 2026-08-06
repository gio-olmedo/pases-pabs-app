const express = require('express');
const { SolicitudController } = require('../controllers/solicitudController');
const { authenticateToken } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const router = express.Router();

// --- Ruta pública (formularios compartidos por QR) -------------------------
// 5 solicitudes por hora desde la misma IP. Suficiente para una familia que
// tramita varios pases seguidos, insuficiente para un envío automatizado.
const limiteSolicitudes = rateLimit({
    ventanaMs: 60 * 60 * 1000,
    maximo: 5,
    mensaje: 'Ha enviado varias solicitudes recientemente. Intente de nuevo más tarde.',
    soloExitosas: true
});

router.post('/', limiteSolicitudes, SolicitudController.crear);

// La consulta se protege con acuse + correo. Aquí SÍ cuentan los intentos
// fallidos —al contrario que en el alta—: los fallos repetidos son justamente
// la señal de que alguien está probando combinaciones a ver cuál pega.
const limiteConsultas = rateLimit({
    ventanaMs: 15 * 60 * 1000,
    maximo: 20,
    mensaje: 'Demasiados intentos de consulta. Espere unos minutos e intente de nuevo.'
});

router.post('/consulta', limiteConsultas, SolicitudController.consultar);

// Descarga del pase emitido. El hash del folio es la credencial.
router.get('/pase/:hash', SolicitudController.descargarPase);

// --- Rutas del panel (requieren sesión) ------------------------------------
router.post('/filter', authenticateToken, SolicitudController.filtrar);
router.get('/pendientes/count', authenticateToken, SolicitudController.contarPendientes);
router.post('/:id/aprobar', authenticateToken, SolicitudController.aprobar);
router.post('/:id/rechazar', authenticateToken, SolicitudController.rechazar);

module.exports = router;
