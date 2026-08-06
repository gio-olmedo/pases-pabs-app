// ============================================================================
// Componente AlpineJS compartido por las páginas públicas de solicitud de pase.
//
// Envía a POST /api/solicitudes (endpoint público, con límite por IP). La
// solicitud nace en estatus 'pendiente' y sólo se convierte en un pase real
// cuando alguien la aprueba desde el panel administrativo.
// ============================================================================

// Fecha de hoy en horario LOCAL (no UTC): evita que después de las 17:00 en
// Mexicali el formulario proponga la fecha del día siguiente.
function fechaLocalHoy() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .split('T')[0];
}

window.solicitudApp = function (tipo) {
    return {
        // 'empleado' | 'cliente' — lo fija la página que monta el componente
        tipo: tipo,

        // Estado de UI
        enviando: false,
        enviada: false,
        errorText: '',
        folioSolicitud: '',

        // Marca de tiempo del montaje: se usa como anti-spam básico
        // (un bot llena y envía el formulario en milisegundos).
        montadoEn: Date.now(),

        form: {
            // --- Identificación del titular (solo empleado) ---
            nombres: '',
            apellidoPaterno: '',
            apellidoMaterno: '',

            // --- Identificación del titular (solo cliente) ---
            numeroContrato: '',

            // Correo: sirve para consultar el trámite después y para recibir
            // el pase cuando se conecte el envío.
            correo: '',

            // --- Comunes ---
            paraQuien: 'titular',        // 'titular' | 'familiar'
            tipoPaciente: '',            // 'hijo' | 'esposo' | 'beneficiario'
            pacienteNombres: '',
            pacienteApellidoPaterno: '',
            pacienteApellidoMaterno: '',
            fecha: fechaLocalHoy(),
            tipoAtencion: '',

            // Honeypot: campo invisible para humanos. Si viene lleno, es un bot.
            sitioWeb: ''
        },

        init() {
            // Nada por ahora; queda el hook por si se agrega precarga por QR
            // (ej. /solicitud/empleado?contrato=XXXX).
        },

        // El campo de fecha no debe permitir fechas pasadas
        get fechaMinima() {
            return fechaLocalHoy();
        },

        get esEmpleado() {
            return this.tipo === 'empleado';
        },

        get esParaFamiliar() {
            return this.form.paraQuien === 'familiar';
        },

        // --- Validación --------------------------------------------------

        titularValido() {
            if (this.esEmpleado) {
                // El apellido materno queda opcional a propósito: no todas las
                // personas tienen uno.
                return this.form.nombres.trim().length > 1 &&
                    this.form.apellidoPaterno.trim().length > 1;
            }
            return this.form.numeroContrato.trim().length > 0;
        },

        pacienteValido() {
            if (!this.esParaFamiliar) return true;
            return !!this.form.tipoPaciente &&
                this.form.pacienteNombres.trim().length > 1 &&
                this.form.pacienteApellidoPaterno.trim().length > 1;
        },

        correoValido() {
            return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.form.correo.trim());
        },

        formValido() {
            return this.titularValido() &&
                this.pacienteValido() &&
                this.correoValido() &&
                !!this.form.fecha &&
                !!this.form.tipoAtencion;
        },

        // --- Payload -----------------------------------------------------

        // Forma exacta en que se envía la solicitud al backend.
        construirPayload() {
            const nombreTitular = this.esEmpleado
                ? [this.form.nombres, this.form.apellidoPaterno, this.form.apellidoMaterno]
                    .map(s => s.trim()).filter(Boolean).join(' ')
                : null;

            const nombrePaciente = this.esParaFamiliar
                ? [this.form.pacienteNombres, this.form.pacienteApellidoPaterno, this.form.pacienteApellidoMaterno]
                    .map(s => s.trim()).filter(Boolean).join(' ')
                : null;

            return {
                tipoPersona: this.tipo,

                // Empleado: nombre desglosado + armado
                nombres: this.esEmpleado ? this.form.nombres.trim() : undefined,
                apellidoPaterno: this.esEmpleado ? this.form.apellidoPaterno.trim() : undefined,
                apellidoMaterno: this.esEmpleado ? (this.form.apellidoMaterno.trim() || null) : undefined,
                nombreTitular: nombreTitular || undefined,

                // Cliente: identificado por contrato
                numeroContrato: this.esEmpleado ? undefined : this.form.numeroContrato.trim(),

                correo: this.form.correo.trim().toLowerCase(),

                // Paciente
                paraQuien: this.form.paraQuien,
                tipoPaciente: this.esParaFamiliar ? this.form.tipoPaciente : 'titular',
                nombrePaciente: nombrePaciente || undefined,

                fecha: this.form.fecha,
                tipoAtencion: this.form.tipoAtencion
            };
        },

        // --- Envío -------------------------------------------------------

        async enviarSolicitud() {
            this.errorText = '';

            // Anti-spam 1: honeypot. Fingimos éxito —con acuse y todo— para que
            // el bot no pueda distinguir que fue filtrado.
            if (this.form.sitioWeb) {
                this.folioSolicitud = 'SOL-' + String(Math.floor(Math.random() * 999999) + 1).padStart(6, '0');
                await conTransicion(() => { this.enviada = true; });
                return;
            }

            // Anti-spam 2: envío sospechosamente rápido (< 3 s desde que cargó).
            if (Date.now() - this.montadoEn < 3000) {
                this.errorText = 'Tómese un momento para revisar los datos antes de enviar.';
                return;
            }

            if (!this.formValido()) {
                this.errorText = 'Complete todos los campos requeridos.';
                return;
            }

            this.enviando = true;

            try {
                const res = await fetch('/api/solicitudes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(this.construirPayload())
                });

                const data = await res.json().catch(() => ({}));

                if (!res.ok) {
                    throw new Error(data.error || 'No se pudo enviar la solicitud. Intente de nuevo.');
                }

                this.folioSolicitud = data.folioSolicitud;
                window.scrollTo({ top: 0, behavior: 'smooth' });
                await conTransicion(() => { this.enviada = true; });
            } catch (err) {
                console.error('Error al enviar la solicitud:', err);
                this.errorText = err.message.includes('fetch')
                    ? 'No se pudo conectar con el servidor. Verifique su conexión.'
                    : err.message;
            } finally {
                this.enviando = false;
            }
        },

        async nuevaSolicitud() {
            // Este método también es el botón "Limpiar" del formulario, donde no
            // hay cambio de vista que animar: sólo se transiciona al volver
            // desde la pantalla de confirmación.
            if (this.enviada) {
                await conTransicion(() => { this.enviada = false; });
            }
            this.errorText = '';
            this.folioSolicitud = '';
            this.montadoEn = Date.now();
            this.form = {
                nombres: '',
                apellidoPaterno: '',
                apellidoMaterno: '',
                numeroContrato: '',
                correo: '',
                paraQuien: 'titular',
                tipoPaciente: '',
                pacienteNombres: '',
                pacienteApellidoPaterno: '',
                pacienteApellidoMaterno: '',
                fecha: fechaLocalHoy(),
                tipoAtencion: '',
                sitioWeb: ''
            };
        },

        // Mismo helper que usa el formulario interno, para que los nombres
        // queden capitalizados de forma consistente.
        capitalizeWords(str) {
            return str.replace(/\w\S*/g, function (txt) {
                return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
            });
        }
    };
};
