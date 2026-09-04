require('dotenv').config();

module.exports = {
    JWT_SECRET: process.env.JWT_SECRET || 'tu-jwt-secret-key',
    PORT: process.env.PORT || 3000,
    BCRYPT_ROUNDS: 10,
    TOKEN_EXPIRATION: process.env.TOKEN_EXPIRATION || '24h',
    APP_URL: process.env.APP_URL || 'http://localhost:3000',
    PABS_TOKEN: process.env.PABS_TOKEN || '',
    SIGGO_TOKEN: process.env.SIGGO_TOKEN || '',
    FIXED_API_TOKEN: process.env.FIXED_API_TOKEN || '',
    PABS_BASE_URL: process.env.PABS_BASE_URL || 'https://api.pabs-app.com',
    SIGGO_BASE_URL: process.env.SIGGO_BASE_URL || 'https://api.siggo.com.mx',
    NOTIFICACION_BASE_URL: process.env.NOTIFICACION_BASE_URL || 'https://api-notificacion.chavitosbien.tech/api',
    NOTIFICACION_USER: process.env.NOTIFICACION_USER || '',
    NOTIFICACION_PASSWORD: process.env.NOTIFICACION_PASSWORD || '',
    // Switch para cortar el envío de correos fuera de producción (pruebas
    // locales, staging) sin tener que tocar código.
    NOTIFICACIONES_ACTIVAS: process.env.NOTIFICACIONES_ACTIVAS === 'true'
};