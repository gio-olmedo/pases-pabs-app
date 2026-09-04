---
name: pases-medicos
description: Skill de integración y automatización sin limitaciones para el sistema de Pases Médicos, PABS y Siggo Gateway a través del ejecutable CLI pases_cli.py.
---

# Pases Médicos OpenClaw Skill

Esta Skill le permite al agente OpenClaw administrar el ciclo de vida completo de pases médicos, consultas al Gateway de Siggo/PABS, aprobación de solicitudes y generación/descarga de PDFs sin restricciones de interfaz de usuario.

## 🛠️ Requisitos y Configuración

El script CLI se ubica en el directorio `cli/` de la aplicación de Pases Médicos.

- **Ruta del ejecutable**: `python3 cli/pases_cli.py`
- **Configuración de Variables de Entorno**: Almacenada en `cli/.env` (o pasada mediante variables de entorno):
  - `API_BASE_URL`: URL del servidor backend (ej. `http://localhost:3000`)
  - `API_TOKEN`: Token fijo de servicio (ej. `pases_fixed_agent_token_2026`)

---

## 📋 Comandos Disponibles

Todas las respuestas son entregadas en formato **JSON** estructurado en `stdout` para facilitar el procesamiento por parte de OpenClaw.

### 1. Gateway Siggo & PABS (`siggo`)

Permite consultar contratos de PABS y buscar datos de empleados/beneficiarios en la API externa de Siggo.

#### Obtener contrato por Folio PABS
```bash
python3 cli/pases_cli.py siggo contract <FOLIO>
```
*Ejemplo*: `python3 cli/pases_cli.py siggo contract A022019`

#### Buscar empleados por nombre en Siggo
```bash
python3 cli/pases_cli.py siggo employees --query "<NOMBRE>"
```
*Ejemplo*: `python3 cli/pases_cli.py siggo employees -q "Amado Carrillo"`

#### Buscar beneficiarios de un empleado por ID
```bash
python3 cli/pases_cli.py siggo dependents <EMPLOYEE_ID>
```
*Ejemplo*: `python3 cli/pases_cli.py siggo dependents 28`

---

### 2. Gestión de Solicitudes (`solicitudes`)

Permite crear, filtrar, consultar, aprobar y rechazar solicitudes de pases médicos.

#### Crear nueva solicitud
```bash
python3 cli/pases_cli.py solicitudes create \
  --tipo-persona <empleado|cliente> \
  --nombre-titular "<NOMBRE_TITULAR>" \
  --correo "<CORREO>" \
  --telefono "<TELEFONO>" \
  --relacion-paciente "<TITULAR|HIJO|ESPOSO|MADRE|PADRE|OTRO>" \
  --nombre-paciente "<NOMBRE_PACIENTE>" \
  --tipo-atencion "<ESPECIALIDAD_O_GENERAL>"
```

#### Consultar estado de solicitud (por acuse y correo)
```bash
python3 cli/pases_cli.py solicitudes consult --acuse "<ACUSE>" --correo "<CORREO>"
```

#### Filtrar solicitudes (Panel Administrativo)
```bash
python3 cli/pases_cli.py solicitudes filter --status <pendiente|aprobada|rechazada> --page 1 --size 10
```

#### Contar solicitudes pendientes
```bash
python3 cli/pases_cli.py solicitudes count-pending
```

#### Aprobar una solicitud
```bash
python3 cli/pases_cli.py solicitudes approve <SOLICITUD_ID>
```
*(Nota: Al aprobar una solicitud, la API genera automáticamente el Folio correspondiente y retorna los detalles).*

#### Rechazar una solicitud
```bash
python3 cli/pases_cli.py solicitudes reject <SOLICITUD_ID> --motivo "<MOTIVO_DEL_RECHAZO>"
```

#### Descargar PDF del pase emitido de una solicitud
```bash
python3 cli/pases_cli.py solicitudes download <HASH_DEL_FOLIO> --output "<RUTA_PDF>"
```

---

### 3. Generación y Manejo de PDFs (`pdf`)

Permite generar y regenerar documentos PDF oficiales de pases médicos.

#### Generar PDF directo
```bash
python3 cli/pases_cli.py pdf generate \
  --folio "<FOLIO>" \
  --fecha "YYYY-MM-DD" \
  --tipo-usuario <empleado|cliente> \
  --nombre-titular "<TITULAR>" \
  --relacion-paciente "<RELACION>" \
  --nombre-paciente "<PACIENTE>" \
  --tipo-atencion "<TIPO>" \
  --output "<RUTA_ARCHIVO.pdf>"
```

#### Regenerar PDF desde un Folio existente
```bash
python3 cli/pases_cli.py pdf regenerate <FOLIO_ID> --output "<RUTA_ARCHIVO.pdf>"
```

---

### 4. Administración de Folios (`folios`)

Operaciones sobre los folios registrados en el sistema.

#### Listar folios recientes
```bash
python3 cli/pases_cli.py folios list
```

#### Buscar folios por término (folio, hash o nombre)
```bash
python3 cli/pases_cli.py folios search "<TERMINO>"
```

#### Obtener folio por Hash
```bash
python3 cli/pases_cli.py folios by-hash "<HASH>"
```

#### Filtrar folios avanzados
```bash
python3 cli/pases_cli.py folios filter --status <active|deactivated> --term "<TERMINO>" --page 1 --size 10
```

#### Desactivar folio
```bash
python3 cli/pases_cli.py folios deactivate <FOLIO_ID>
```

#### Actualizar información de un folio
```bash
python3 cli/pases_cli.py folios update <FOLIO_ID> --nombre-titular "<NUEVO_TITULAR>"
```

---

### 5. Autenticación y Verificación (`auth`)

#### Verificar estado del Token de Acceso
```bash
python3 cli/pases_cli.py auth protected
```

---

## 🤖 Flujos de Automatización para el Agente OpenClaw

### Flujo 1: Emisión Automática de Pase Médico mediante Búsqueda en Siggo
1. Buscar los beneficiarios del empleado `28`:
   `python3 cli/pases_cli.py siggo dependents 28`
2. Crear la solicitud para el beneficiario seleccionado:
   `python3 cli/pases_cli.py solicitudes create --tipo-persona empleado --nombre-titular "Juan Perez" --correo "juan@example.com" --telefono "6641234567" --relacion-paciente "HIJO" --nombre-paciente "Carlos Perez" --tipo-atencion "Consulta General"`
3. Aprobar la solicitud creada (supongamos `ID: 5`):
   `python3 cli/pases_cli.py solicitudes approve 5`
4. Descargar el pase generado usando el hash obtenido:
   `python3 cli/pases_cli.py solicitudes download <HASH_OBTENIDO> --output pase_medico.pdf`

### Flujo 2: Auditoría y Limpieza de Solicitudes Pendientes
1. Consultar el conteo de solicitudes pendientes:
   `python3 cli/pases_cli.py solicitudes count-pending`
2. Listar y revisar los folios pendientes:
   `python3 cli/pases_cli.py solicitudes filter --status pendiente`
3. Aprobar o rechazar según la validación del agente.
