// AlpineJS component factory
window.pasesApp = function () {
    return {
        // Auth & UI state
        isAuthenticated: false,
        loginError: false,
        loading: false,
        successMessage: false,
        errorMessage: false,
        errorText: '',

        // Vista activa del panel: 'form' | 'folios' | 'solicitudes'
        vista: 'form',

        // Data
        records: [],
        searchQuery: '',

        // --- Solicitudes (capturadas desde las páginas públicas) ---
        solicitudes: [],
        solicitudesFilters: {
            term: '',
            estatus: 'pendiente',
            tipoPersona: '',
            tipoAtencion: '',
            fechaInicio: '',
            fechaFin: '',
            page: 1,
            size: 20
        },
        solicitudesTotal: 0,
        solicitudesTotalPages: 0,
        pendientesCount: 0,
        cargandoSolicitudes: false,

        // Modal de aprobación
        showAprobarModal: false,
        solicitudActiva: null,
        aprobarForm: {
            nombreTitular: '',
            tipoPaciente: '',
            nombrePaciente: '',
            fecha: '',
            tipoAtencion: ''
        },

        // Modal de rechazo
        showRechazarModal: false,
        motivoRechazo: '',

        // filters & pagination
        filters: {
            fechaInicio: '',
            fechaFin: '',
            page: 1,
            size: 20,
            tipoPaciente: '',
            tipoPersona: '',
            tipoAtencion: '',
            status: 'active'
        },
        totalRecords: 0,
        totalPages: 0,

        // edit modal state
        showEditModal: false,
        editForm: {
            id: null,
            fecha: new Date().toISOString().split('T')[0],
            tipoPersona: null,
            nombreTitular: '',
            tipoPaciente: null,
            nombrePaciente: '',
            tipoAtencion: null
        },

        // form
        form: {
            fecha: new Date().toISOString().split('T')[0],
            tipoUsuario: null,
            nombreTitular: '',
            relacionPaciente: null,
            nombrePaciente: ''
        },

        // login
        login: {
            username: '',
            password: ''
        },

        init() {
            // Called on x-init
            const storedToken = localStorage.getItem('authToken');
            if (storedToken) {
                this.checkAuthStatus();
            }

            // Listen for connectivity
            window.addEventListener('online', () => console.log('Conexión restaurada'));
            window.addEventListener('offline', () => this.showErrorMessage('Sin conexión a internet. Verifique su conectividad.'));
        },

        async checkAuthStatus() {
            const authToken = localStorage.getItem('authToken');
            if (!authToken) return this.showLogin();

            try {
                const res = await fetch('/api/auth/protected', {
                    headers: { 'Authorization': `Bearer ${authToken}` }
                });
                if (res.ok) {
                    this.showApp();
                } else {
                    localStorage.removeItem('authToken');
                    localStorage.removeItem('username');
                    this.showLogin();
                }
            } catch (err) {
                localStorage.removeItem('authToken');
                localStorage.removeItem('username');
                this.showLogin();
            }
        },

        async handleLogin() {
            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: this.login.username, password: this.login.password })
                });

                if (!response.ok) throw new Error('Credenciales inválidas');

                const data = await response.json();
                localStorage.setItem('authToken', data.token);
                localStorage.setItem('username', data.username);
                this.loginError = false;
                this.showApp();
            } catch (error) {
                console.error('Error en login:', error);
                this.loginError = true;
                setTimeout(() => { this.loginError = false; }, 5000);
            }
        },

        showLogin() {
            this.isAuthenticated = false;
            this.vista = 'form';
            this.login.username = '';
            this.login.password = '';
        },

        async showApp() {
            this.isAuthenticated = true;
            await this.initFoliosTable();
            await this.cargarPendientes();
        },

        async getFolios() {
            // Build query string from filters
            const f = this.filters;
            try {
                const body = {
                    fechaInicio: f.fechaInicio,
                    fechaFin: f.fechaFin,
                    tipoPaciente: f.tipoPaciente,
                    tipoPersona: f.tipoPersona,
                    tipoAtencion: f.tipoAtencion,
                    status: f.status,
                    page: f.page || 1,
                    size: f.size || 20,
                    term: this.searchQuery && this.searchQuery.trim().length >= 1 ? this.searchQuery.trim() : undefined
                }

                const url = `/api/folios/filter`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` },
                    body: JSON.stringify(body)
                });

                if (!res.ok) throw new Error('Error al obtener folios');
                const data = await res.json();

                // Support either: [array] or { data: [], total, page, size }
                if (Array.isArray(data)) {
                    this.totalRecords = data.length;
                    this.totalPages = 1;
                    return data;
                } else if (data && Array.isArray(data.data)) {
                    this.totalRecords = data.total || data.count || data.data.length;
                    this.totalPages = Math.max(1, Math.ceil((data.total || data.count || data.data.length) / (data.size || this.filters.size || 20)));
                    // update page/size from server response if provided
                    this.filters.page = data.page || this.filters.page;
                    this.filters.size = data.size || this.filters.size;
                    return data.data;
                } else {
                    // unexpected shape
                    this.totalRecords = 0;
                    this.totalPages = 0;
                    return [];
                }
            } catch (err) {
                console.error('Error al obtener folios:', err);
                this.showErrorMessage('Error al obtener folios. Verifique la conexión con el servidor.');
                return [];
            }
        },

        async searchFolios(query) {
            try {
                const res = await fetch(`/api/folios/search/${encodeURIComponent(query)}`, {
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }
                });
                if (!res.ok) throw new Error('Error al buscar folios');
                return await res.json();
            } catch (err) {
                console.error('Error al buscar folios:', err);
                return [];
            }
        },

        async initFoliosTable() {
            const data = await this.getFolios();
            this.records = data || [];
        },

        async handleSearch() {
            console.log('Buscando folios para query:', this.searchQuery);
            const q = (this.searchQuery || '').trim();
            // reset to first page on new search
            this.filters.page = 1;
            // if empty, fetch normally
            if (q.length === 0) { await this.initFoliosTable(); return; }
            // keep previous behavior: require min length 4
            if (q.length < 4) return;
            const res = await this.searchFolios(q);
            this.records = res || [];
        },

        async confirmDeactivate(id) {
            if (!confirm('¿Está seguro de que desea desactivar este folio? Esta acción no se puede deshacer.')) return;
            await this.deactivateFolio(id);
        },

        // Edit handlers
        editFolio(id) {
            const item = this.records.find(r => r.id === id);
            if (!item) {
                this.showErrorMessage('Registro no encontrado en la lista.');
                return;
            }
            // populate edit form with current values
            this.editForm.id = item.id;
            this.editForm.fecha = item.fecha || new Date().toISOString().split('T')[0];
            this.editForm.tipoPersona = item.tipoPersona || null;
            this.editForm.nombreTitular = item.nombreTitular || '';
            this.editForm.tipoPaciente = item.tipoPaciente || null;
            this.editForm.nombrePaciente = item.nombrePaciente || '';
            this.editForm.tipoAtencion = item.tipoAtencion || null;
            this.showEditModal = true;
        },

        closeEditModal() {
            this.showEditModal = false;
            // reset edit form
            this.editForm = {
                id: null,
                fecha: new Date().toISOString().split('T')[0],
                tipoPersona: null,
                nombreTitular: '',
                tipoPaciente: null,
                nombrePaciente: '',
                tipoAtencion: null
            };
        },

        async saveEdit() {
            if (!this.editForm.id) return this.showErrorMessage('ID de folio inválido');
            // basic validation
            if (!this.editForm.fecha || !this.editForm.nombreTitular.trim() || !this.editForm.nombrePaciente.trim() || !this.editForm.tipoPersona || !this.editForm.tipoPaciente) {
                return this.showErrorMessage('Complete todos los campos requeridos antes de guardar.');
            }
            this.loading = true;
            try {
                const payload = {
                    fecha: this.editForm.fecha,
                    tipoPersona: this.editForm.tipoPersona,
                    nombreTitular: this.editForm.nombreTitular,
                    tipoPaciente: this.editForm.tipoPaciente,
                    nombrePaciente: this.editForm.nombrePaciente,
                    tipoAtencion: this.editForm.tipoAtencion
                };

                const res = await fetch(`/api/folios/${this.editForm.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` },
                    body: JSON.stringify(payload)
                });

                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.error || `Error al actualizar folio: ${res.status}`);
                }

                const updated = await res.json();
                // update local list
                const idx = this.records.findIndex(r => r.id === updated.id || r.id === this.editForm.id);
                if (idx !== -1) {
                    this.records.splice(idx, 1, updated);
                } else {
                    // fallback: refresh table
                    await this.initFoliosTable();
                }

                this.showToast("Registro modificado correctamente ✅", 'success');
                this.closeEditModal();
            } catch (err) {
                console.error('Error al guardar edición:', err);
                this.showErrorMessage(err.message || 'Error al guardar cambios');
            } finally {
                this.loading = false;
            }
        },

        showToast(text, color) {
            console.log('Mostrando toast:', text, color);
            let style = {};
            if(color === 'success') {
                style = { background: "#38a169" };
            } else if(color === 'error') {
                style = { background: "#e53e3e" };
            } else {
                style = { background: "#718096" };
            }
            Toastify({
                text: text,
                duration: 3000,
                close: false,
                gravity: "top", // `top` or `bottom`
                position: "right", // `left`, `center` or `right`
                stopOnFocus: true, // Prevents dismissing of toast on hover
                style: style,
            }).showToast();
        },

        async regeneratePDF(folioId) {
            try {
                const res = await fetch(`/api/regenerate-pdf/${folioId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }
                });
                if (!res.ok) throw new Error('Error al regenerar PDF');

                const blob = await res.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = `pase-medico-regenerado-${folioId}.pdf`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);

                this.showToast("PDF regenerado correctamente ✅", 'success');
            } catch (err) {
                console.error('Error al regenerar PDF:', err);
                this.showErrorMessage('Error al regenerar el PDF. Verifique la conexión con el servidor.');
            }
        },

        async deactivateFolio(folioId) {
            try {
                const res = await fetch(`/api/folios/deactivate/${folioId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }
                });
                if (!res.ok) throw new Error('Error al desactivar folio');
                await this.handleSearch();
                this.showToast("Registro eliminado 👤", 'error');
            } catch (err) {
                console.error('Error al desactivar folio:', err);
                this.showErrorMessage('Error al desactivar folio. Verifique la conexión con el servidor.');
            }
        },

        // Cambia de vista y carga lo que esa vista necesite.
        //
        // Los datos se piden ANTES de animar: durante una view transition el
        // navegador congela la pantalla con una captura, así que esperar la red
        // dentro de la transición dejaría la interfaz trabada. Como efecto
        // secundario, la vista nueva entra ya con su contenido puesto, sin que
        // el spinner alcance a parpadear.
        async irA(vista) {
            if (this.vista === vista) return;
            this.hideMessages();

            if (vista === 'folios') {
                await this.initFoliosTable();
            } else if (vista === 'solicitudes') {
                await this.initSolicitudesTable();
            }

            await conTransicion(() => { this.vista = vista; });
        },

        // ================================================================
        // Solicitudes
        // ================================================================

        async cargarPendientes() {
            try {
                const res = await fetch('/api/solicitudes/pendientes/count', {
                    headers: { 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }
                });
                if (!res.ok) return;
                const data = await res.json();
                this.pendientesCount = data.pendientes || 0;
            } catch (err) {
                console.error('Error al contar solicitudes pendientes:', err);
            }
        },

        async initSolicitudesTable() {
            this.cargandoSolicitudes = true;
            try {
                const f = this.solicitudesFilters;
                const res = await fetch('/api/solicitudes/filter', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    },
                    body: JSON.stringify({
                        term: f.term ? f.term.trim() : undefined,
                        estatus: f.estatus,
                        tipoPersona: f.tipoPersona,
                        tipoAtencion: f.tipoAtencion,
                        fechaInicio: f.fechaInicio,
                        fechaFin: f.fechaFin,
                        page: f.page || 1,
                        size: f.size || 20
                    })
                });

                if (!res.ok) throw new Error('Error al obtener las solicitudes');

                const data = await res.json();
                this.solicitudes = data.data || [];
                this.solicitudesTotal = data.total || 0;
                this.solicitudesTotalPages = Math.max(1, Math.ceil(this.solicitudesTotal / (f.size || 20)));
            } catch (err) {
                console.error('Error al obtener solicitudes:', err);
                this.solicitudes = [];
                this.showErrorMessage('Error al obtener las solicitudes. Verifique la conexión con el servidor.');
            } finally {
                this.cargandoSolicitudes = false;
            }
        },

        async aplicarFiltrosSolicitudes() {
            this.solicitudesFilters.page = 1;
            await this.initSolicitudesTable();
        },

        async limpiarFiltrosSolicitudes() {
            this.solicitudesFilters = {
                term: '',
                estatus: '',
                tipoPersona: '',
                tipoAtencion: '',
                fechaInicio: '',
                fechaFin: '',
                page: 1,
                size: 20
            };
            await this.initSolicitudesTable();
        },

        async irAPaginaSolicitudes(page) {
            if (!page || page < 1) return;
            if (this.solicitudesTotalPages && page > this.solicitudesTotalPages) {
                page = this.solicitudesTotalPages;
            }
            this.solicitudesFilters.page = page;
            await this.initSolicitudesTable();
        },

        // --- Aprobación -------------------------------------------------

        abrirAprobar(id) {
            const s = this.solicitudes.find(x => x.id === id);
            if (!s) return this.showErrorMessage('Solicitud no encontrada en la lista.');

            this.solicitudActiva = s;
            this.aprobarForm = {
                // Para clientes llega vacío a propósito: hay que cotejar el
                // contrato y capturar a nombre de quién se emite el pase.
                nombreTitular: s.nombreTitular || '',
                tipoPaciente: s.tipoPaciente || 'titular',
                nombrePaciente: s.nombrePaciente || '',
                fecha: s.fecha || '',
                tipoAtencion: s.tipoAtencion || ''
            };
            this.showAprobarModal = true;
        },

        cerrarAprobar() {
            this.showAprobarModal = false;
            this.solicitudActiva = null;
        },

        aprobarValido() {
            const f = this.aprobarForm;
            if (!f.nombreTitular.trim() || !f.fecha || !f.tipoAtencion || !f.tipoPaciente) return false;
            // Si el pase es para un familiar, su nombre es obligatorio
            if (f.tipoPaciente !== 'titular' && !f.nombrePaciente.trim()) return false;
            return true;
        },

        async confirmarAprobar() {
            if (!this.aprobarValido()) {
                return this.showErrorMessage('Complete los campos requeridos antes de aprobar.');
            }

            this.loading = true;
            try {
                const res = await fetch(`/api/solicitudes/${this.solicitudActiva.id}/aprobar`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    },
                    body: JSON.stringify(this.aprobarForm)
                });

                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.error || 'No se pudo aprobar la solicitud');

                this.showToast(`Solicitud aprobada. Pase ${data.folioGenerado} emitido ✅`, 'success');
                this.cerrarAprobar();

                // El PDF se descarga con el endpoint que ya existía para folios
                if (data.folioId) await this.regeneratePDF(data.folioId);

                await this.initSolicitudesTable();
                await this.cargarPendientes();
            } catch (err) {
                console.error('Error al aprobar solicitud:', err);
                this.showErrorMessage(err.message || 'Error al aprobar la solicitud');
            } finally {
                this.loading = false;
            }
        },

        // --- Rechazo ----------------------------------------------------

        abrirRechazar(id) {
            const s = this.solicitudes.find(x => x.id === id);
            if (!s) return this.showErrorMessage('Solicitud no encontrada en la lista.');

            this.solicitudActiva = s;
            this.motivoRechazo = '';
            this.showRechazarModal = true;
        },

        cerrarRechazar() {
            this.showRechazarModal = false;
            this.solicitudActiva = null;
            this.motivoRechazo = '';
        },

        async confirmarRechazar() {
            if (this.motivoRechazo.trim().length < 5) {
                return this.showErrorMessage('Indique el motivo del rechazo (mínimo 5 caracteres).');
            }

            this.loading = true;
            try {
                const res = await fetch(`/api/solicitudes/${this.solicitudActiva.id}/rechazar`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    },
                    body: JSON.stringify({ motivoRechazo: this.motivoRechazo })
                });

                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.error || 'No se pudo rechazar la solicitud');

                this.showToast('Solicitud rechazada', 'error');
                this.cerrarRechazar();
                await this.initSolicitudesTable();
                await this.cargarPendientes();
            } catch (err) {
                console.error('Error al rechazar solicitud:', err);
                this.showErrorMessage(err.message || 'Error al rechazar la solicitud');
            } finally {
                this.loading = false;
            }
        },

        // --- Presentación ------------------------------------------------

        // Rutas del portal externo. Se arman con el origen actual para que
        // sirvan igual en localhost, en la red interna o en el dominio de
        // producción, sin configurar nada.
        enlaceExterno(destino) {
            const rutas = {
                portal: '/portal',
                empleado: '/portal/solicitud/empleado',
                cliente: '/portal/solicitud/cliente',
                consulta: '/portal/consulta'
            };
            return window.location.origin + (rutas[destino] || rutas.portal);
        },

        async copiarEnlace(destino) {
            const enlace = this.enlaceExterno(destino);
            // Frases completas, no sustantivos sueltos: así el mensaje se lee
            // natural ("Enlace del portal", "Enlace para empleados").
            const nombre = {
                portal: 'del portal',
                empleado: 'para empleados',
                cliente: 'para clientes',
                consulta: 'de consulta'
            }[destino] || 'del portal';

            try {
                // La API de portapapeles sólo existe en contextos seguros
                // (https o localhost). En http sobre la red interna no está,
                // por eso el respaldo con execCommand.
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(enlace);
                } else {
                    const area = document.createElement('textarea');
                    area.value = enlace;
                    area.setAttribute('readonly', '');
                    area.style.position = 'fixed';
                    area.style.opacity = '0';
                    document.body.appendChild(area);
                    area.select();
                    const ok = document.execCommand('copy');
                    document.body.removeChild(area);
                    if (!ok) throw new Error('El navegador no permitió copiar');
                }

                this.showToast(`Enlace ${nombre} copiado 📋`, 'success');
            } catch (err) {
                console.error('Error al copiar el enlace:', err);
                // Si no se pudo copiar, al menos que pueda leerlo y copiarlo a mano
                this.showErrorMessage(`No se pudo copiar automáticamente. El enlace es: ${enlace}`);
            }
        },

        claseEstatus(estatus) {
            return {
                pendiente: 'bg-amber-100 text-amber-800',
                aprobada: 'bg-green-100 text-green-800',
                rechazada: 'bg-red-100 text-red-800'
            }[estatus] || 'bg-gray-100 text-gray-800';
        },

        etiquetaEstatus(estatus) {
            return {
                pendiente: 'Pendiente',
                aprobada: 'Aprobada',
                rechazada: 'Rechazada'
            }[estatus] || estatus;
        },

        // Nombre del solicitante. Los clientes llegan sin nombre —su página
        // pública sólo pide el contrato—, así que se marca como pendiente de
        // capturar; el número de contrato se muestra aparte, debajo.
        identificaSolicitante(s) {
            if (s.nombreTitular) return s.nombreTitular;
            return s.tipoPersona === 'cliente' ? 'Por capturar' : '—';
        },

        textoBonito(valor) {
            if (!valor) return '—';
            return String(valor).toUpperCase().replace(/_/g, ' ');
        },

        // Filters & pagination handlers
        async applyFilters() {
            this.filters.page = 1;
            await this.initFoliosTable();
        },

        async clearFilters() {
            this.filters = {
                fechaInicio: '',
                fechaFin: '',
                page: 1,
                size: 20,
                tipoPaciente: '',
                tipoPersona: '',
                tipoAtencion: '',
                status: ''
            };
            this.searchQuery = '';
            await this.initFoliosTable();
        },

        async goToPage(page) {
            if (!page || page < 1) return;
            // clamp
            if (this.totalPages && page > this.totalPages) page = this.totalPages;
            this.filters.page = page;
            await this.initFoliosTable();
        },

        async changePageSize() {
            // when page size changes, go back to page 1
            this.filters.page = 1;
            await this.initFoliosTable();
        },

        async handleClearSearch() {
            this.searchQuery = '';
            await this.initFoliosTable();
        },

        handleLogout() {
            localStorage.removeItem('authToken');
            localStorage.removeItem('username');
            this.isAuthenticated = false;
            this.resetForm();
            this.showLogin();
        },

        async handleSubmit() {
            if (!this.isAuthenticated) { alert('Debe estar autenticado para realizar esta acción'); return; }
            this.loading = true;
            this.hideMessages();

            try {
                const payload = {
                    fecha: this.form.fecha,
                    tipoPersona: this.form.tipoUsuario,
                    nombreTitular: this.form.nombreTitular,
                    tipoPaciente: this.form.relacionPaciente,
                    nombrePaciente: this.form.nombrePaciente,
                    tipoAtencion: this.form.tipoAtencion
                };

                const res = await fetch('/api/generate-pdf', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` },
                    body: JSON.stringify(payload)
                });

                if (!res.ok) throw new Error(`Error del servidor: ${res.status}`);

                const blob = await res.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = `pase-medico-${this.form.fecha}.pdf`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);

                this.showSuccess();
                this.resetForm();
                await this.initFoliosTable();
            } catch (err) {
                console.error('Error al generar PDF:', err);
                this.showErrorMessage(err.message || 'Error al generar el PDF. Verifique la conexión con el servidor.');
            } finally {
                this.loading = false;
            }
        },

        showLoading() { this.loading = true; },
        hideLoading() { this.loading = false; },

        showSuccess() {
            this.successMessage = true;
            setTimeout(() => { this.successMessage = false; }, 5000);
        },

        showErrorMessage(message) {
            this.errorText = message;
            this.errorMessage = true;
            setTimeout(() => { this.errorMessage = false; }, 8000);
        },

        hideMessages() {
            this.successMessage = false;
            this.errorMessage = false;
        },

        resetForm() {
            this.form = {
                fecha: new Date().toISOString().split('T')[0],
                tipoUsuario: null,
                nombreTitular: '',
                relacionPaciente: null,
                nombrePaciente: '',
                tipoAtencion: null
            };
            this.hideMessages();
        },

        isFormValid() {
            return this.form.fecha && this.form.nombreTitular.trim() && this.form.nombrePaciente.trim() && this.form.tipoUsuario && this.form.relacionPaciente;
        },

        // small helper used when typing names from within Alpine (optional, preserves capitalization behavior)
        capitalizeWords(str) {
            return str.replace(/\w\S*/g, function (txt) { return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase(); });
        }
    };
};