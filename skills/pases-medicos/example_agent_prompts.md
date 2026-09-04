# Ejemplos de Prompts y Casos de Uso para Agente OpenClaw

Este documento ilustra cómo un usuario puede dar instrucciones en lenguaje natural al Agente OpenClaw, y cómo el agente traduce esas peticiones en llamadas al ejecutable `cli/pases_cli.py`.

---

## Caso de Uso 1: Consulta de Contrato PABS

**Prompt del Usuario:**
> "Agente, revisa el contrato con folio A022019 en PABS y dime los datos principales."

**Acciones del Agente OpenClaw:**
```bash
python3 cli/pases_cli.py siggo contract A022019
```

---

## Caso de Uso 2: Emisión Completa de Pase Médico

**Prompt del Usuario:**
> "Crea y aprueba una solicitud de pase médico para el empleado 'Carlos Mendoza', correo 'carlos@pabs.com', teléfono '6645551234', atención 'Pediatría', paciente su hijo 'Mateo Mendoza'."

**Acciones del Agente OpenClaw:**
1. **Creación**:
   ```bash
   python3 cli/pases_cli.py solicitudes create \
     --tipo-persona empleado \
     --nombre-titular "Carlos Mendoza" \
     --correo "carlos@pabs.com" \
     --telefono "6645551234" \
     --relacion-paciente "HIJO" \
     --nombre-paciente "Mateo Mendoza" \
     --tipo-atencion "Pediatría"
   ```
   *(Obtiene `solicitud.id` de la respuesta JSON)*

2. **Aprobación**:
   ```bash
   python3 cli/pases_cli.py solicitudes approve <ID_SOLICITUD>
   ```
   *(Obtiene `hash` de la respuesta JSON)*

3. **Descarga de PDF**:
   ```bash
   python3 cli/pases_cli.py solicitudes download <HASH> --output pase_mateo_mendoza.pdf
   ```

---

## Caso de Uso 3: Monitoreo de Solicitudes Pendientes

**Prompt del Usuario:**
> "Revisa si hay solicitudes pendientes. Si hay alguna, apruébala si es de tipo atención 'Consulta General' o notifícame."

**Acciones del Agente OpenClaw:**
1. **Verificar Conteo**:
   ```bash
   python3 cli/pases_cli.py solicitudes count-pending
   ```

2. **Obtener Lista**:
   ```bash
   python3 cli/pases_cli.py solicitudes filter --status pendiente
   ```

3. **Aprobar Solicitud Específica**:
   ```bash
   python3 cli/pases_cli.py solicitudes approve <ID>
   ```

---

## Caso de Uso 4: Consulta de Empleados en Siggo Gateway

**Prompt del Usuario:**
> "Busca en el sistema Siggo a los empleados llamados 'Amado' y muéstrame sus dependientes."

**Acciones del Agente OpenClaw:**
1. **Buscar Empleado**:
   ```bash
   python3 cli/pases_cli.py siggo employees --query "Amado"
   ```

2. **Buscar Dependientes**:
   ```bash
   python3 cli/pases_cli.py siggo dependents <EMPLOYEE_ID>
   ```
