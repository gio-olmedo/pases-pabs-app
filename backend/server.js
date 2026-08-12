require("reflect-metadata");

const express = require('express');
const path = require('path');
const { AppDataSource } = require('./config/database');
const { PORT } = require('./config/constants');

// Importar rutas
const authRoutes = require('./routes/auth');
const pdfRoutes = require('./routes/pdf');
const foliosRoutes = require('./routes/folios');
const solicitudesRoutes = require('./routes/solicitudes');
const siggoRoutes = require('./routes/siggo');
const app = express();

// Necesario para que req.ip refleje la IP real detrás de un proxy inverso
// (nginx, Cloudflare). Sin esto el rate limiting vería una sola IP para todos.
app.set('trust proxy', 1);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../frontend')));

// Configurar rutas
app.use('/api/auth', authRoutes);
app.use('/api/folios', foliosRoutes);
app.use('/api/solicitudes', solicitudesRoutes);
app.use('/gateway', siggoRoutes);
app.use('/api/gateway', siggoRoutes);
app.use('/api', pdfRoutes);

// Rutas para servir el frontend
app.get('/verify/*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/verify.html'));
});

// ---------------------------------------------------------------------------
// Portal externo. Todo lo que usa un empleado o cliente cuelga de /portal:
// el menú, los dos formularios de solicitud y la consulta del trámite.
// Es la única dirección que hace falta compartir o convertir en QR.
// ---------------------------------------------------------------------------
const paginaExterna = (archivo) => (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/', archivo));
};

app.get('/portal', paginaExterna('portal.html'));
app.get('/portal/solicitud/empleado', paginaExterna('solicitud-empleado.html'));
app.get('/portal/solicitud/cliente', paginaExterna('solicitud-cliente.html'));
app.get('/portal/consulta', paginaExterna('consulta.html'));

// Rutas anteriores: se conservan como redirección para no romper los QR o
// enlaces que ya se hayan compartido. Es 302 (temporal) a propósito: un 301
// queda cacheado de forma permanente en los navegadores y sería difícil de
// revertir si mañana se reorganizan las direcciones otra vez.
app.get('/solicitud/empleado', (req, res) => res.redirect(302, '/portal/solicitud/empleado'));
app.get('/solicitud/cliente', (req, res) => res.redirect(302, '/portal/solicitud/cliente'));
app.get('/consulta', (req, res) => {
    // Se conserva la query para no perder el ?acuse= de los enlaces directos
    const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
    res.redirect(302, '/portal/consulta' + query);
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});


// Inicializar base de datos y servidor
AppDataSource.initialize()
    .then(() => {
        console.log('Base de datos conectada exitosamente');
        
        app.listen(PORT, () => {
            console.log(`Servidor corriendo en puerto ${PORT}`);
            console.log(`Frontend disponible en: http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error('Error al conectar a la base de datos:', error);
    });

module.exports = app;
