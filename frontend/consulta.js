// ============================================================================
// Panel externo: consulta del estado de una solicitud.
//
// No hay sesión ni cuenta. La credencial es el par acuse + correo, que sólo
// conoce quien hizo la solicitud. El servidor limita los intentos por IP para
// que nadie pueda ir probando combinaciones.
// ============================================================================

window.consultaApp = function () {
    return {
        form: {
            folioSolicitud: '',
            correo: ''
        },

        consultando: false,
        errorText: '',
        resultado: null,

        init() {
            // El enlace que se comparte tras solicitar puede traer el acuse y el
            // correo ya puestos (/consulta?acuse=SOL-000123&correo=a@b.com) para
            // ahorrarle el tecleo.
            const params = new URLSearchParams(window.location.search);
            const acuse = params.get('acuse');
            const correo = params.get('correo');
            if (acuse) this.form.folioSolicitud = acuse.toUpperCase();
            if (correo) this.form.correo = correo.toLowerCase();
        },

        formValido() {
            return /^SOL-\d{6}$/.test(this.form.folioSolicitud.trim().toUpperCase()) &&
                /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.form.correo.trim());
        },

        async consultar() {
            if (!this.formValido()) {
                this.errorText = 'Revise su número de solicitud (formato SOL-000123) y su correo.';
                return;
            }

            this.consultando = true;
            this.errorText = '';

            try {
                const res = await fetch('/api/solicitudes/consulta', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        folioSolicitud: this.form.folioSolicitud.trim().toUpperCase(),
                        correo: this.form.correo.trim().toLowerCase()
                    })
                });

                const data = await res.json().catch(() => ({}));

                if (!res.ok) {
                    throw new Error(data.error || 'No se pudo consultar la solicitud.');
                }

                await conTransicion(() => { this.resultado = data; });
            } catch (err) {
                console.error('Error al consultar:', err);
                this.errorText = err.message.includes('fetch')
                    ? 'No se pudo conectar con el servidor. Verifique su conexión.'
                    : err.message;
            } finally {
                this.consultando = false;
            }
        },

        async nuevaConsulta() {
            await conTransicion(() => { this.resultado = null; });
            this.form.folioSolicitud = '';
            this.form.correo = '';
            this.errorText = '';
        },

        descargarPase() {
            if (!this.resultado?.paseHash) return;
            window.location.href = `/api/solicitudes/pase/${this.resultado.paseHash}`;
        },

        // --- Presentación -------------------------------------------------

        get esPendiente() { return this.resultado?.estatus === 'pendiente'; },
        get esAprobada() { return this.resultado?.estatus === 'aprobada'; },
        get esRechazada() { return this.resultado?.estatus === 'rechazada'; },

        tituloEstatus() {
            if (this.esPendiente) return 'Su solicitud está en revisión';
            if (this.esAprobada) {
                return this.resultado.paseVigente
                    ? 'Su pase está listo'
                    : 'Su pase fue desactivado';
            }
            if (this.esRechazada) return 'Su solicitud no procedió';
            return 'Estado de su solicitud';
        },

        descripcionEstatus() {
            if (this.esPendiente) {
                return 'El personal autorizado la revisará. Vuelva a consultar más tarde para ver si ya fue atendida.';
            }
            if (this.esAprobada) {
                return this.resultado.paseVigente
                    ? 'Su solicitud fue aprobada y el pase ya se emitió. Puede descargarlo aquí.'
                    : 'Este pase fue emitido, pero después se desactivó y ya no es válido. Acuda con el personal para más información.';
            }
            if (this.esRechazada) {
                return 'Su solicitud fue revisada y no procedió. Abajo aparece el motivo.';
            }
            return '';
        },

        iconoEstatus() {
            if (this.esPendiente) return 'fa-clock text-amber-500';
            if (this.esAprobada) {
                return this.resultado.paseVigente
                    ? 'fa-circle-check text-green-500'
                    : 'fa-ban text-red-500';
            }
            return 'fa-circle-xmark text-red-500';
        },

        textoBonito(valor) {
            if (!valor) return '—';
            return String(valor).toUpperCase().replace(/_/g, ' ');
        },

        etiquetaPaciente() {
            const r = this.resultado;
            if (!r) return '—';
            if (r.paraQuien === 'titular') return 'Para el titular';
            return `${this.textoBonito(r.tipoPaciente)} — ${r.nombrePaciente || '—'}`;
        }
    };
};
