/**
 * Limitador de peticiones por IP, en memoria.
 *
 * Pensado para el endpoint público de solicitudes: evita que alguien llene la
 * tabla con envíos automatizados.
 *
 * Limitación conocida: el contador vive en la memoria del proceso. Si algún día
 * se corre la app con varias instancias (PM2 en modo cluster, contenedores
 * replicados), cada una llevará su propia cuenta y el límite efectivo se
 * multiplica. En ese escenario hay que cambiar a `express-rate-limit` con un
 * store compartido (Redis).
 */

const registro = new Map(); // ip -> number[] (timestamps)

// Barrido periódico para que el Map no crezca sin control.
const LIMPIEZA_MS = 10 * 60 * 1000;
const limpieza = setInterval(() => {
    const ahora = Date.now();
    for (const [ip, marcas] of registro.entries()) {
        // Se conserva la ventana más larga que usamos (1 hora)
        const vigentes = marcas.filter(t => ahora - t < 60 * 60 * 1000);
        if (vigentes.length === 0) {
            registro.delete(ip);
        } else {
            registro.set(ip, vigentes);
        }
    }
}, LIMPIEZA_MS);

// No mantener vivo el proceso sólo por el temporizador de limpieza.
if (typeof limpieza.unref === 'function') limpieza.unref();

/**
 * @param {object} opciones
 * @param {number} opciones.ventanaMs      Tamaño de la ventana en milisegundos
 * @param {number} opciones.maximo         Peticiones permitidas dentro de la ventana
 * @param {string} opciones.mensaje        Mensaje devuelto al bloquear
 * @param {boolean} opciones.soloExitosas  Si es true, las respuestas de error no
 *   consumen cuota. Importante en formularios públicos: sin esto, alguien que
 *   se equivoca cinco veces al capturar queda bloqueado una hora.
 */
const rateLimit = ({ ventanaMs, maximo, mensaje, soloExitosas = false }) => {
    return (req, res, next) => {
        const ip = req.ip || req.connection?.remoteAddress || 'desconocida';
        const ahora = Date.now();

        const marcas = (registro.get(ip) || []).filter(t => ahora - t < ventanaMs);

        if (marcas.length >= maximo) {
            const esperaMs = ventanaMs - (ahora - marcas[0]);
            res.setHeader('Retry-After', Math.ceil(esperaMs / 1000));
            return res.status(429).json({
                error: mensaje || 'Demasiadas peticiones. Intente más tarde.'
            });
        }

        marcas.push(ahora);
        registro.set(ip, marcas);

        if (soloExitosas) {
            // Se devuelve la marca si la petición terminó en error.
            res.on('finish', () => {
                if (res.statusCode >= 400) {
                    const actuales = registro.get(ip);
                    if (!actuales) return;
                    const i = actuales.indexOf(ahora);
                    if (i !== -1) actuales.splice(i, 1);
                }
            });
        }

        next();
    };
};

module.exports = { rateLimit };
