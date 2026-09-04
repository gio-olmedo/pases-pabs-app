const { AppDataSource } = require('../config/database');
const { Solicitudes } = require('../entities/Solicitudes');
const { foliosService } = require('./folioService');
const { notificacionService } = require('./notificacionService');
const { APP_URL } = require('../config/constants');

// Catálogos aceptados. Se validan en el servidor porque el endpoint de
// creación es público: no se puede confiar en la validación del navegador.
const TIPOS_PERSONA = ['empleado', 'cliente'];
const PARA_QUIEN = ['titular', 'familiar'];
const TIPOS_PACIENTE = ['titular', 'hijo', 'esposo', 'beneficiario'];
const TIPOS_ATENCION = ['consulta', 'examen_medico', 'accidente'];
const ESTATUS = ['pendiente', 'aprobada', 'rechazada'];

// Recorta y normaliza texto libre que llega de una página pública.
const limpiar = (valor, maximo) => {
    if (valor === null || valor === undefined) return null;
    const texto = String(valor).trim().replace(/\s+/g, ' ');
    if (!texto) return null;
    return texto.slice(0, maximo);
};

// El correo se guarda y se compara siempre en minúsculas: es la mitad de la
// credencial con la que el solicitante consulta su trámite, y nadie recuerda
// con qué mayúsculas lo escribió.
const limpiarCorreo = (valor) => {
    const texto = limpiar(valor, 150);
    return texto ? texto.toLowerCase() : null;
};

