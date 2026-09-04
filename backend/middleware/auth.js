const jwt = require('jsonwebtoken');
const { JWT_SECRET, FIXED_API_TOKEN } = require('../config/constants');

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Token de acceso requerido' });
    }

    // Permitir token fijo declarado en .env (para agentes / CLI)
    const fixedToken = process.env.FIXED_API_TOKEN || FIXED_API_TOKEN;
    if (fixedToken && token === fixedToken) {
        req.user = { id: 0, username: 'system-agent', role: 'admin' };
        return next();
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido' });
        }
        req.user = user;
        next();
    });
};

module.exports = { authenticateToken };