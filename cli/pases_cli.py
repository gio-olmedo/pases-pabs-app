#!/usr/bin/env python3
"""
Pases Médicos API CLI Wrapper for OpenClaw Skill / Agent.
Covers all endpoints of the Pases Médicos Backend API.
"""

import sys
import os
import json
import argparse
import urllib.request
import urllib.parse
import urllib.error

# Load environment variables from .env file if available
def load_env():
    env_paths = [
        os.path.join(os.path.dirname(__file__), '.env'),
        os.path.join(os.getcwd(), '.env')
    ]
    for env_path in env_paths:
        if os.path.isfile(env_path):
            with open(env_path, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith('#') and '=' in line:
                        k, v = line.split('=', 1)
                        if k.strip() not in os.environ:
                            os.environ[k.strip()] = v.strip()
            break

load_env()

API_BASE_URL = os.environ.get('API_BASE_URL', 'http://localhost:3000').rstrip('/')
API_TOKEN = os.environ.get('API_TOKEN', 'pases_fixed_agent_token_2026')


def make_request(endpoint, method='GET', data=None, token=None, params=None, is_binary=False):
    url = f"{API_BASE_URL}{endpoint}"
    if params:
        query_str = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
        if query_str:
            url += f"?{query_str}"

    headers = {}
    auth_token = token or API_TOKEN
    if auth_token:
        headers['Authorization'] = f"Bearer {auth_token}"

    encoded_data = None
    if data is not None:
        headers['Content-Type'] = 'application/json'
        encoded_data = json.dumps(data).encode('utf-8')

    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method.upper())

    try:
        with urllib.request.urlopen(req) as resp:
            content = resp.read()
            if is_binary:
                return content
            try:
                return json.loads(content.decode('utf-8'))
            except json.JSONDecodeError:
                return {"success": True, "raw": content.decode('utf-8', errors='ignore')}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode('utf-8', errors='ignore')
        try:
            err_json = json.loads(err_body)
            sys.stderr.write(json.dumps({"error": True, "status": e.code, "detail": err_json}, indent=2, ensure_ascii=False) + "\n")
        except Exception:
            sys.stderr.write(json.dumps({"error": True, "status": e.code, "message": err_body}, indent=2, ensure_ascii=False) + "\n")
        sys.exit(1)
    except Exception as e:
        sys.stderr.write(json.dumps({"error": True, "message": str(e)}, indent=2, ensure_ascii=False) + "\n")
        sys.exit(1)


# Command Handlers