// Validación deliberadamente laxa: sólo descarta lo que claramente no es un
// correo. Comprobar de verdad que existe es trabajo del envío, no de un regex.
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class SolicitudService {
    constructor(solicitudRepository = null, folioService = null) {
        this.solicitudRepository = solicitudRepository || AppDataSource.getRepository(Solicitudes);
        this.folioService = folioService || foliosService;
        this.notificacionService = notificacionService;
    }

    // Dispara (sin esperar ni tumbar el flujo) el correo de estatus de una
    // solicitud. El nombre a saludar es el del titular; para clientes recién
    // creados aún no se captura, así que se usa el número de contrato.
    notificarEstatus(solicitud, extra = {}) {
        const nombre = solicitud.nombreTitular || solicitud.numeroContrato || 'Solicitante';

        // Con acuse + correo precargados, el solicitante llega directo a su
        // resultado sin tener que volver a capturarlos.
        const url = `${APP_URL}/portal/consulta?${new URLSearchParams({
            acuse: solicitud.folioSolicitud,
            correo: solicitud.correo
        })}`;

        this.notificacionService.notificarSinFallar({
            to: solicitud.correo,
            name: nombre,
            status: solicitud.estatus,
            solicitudNo: solicitud.folioSolicitud,
            url,
            ...extra
        });
    }

    // ------------------------------------------------------------------
    // Alta desde las páginas públicas
    // ------------------------------------------------------------------

    /**
     * Valida y normaliza el payload público. Devuelve el objeto ya limpio o
     * lanza un Error con un mensaje apto para mostrarse al solicitante.
     */
    validarSolicitud(data) {
        if (!data || typeof data !== 'object') {
            throw new Error('Solicitud inválida');
        }

        const tipoPersona = limpiar(data.tipoPersona, 50);
        if (!TIPOS_PERSONA.includes(tipoPersona)) {
            throw new Error('Tipo de persona inválido');
        }

        const paraQuien = limpiar(data.paraQuien, 20);
        if (!PARA_QUIEN.includes(paraQuien)) {
            throw new Error('Indique para quién es el pase');
        }

        const tipoAtencion = limpiar(data.tipoAtencion, 100);
        if (!TIPOS_ATENCION.includes(tipoAtencion)) {
            throw new Error('Motivo de la visita inválido');
        }

        const correo = limpiarCorreo(data.correo);
        if (!correo || !CORREO_VALIDO.test(correo)) {
            throw new Error('Capture un correo electrónico válido');
        }

        // --- Fecha: obligatoria, con formato válido y no anterior a hoy ---
        const fecha = limpiar(data.fecha, 10);
        if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
            throw new Error('Fecha inválida');
        }
        const hoy = new Date();
        const hoyISO = new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000)
            .toISOString().split('T')[0];
        if (fecha < hoyISO) {
            throw new Error('La fecha no puede ser anterior al día de hoy');
        }

        // --- Identificación del titular ---
        let nombres = null;
        let apellidoPaterno = null;
        let apellidoMaterno = null;
        let nombreTitular = null;
        let numeroContrato = null;

        if (tipoPersona === 'empleado') {
            nombres = limpiar(data.nombres, 100);
            apellidoPaterno = limpiar(data.apellidoPaterno, 100);
            apellidoMaterno = limpiar(data.apellidoMaterno, 100);

            if (!nombres || nombres.length < 2) {
                throw new Error('Capture el nombre del empleado');
            }
            if (!apellidoPaterno || apellidoPaterno.length < 2) {
                throw new Error('Capture el apellido paterno del empleado');
            }
            nombreTitular = [nombres, apellidoPaterno, apellidoMaterno]
                .filter(Boolean).join(' ').slice(0, 255);
        } else {
            numeroContrato = limpiar(data.numeroContrato, 100);
            if (!numeroContrato) {
                throw new Error('Capture el número de contrato');
            }
            // El nombre del titular se captura al aprobar, cotejando el contrato.
        }

        // --- Paciente ---
        let tipoPaciente = 'titular';
        let nombrePaciente = null;

        if (paraQuien === 'familiar') {
            tipoPaciente = limpiar(data.tipoPaciente, 50);
            if (!TIPOS_PACIENTE.includes(tipoPaciente) || tipoPaciente === 'titular') {
                throw new Error('Indique el parentesco del familiar');
            }
            nombrePaciente = limpiar(data.nombrePaciente, 255);
            if (!nombrePaciente || nombrePaciente.length < 3) {
                throw new Error('Capture el nombre del familiar');
            }
        } else if (tipoPersona === 'empleado') {
            // El paciente es el propio empleado
            nombrePaciente = nombreTitular;
        }

        return {
            tipoPersona,
            nombres,
            apellidoPaterno,
            apellidoMaterno,
            nombreTitular,
            numeroContrato,
            correo,
            paraQuien,
            tipoPaciente,
            nombrePaciente,
            fecha,
            tipoAtencion
        };
    }

    async generarFolioSolicitud() {
        const ultima = await this.solicitudRepository.findOne({
            where: {},
            order: { id: 'DESC' }
        });
        const consecutivo = ultima?.folioSolicitud?.split('-')[1];
        const numero = consecutivo ? parseInt(consecutivo, 10) + 1 : 1;
        return 'SOL-' + String(numero).padStart(6, '0');
    }

    async crear(data, ipOrigen) {
        const limpia = this.validarSolicitud(data);

        const nueva = this.solicitudRepository.create({
            ...limpia,
            folioSolicitud: await this.generarFolioSolicitud(),
            estatus: 'pendiente',
            ipOrigen: limpiar(ipOrigen, 60)
        });

        const guardada = await this.solicitudRepository.save(nueva);

        this.notificarEstatus(guardada);

        // Sólo se devuelve el acuse: la página pública no necesita el resto.
        return { folioSolicitud: guardada.folioSolicitud };
    }

    // ------------------------------------------------------------------
    // Consulta desde el panel externo (pública, sin sesión)
    // ------------------------------------------------------------------

    /**
     * Recorta la solicitud a lo que el propio solicitante puede ver.
     *
     * Se construye por lista blanca, no borrando campos: así, si mañana se
     * agrega una columna interna a la entidad, no se filtra sola. Quedan fuera
     * a propósito el id interno, la IP de origen, quién la atendió y el id del
     * folio: son datos de operación, no del solicitante.
     */
    aVistaPublica(solicitud, folio = null) {
        const aprobada = solicitud.estatus === 'aprobada';
        const paseVigente = aprobada && folio && !folio.fechaDesactivacion;

        return {
            folioSolicitud: solicitud.folioSolicitud,
            estatus: solicitud.estatus,
            tipoPersona: solicitud.tipoPersona,
            numeroContrato: solicitud.numeroContrato,
            nombreTitular: solicitud.nombreTitular,
            paraQuien: solicitud.paraQuien,
            tipoPaciente: solicitud.tipoPaciente,
            nombrePaciente: solicitud.nombrePaciente,
            fecha: solicitud.fecha,
            tipoAtencion: solicitud.tipoAtencion,
            createdAt: solicitud.createdAt,
            fechaAtencion: solicitud.fechaAtencion,
            motivoRechazo: solicitud.motivoRechazo,
            folioGenerado: solicitud.folioGenerado,
            // El hash sólo viaja si hay un pase vigente que descargar. Es el
            // mismo identificador del QR, imposible de adivinar.
            paseHash: paseVigente ? folio.hash : null,
            paseVigente: !!paseVigente,
            // Un pase revocado después de emitirse debe verse distinto a uno
            // que nunca se aprobó.
            paseRevocado: aprobada && !!folio && !!folio.fechaDesactivacion
        };
    }

    /**
     * Busca una solicitud con acuse + correo. Ambos deben coincidir.
     *
     * El error es intencionalmente genérico: decir "el acuse existe pero el
     * correo no coincide" le confirmaría a un curioso que ese acuse es real.
     */
    async consultar(folioSolicitud, correo) {
        const acuse = limpiar(folioSolicitud, 50);
        const correoLimpio = limpiarCorreo(correo);

        if (!acuse || !correoLimpio) {
            throw new Error('Capture su número de solicitud y su correo');
        }

        const solicitud = await this.solicitudRepository.findOne({
            where: {
                folioSolicitud: acuse.toUpperCase(),
                correo: correoLimpio
            }
        });

        if (!solicitud) {
            throw new Error('No encontramos ninguna solicitud con esos datos');
        }

        // El folio sólo se consulta si ya se emitió, para saber si sigue vigente
        const folio = solicitud.folioId
            ? await this.folioService.findOneById(solicitud.folioId)
            : null;

        return this.aVistaPublica(solicitud, folio);
    }

    /**
     * Resuelve el folio a descargar a partir del hash del pase.
     *
     * Se exige que el hash pertenezca a una solicitud aprobada y que el pase no
     * esté desactivado: así, revocar un pase también corta su descarga desde el
     * panel externo.
     */
    async folioDescargable(hash) {
        const limpio = limpiar(hash, 100);
        if (!limpio || !/^[a-f0-9]{64}$/i.test(limpio)) {
            throw new Error('Identificador de pase inválido');
        }

        const folio = await this.folioService.findByHash(limpio);
        if (!folio) {
            throw new Error('Pase no encontrado');
        }
        if (folio.fechaDesactivacion) {
            throw new Error('Este pase fue desactivado y ya no puede descargarse');
        }

        return folio;
    }

    // ------------------------------------------------------------------
    // Consulta desde el panel administrativo
    // ------------------------------------------------------------------

    async filtrar(data = {}) {
        const { estatus, tipoPersona, tipoAtencion, fechaInicio, fechaFin, term } = data;
        const page = Number(data.page) > 0 ? Number(data.page) : 1;
        const size = Number(data.size) > 0 ? Math.min(Number(data.size), 100) : 20;

        const query = this.solicitudRepository.createQueryBuilder('s');

        if (term) {
            query.andWhere(
                '(s.folioSolicitud LIKE :term OR s.nombreTitular LIKE :term OR s.nombrePaciente LIKE :term OR s.numeroContrato LIKE :term OR s.correo LIKE :term)',
                { term: `%${term}%` }
            );
        }
        if (estatus && ESTATUS.includes(estatus)) {
            query.andWhere('s.estatus = :estatus', { estatus });
        }
        if (tipoPersona) {
            query.andWhere('s.tipoPersona = :tipoPersona', { tipoPersona });
        }
        if (tipoAtencion) {
            query.andWhere('s.tipoAtencion = :tipoAtencion', { tipoAtencion });
        }
        if (fechaInicio) {
            query.andWhere('s.fecha >= :fechaInicio', { fechaInicio });
        }
        if (fechaFin) {
            query.andWhere('s.fecha <= :fechaFin', { fechaFin });
        }

        // Las pendientes primero, y dentro de cada grupo las más recientes.
        query.orderBy('s.estatus = :pendiente', 'DESC')
            .setParameter('pendiente', 'pendiente')
            .addOrderBy('s.createdAt', 'DESC');

        query.skip((page - 1) * size).take(size);

        return {
            total: await query.getCount(),
            data: await query.getMany(),
            page,
            size
        };
    }

    async contarPendientes() {
        return await this.solicitudRepository.count({ where: { estatus: 'pendiente' } });
    }

    async findOneById(id) {
        return await this.solicitudRepository.findOneBy({ id: Number(id) });
    }

    // ------------------------------------------------------------------
    // Atención
    // ------------------------------------------------------------------

    async obtenerPendiente(id) {
        const solicitud = await this.findOneById(id);
        if (!solicitud) {
            throw new Error('Solicitud no encontrada');
        }
        if (solicitud.estatus !== 'pendiente') {
            throw new Error(`La solicitud ya fue ${solicitud.estatus}`);
        }
        return solicitud;
    }

    /**
     * Aprueba una solicitud: genera el folio real y deja la solicitud cerrada.
     *
     * `ajustes` permite al personal completar o corregir datos antes de emitir
     * el pase. Es indispensable para clientes, cuya página pública sólo captura
     * el número de contrato y no el nombre del titular.
     */
    async aprobar(id, ajustes = {}, username) {
        const solicitud = await this.obtenerPendiente(id);

        const nombreTitular = limpiar(ajustes.nombreTitular, 255) || solicitud.nombreTitular;
        if (!nombreTitular) {
            throw new Error('Capture el nombre del titular antes de aprobar');
        }

        const tipoPaciente = limpiar(ajustes.tipoPaciente, 50) || solicitud.tipoPaciente;
        if (!TIPOS_PACIENTE.includes(tipoPaciente)) {
            throw new Error('Tipo de paciente inválido');
        }

        // Si el pase es para el propio titular, el paciente es él mismo.
        const nombrePaciente = tipoPaciente === 'titular'
            ? nombreTitular
            : (limpiar(ajustes.nombrePaciente, 255) || solicitud.nombrePaciente);

        if (!nombrePaciente) {
            throw new Error('Capture el nombre del paciente antes de aprobar');
        }

        const fecha = limpiar(ajustes.fecha, 10) || solicitud.fecha;
        const tipoAtencion = limpiar(ajustes.tipoAtencion, 100) || solicitud.tipoAtencion;
        if (!TIPOS_ATENCION.includes(tipoAtencion)) {
            throw new Error('Motivo de la visita inválido');
        }

        // 1. Se crea el folio real reutilizando el servicio existente
        const { folio, hash } = await this.folioService.generateFolio();
        const nuevoFolio = await this.folioService.registerFolio({
            folio,
            hash,
            fecha,
            esEmpleado: solicitud.tipoPersona === 'empleado',
            nombreTitular,
            tipoPaciente,
            nombrePaciente,
            tipoAtencion
        }, username);

        // 2. Se cierra la solicitud dejando la liga al folio emitido
        solicitud.estatus = 'aprobada';
        solicitud.nombreTitular = nombreTitular;
        solicitud.tipoPaciente = tipoPaciente;
        solicitud.nombrePaciente = nombrePaciente;
        solicitud.fecha = fecha;
        solicitud.tipoAtencion = tipoAtencion;
        solicitud.atendidaPor = username;
        solicitud.fechaAtencion = new Date();
        solicitud.folioGenerado = nuevoFolio.folio;
        solicitud.folioId = nuevoFolio.id;

        await this.solicitudRepository.save(solicitud);

        this.notificarEstatus(solicitud, { folioPase: solicitud.folioGenerado });

        return solicitud;
    }

    async rechazar(id, motivo, username) {
        const solicitud = await this.obtenerPendiente(id);

        const motivoLimpio = limpiar(motivo, 500);
        if (!motivoLimpio || motivoLimpio.length < 5) {
            throw new Error('Indique el motivo del rechazo (mínimo 5 caracteres)');
        }

        solicitud.estatus = 'rechazada';
        solicitud.motivoRechazo = motivoLimpio;
        solicitud.atendidaPor = username;
        solicitud.fechaAtencion = new Date();

        await this.solicitudRepository.save(solicitud);

        this.notificarEstatus(solicitud, { motivo: motivoLimpio });

        return solicitud;
    }
}

const solicitudServiceInstance = new SolicitudService();

module.exports = {
    SolicitudService,
    solicitudService: solicitudServiceInstance
};
