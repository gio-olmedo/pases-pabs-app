const { EntitySchema } = require('typeorm');

/**
 * Solicitudes de pase capturadas desde las páginas públicas
 * (/solicitud/empleado y /solicitud/cliente).
 *
 * Una solicitud NO es un pase: nace en estatus 'pendiente' y sólo se convierte
 * en un folio real cuando alguien del personal la aprueba desde el panel.
 */
const Solicitudes = new EntitySchema({
    name: 'Solicitudes',
    tableName: 'solicitudes',
    columns: {
        id: {
            primary: true,
            type: 'integer',
            generated: true
        },
        // Acuse que se le muestra al solicitante: SOL-000001
        folioSolicitud: {
            type: 'varchar',
            length: 50,
            unique: true
        },
        // 'empleado' | 'cliente'
        tipoPersona: {
            type: 'varchar',
            length: 50
        },

        // --- Identificación del titular (empleado): nombre desglosado ---
        nombres: {
            type: 'varchar',
            length: 100,
            nullable: true
        },
        apellidoPaterno: {
            type: 'varchar',
            length: 100,
            nullable: true
        },
        apellidoMaterno: {
            type: 'varchar',
            length: 100,
            nullable: true
        },
        // Nombre armado. Para clientes llega vacío: se captura al aprobar,
        // porque la página pública sólo pide el número de contrato.
        nombreTitular: {
            type: 'varchar',
            length: 255,
            nullable: true
        },

        // --- Identificación del titular (cliente) ---
        numeroContrato: {
            type: 'varchar',
            length: 100,
            nullable: true
        },

        // Correo del solicitante. Cumple dos funciones: es el segundo dato que
        // se exige para consultar el estado (junto con el acuse) y será el
        // destino cuando se conecte el envío de pases.
        // Se guarda normalizado a minúsculas para poder compararlo.
        //
        // Es nullable en la BASE pero OBLIGATORIO en la aplicación: lo exige
        // `validarSolicitud`, así que toda solicitud nueva lo trae. Se deja
        // nullable únicamente para no romper las solicitudes que ya existían
        // antes de agregar el campo; con `synchronize: true`, TypeORM recrea la
        // tabla y copia las filas, y una columna NOT NULL sin valor por defecto
        // impide arrancar el servidor. Esas solicitudes viejas simplemente no
        // se pueden consultar, que es lo correcto: no hay correo con qué
        // contrastar.
        correo: {
            type: 'varchar',
            length: 150,
            nullable: true
        },

        // --- Paciente ---
        // 'titular' | 'familiar'
        paraQuien: {
            type: 'varchar',
            length: 20
        },
        // 'titular' | 'hijo' | 'esposo' | 'beneficiario'
        tipoPaciente: {
            type: 'varchar',
            length: 50
        },
        nombrePaciente: {
            type: 'varchar',
            length: 255,
            nullable: true
        },

        // --- Detalle de la cita ---
        fecha: {
            type: 'date'
        },
        tipoAtencion: {
            type: 'varchar',
            length: 100
        },

        // --- Ciclo de atención ---
        // 'pendiente' | 'aprobada' | 'rechazada'
        estatus: {
            type: 'varchar',
            length: 20,
            default: 'pendiente'
        },
        motivoRechazo: {
            type: 'varchar',
            length: 500,
            nullable: true
        },
        atendidaPor: {
            type: 'varchar',
            length: 50,
            nullable: true
        },
        fechaAtencion: {
            type: 'datetime',
            nullable: true,
            default: null
        },
        // Folio del pase generado al aprobar (ej. PBS-000042)
        folioGenerado: {
            type: 'varchar',
            length: 100,
            nullable: true
        },
        // id del registro en la tabla `folios`, para descargar el PDF
        folioId: {
            type: 'integer',
            nullable: true
        },

        // Origen, sólo para rastrear abuso desde una misma IP
        ipOrigen: {
            type: 'varchar',
            length: 60,
            nullable: true
        },
        createdAt: {
            type: 'datetime',
            default: () => 'CURRENT_TIMESTAMP'
        }
    }
});

module.exports = { Solicitudes };