# Auth Commands
def cmd_auth_register(args):
    data = {
        "username": args.username,
        "email": args.email,
        "password": args.password,
        "confirmPassword": args.confirm_password or args.password
    }
    res = make_request("/api/auth/register", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_auth_login(args):
    data = {"username": args.username, "password": args.password}
    res = make_request("/api/auth/login", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_auth_protected(args):
    res = make_request("/api/auth/protected", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))


# Folios Commands
def cmd_folios_list(args):
    res = make_request("/api/folios", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_folios_search(args):
    res = make_request(f"/api/folios/search/{urllib.parse.quote(args.term)}", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_folios_by_hash(args):
    res = make_request(f"/api/folios/by-hash/{urllib.parse.quote(args.hash)}", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_folios_deactivate(args):
    res = make_request(f"/api/folios/deactivate/{args.id}", method="POST")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_folios_update(args):
    data = {}
    if args.fecha: data['fecha'] = args.fecha
    if args.tipo_persona: data['tipoPersona'] = args.tipo_persona
    if args.nombre_titular: data['nombreTitular'] = args.nombre_titular
    if args.tipo_paciente: data['tipoPaciente'] = args.tipo_paciente
    if args.nombre_paciente: data['nombrePaciente'] = args.nombre_paciente
    if args.tipo_atencion: data['tipoAtencion'] = args.tipo_atencion
    res = make_request(f"/api/folios/{args.id}", method="PUT", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_folios_filter(args):
    data = {
        "term": args.term,
        "fechaInicio": args.fecha_inicio,
        "fechaFin": args.fecha_fin,
        "tipoPaciente": args.tipo_paciente,
        "tipoPersona": args.tipo_persona,
        "tipoAtencion": args.tipo_atencion,
        "status": args.status,
        "page": args.page,
        "size": args.size
    }
    res = make_request("/api/folios/filter", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))


# PDF Commands
def cmd_pdf_generate(args):
    data = {
        "folio": args.folio,
        "fecha": args.fecha,
        "tipoUsuario": args.tipo_usuario,
        "nombreTitular": args.nombre_titular,
        "relacionPaciente": args.relacion_paciente,
        "nombrePaciente": args.nombre_paciente,
        "tipoAtencion": args.tipo_atencion
    }
    content = make_request("/api/generate-pdf", method="POST", data=data, is_binary=True)
    output = args.output or f"pase_{args.folio}.pdf"
    with open(output, "wb") as f:
        f.write(content)
    print(json.dumps({"success": True, "file": output, "size": len(content)}, indent=2))

def cmd_pdf_regenerate(args):
    content = make_request(f"/api/regenerate-pdf/{args.id}", method="POST", is_binary=True)
    output = args.output or f"pase_regenerado_{args.id}.pdf"
    with open(output, "wb") as f:
        f.write(content)
    print(json.dumps({"success": True, "file": output, "size": len(content)}, indent=2))


# Solicitudes Commands
def cmd_solicitudes_create(args):
    data = {
        "tipoPersona": args.tipo_persona,
        "nombreTitular": args.nombre_titular,
        "correo": args.correo,
        "telefono": args.telefono,
        "relacionPaciente": args.relacion_paciente,
        "nombrePaciente": args.nombre_paciente,
        "tipoAtencion": args.tipo_atencion
    }
    res = make_request("/api/solicitudes", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_solicitudes_consult(args):
    data = {"acuse": args.acuse, "correo": args.correo}
    res = make_request("/api/solicitudes/consulta", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_solicitudes_download(args):
    content = make_request(f"/api/solicitudes/pase/{args.hash}", method="GET", is_binary=True)
    output = args.output or f"pase_solicitud_{args.hash[:8]}.pdf"
    with open(output, "wb") as f:
        f.write(content)
    print(json.dumps({"success": True, "file": output, "size": len(content)}, indent=2))

def cmd_solicitudes_filter(args):
    data = {
        "page": args.page,
        "size": args.size,
        "status": args.status,
        "term": args.term,
        "fechaInicio": args.fecha_inicio,
        "fechaFin": args.fecha_fin
    }
    res = make_request("/api/solicitudes/filter", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_solicitudes_count_pending(args):
    res = make_request("/api/solicitudes/pendientes/count", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_solicitudes_approve(args):
    res = make_request(f"/api/solicitudes/{args.id}/aprobar", method="POST")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_solicitudes_reject(args):
    data = {"motivoRechazo": args.motivo}
    res = make_request(f"/api/solicitudes/{args.id}/rechazar", method="POST", data=data)
    print(json.dumps(res, indent=2, ensure_ascii=False))


# Siggo Gateway Commands
def cmd_siggo_contract(args):
    res = make_request(f"/gateway/contracts-balanced/{urllib.parse.quote(args.folio)}", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_siggo_employees(args):
    params = {"q": args.query} if args.query else None
    res = make_request("/gateway/external-api/employees", method="GET", params=params)
    print(json.dumps(res, indent=2, ensure_ascii=False))

def cmd_siggo_dependents(args):
    res = make_request(f"/gateway/external-api/employees-with-dependents/{args.employee_id}", method="GET")
    print(json.dumps(res, indent=2, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description="CLI Wrapper for Pases Médicos API (OpenClaw Skill Compatible)")
    subparsers = parser.add_subparsers(dest="subcommand", help="API Component Subcommands")

    # --- Auth ---
    p_auth = subparsers.add_parser("auth", help="Autenticación de usuarios")
    sp_auth = p_auth.add_subparsers(dest="action")

    p_auth_reg = sp_auth.add_parser("register", help="Registrar nuevo usuario")
    p_auth_reg.add_argument("--username", required=True)
    p_auth_reg.add_argument("--email", required=True)
    p_auth_reg.add_argument("--password", required=True)
    p_auth_reg.add_argument("--confirm-password", help="Confirmación de contraseña")
    p_auth_reg.set_defaults(func=cmd_auth_register)

    p_auth_login = sp_auth.add_parser("login", help="Iniciar sesión")
    p_auth_login.add_argument("--username", required=True)
    p_auth_login.add_argument("--password", required=True)
    p_auth_login.set_defaults(func=cmd_auth_login)

    p_auth_prot = sp_auth.add_parser("protected", help="Verificar estado de autenticación")
    p_auth_prot.set_defaults(func=cmd_auth_protected)

    # --- Folios ---
    p_folios = subparsers.add_parser("folios", help="Gestión de Folios de Pases Médicos")
    sp_folios = p_folios.add_subparsers(dest="action")

    p_fol_list = sp_folios.add_parser("list", help="Listar folios recientes")
    p_fol_list.set_defaults(func=cmd_folios_list)

    p_fol_search = sp_folios.add_parser("search", help="Buscar folios por término")
    p_fol_search.add_argument("term", help="Término de búsqueda")
    p_fol_search.set_defaults(func=cmd_folios_search)

    p_fol_hash = sp_folios.add_parser("by-hash", help="Obtener folio por Hash")
    p_fol_hash.add_argument("hash", help="Hash del folio")
    p_fol_hash.set_defaults(func=cmd_folios_by_hash)

    p_fol_deact = sp_folios.add_parser("deactivate", help="Desactivar folio")
    p_fol_deact.add_argument("id", type=int, help="ID del folio")
    p_fol_deact.set_defaults(func=cmd_folios_deactivate)

    p_fol_upd = sp_folios.add_parser("update", help="Actualizar folio")
    p_fol_upd.add_argument("id", type=int, help="ID del folio")
    p_fol_upd.add_argument("--fecha")
    p_fol_upd.add_argument("--tipo-persona", choices=["empleado", "cliente"])
    p_fol_upd.add_argument("--nombre-titular")
    p_fol_upd.add_argument("--tipo-paciente")
    p_fol_upd.add_argument("--nombre-paciente")
    p_fol_upd.add_argument("--tipo-atencion")
    p_fol_upd.set_defaults(func=cmd_folios_update)

    p_fol_filt = sp_folios.add_parser("filter", help="Filtrar folios con paginación")
    p_fol_filt.add_argument("--term")
    p_fol_filt.add_argument("--fecha-inicio")
    p_fol_filt.add_argument("--fecha-fin")
    p_fol_filt.add_argument("--tipo-paciente")
    p_fol_filt.add_argument("--tipo-persona")
    p_fol_filt.add_argument("--tipo-atencion")
    p_fol_filt.add_argument("--status", choices=["active", "deactivated"])
    p_fol_filt.add_argument("--page", type=int, default=1)
    p_fol_filt.add_argument("--size", type=int, default=10)
    p_fol_filt.set_defaults(func=cmd_folios_filter)

    # --- PDF ---
    p_pdf = subparsers.add_parser("pdf", help="Generación y descarga de documentos PDF")
    sp_pdf = p_pdf.add_subparsers(dest="action")

    p_pdf_gen = sp_pdf.add_parser("generate", help="Generar PDF de pase médico")
    p_pdf_gen.add_argument("--folio", required=True)
    p_pdf_gen.add_argument("--fecha", required=True)
    p_pdf_gen.add_argument("--tipo-usuario", choices=["empleado", "cliente"], required=True)
    p_pdf_gen.add_argument("--nombre-titular", required=True)
    p_pdf_gen.add_argument("--relacion-paciente", required=True)
    p_pdf_gen.add_argument("--nombre-paciente", required=True)
    p_pdf_gen.add_argument("--tipo-atencion", required=True)
    p_pdf_gen.add_argument("--output", help="Ruta de destino del PDF generado")
    p_pdf_gen.set_defaults(func=cmd_pdf_generate)

    p_pdf_regen = sp_pdf.add_parser("regenerate", help="Regenerar PDF desde folio existente")
    p_pdf_regen.add_argument("id", type=int, help="ID del folio")
    p_pdf_regen.add_argument("--output", help="Ruta de destino del PDF generado")
    p_pdf_regen.set_defaults(func=cmd_pdf_regenerate)

    # --- Solicitudes ---
    p_sol = subparsers.add_parser("solicitudes", help="Gestión de Solicitudes de Pases")
    sp_sol = p_sol.add_subparsers(dest="action")

    p_sol_create = sp_sol.add_parser("create", help="Crear nueva solicitud")
    p_sol_create.add_argument("--tipo-persona", choices=["empleado", "cliente"], required=True)
    p_sol_create.add_argument("--nombre-titular", required=True)
    p_sol_create.add_argument("--correo", required=True)
    p_sol_create.add_argument("--telefono", required=True)
    p_sol_create.add_argument("--relacion-paciente", required=True)
    p_sol_create.add_argument("--nombre-paciente", required=True)
    p_sol_create.add_argument("--tipo-atencion", required=True)
    p_sol_create.set_defaults(func=cmd_solicitudes_create)

    p_sol_cons = sp_sol.add_parser("consult", help="Consultar estado de solicitud")
    p_sol_cons.add_argument("--acuse", required=True)
    p_sol_cons.add_argument("--correo", required=True)
    p_sol_cons.set_defaults(func=cmd_solicitudes_consult)

    p_sol_dl = sp_sol.add_parser("download", help="Descargar PDF de pase emitido")
    p_sol_dl.add_argument("hash", help="Hash del folio emitido")
    p_sol_dl.add_argument("--output", help="Ruta de destino del PDF descargado")
    p_sol_dl.set_defaults(func=cmd_solicitudes_download)

    p_sol_filt = sp_sol.add_parser("filter", help="Filtrar solicitudes")
    p_sol_filt.add_argument("--term")
    p_sol_filt.add_argument("--status", choices=["pendiente", "aprobada", "rechazada"])
    p_sol_filt.add_argument("--fecha-inicio")
    p_sol_filt.add_argument("--fecha-fin")
    p_sol_filt.add_argument("--page", type=int, default=1)
    p_sol_filt.add_argument("--size", type=int, default=10)
    p_sol_filt.set_defaults(func=cmd_solicitudes_filter)

    p_sol_count = sp_sol.add_parser("count-pending", help="Contar solicitudes pendientes")
    p_sol_count.set_defaults(func=cmd_solicitudes_count_pending)

    p_sol_appr = sp_sol.add_parser("approve", help="Aprobar solicitud")
    p_sol_appr.add_argument("id", type=int, help="ID de la solicitud")
    p_sol_appr.set_defaults(func=cmd_solicitudes_approve)

    p_sol_rej = sp_sol.add_parser("reject", help="Rechazar solicitud")
    p_sol_rej.add_argument("id", type=int, help="ID de la solicitud")
    p_sol_rej.add_argument("--motivo", required=True, help="Motivo del rechazo")
    p_sol_rej.set_defaults(func=cmd_solicitudes_reject)

    # --- Siggo Gateway ---
    p_siggo = subparsers.add_parser("siggo", help="Consultas al Gateway PABS / Siggo")
    sp_siggo = p_siggo.add_subparsers(dest="action")

    p_siggo_cont = sp_siggo.add_parser("contract", help="Obtener contrato por folio")
    p_siggo_cont.add_argument("folio", help="Folio del contrato (ej. A022019)")
    p_siggo_cont.set_defaults(func=cmd_siggo_contract)

    p_siggo_emp = sp_siggo.add_parser("employees", help="Buscar empleados por nombre")
    p_siggo_emp.add_argument("--query", "-q", help="Nombre del empleado a buscar")
    p_siggo_emp.set_defaults(func=cmd_siggo_employees)

    p_siggo_dep = sp_siggo.add_parser("dependents", help="Buscar beneficiarios de empleado")
    p_siggo_dep.add_argument("employee_id", help="ID del empleado")
    p_siggo_dep.set_defaults(func=cmd_siggo_dependents)

    args = parser.parse_args()

    if hasattr(args, "func"):
        args.func(args)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
