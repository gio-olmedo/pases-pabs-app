const { AuthService, authService, createAuthService } = require('./authService');
const { PDFService } = require('./pdfService');
const { FolioService, foliosService } = require('./folioService');
const { SolicitudService, solicitudService } = require('./solicitudService');

module.exports = {
    AuthService,
    authService,
    FolioService,
    foliosService,
    SolicitudService,
    solicitudService,
    createAuthService,
    PDFService
};