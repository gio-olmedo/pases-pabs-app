const { PABS_TOKEN, SIGGO_TOKEN, PABS_BASE_URL, SIGGO_BASE_URL } = require('../config/constants');

class SiggoService {
    constructor() {
        this.pabsBaseUrl = PABS_BASE_URL;
        this.siggoBaseUrl = SIGGO_BASE_URL;
    }

    /**
     * Obtener contrato por folio
     * GET /gateway/contracts-balanced/:folio
     * Authorization: Bearer {{PABS_TOKEN}}
     * Host: api.pabs-app.com
     */
    async getContractByFolio(folio) {
        const token = process.env.PABS_TOKEN || PABS_TOKEN;
        const url = `${this.pabsBaseUrl}/gateway/contracts-balanced/${encodeURIComponent(folio)}`;
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/json',
                'Host': 'api.pabs-app.com'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error en PABS API (${response.status}): ${errorText}`);
        }

        return await response.json();
    }

    /**
     * Consulta de empleados por nombre
     * GET /gateway/external-api/employees?q=...
     * Authorization: Bearer {{SIGGO_TOKEN}}
     * Host: api.siggo.com.mx
     */
    async getEmployeesByName(q) {
        const token = process.env.SIGGO_TOKEN || SIGGO_TOKEN;
        const queryParam = q ? `?q=${encodeURIComponent(q)}` : '';
        const url = `${this.siggoBaseUrl}/gateway/external-api/employees${queryParam}`;

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/json',
                'Host': 'api.siggo.com.mx'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error en Siggo API (${response.status}): ${errorText}`);
        }

        return await response.json();
    }

    /**
     * Consulta de beneficiarios para empleados por empleado id
     * GET /gateway/external-api/employees-with-dependents/:id
     * Authorization: Bearer {{SIGGO_TOKEN}}
     * Host: api.siggo.com.mx
     */
    async getEmployeeWithDependents(employeeId) {
        const token = process.env.SIGGO_TOKEN || SIGGO_TOKEN;
        const url = `${this.siggoBaseUrl}/gateway/external-api/employees-with-dependents/${encodeURIComponent(employeeId)}`;

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/json',
                'Host': 'api.siggo.com.mx'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error en Siggo API (${response.status}): ${errorText}`);
        }

        return await response.json();
    }
}

const siggoServiceInstance = new SiggoService();

module.exports = {
    SiggoService,
    siggoService: siggoServiceInstance
};
