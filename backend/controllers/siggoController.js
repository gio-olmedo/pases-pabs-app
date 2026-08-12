const { siggoService } = require('../services/siggoService');

class SiggoController {
    static async getContractByFolio(req, res) {
        try {
            const { folio } = req.params;
            if (!folio) {
                return res.status(400).json({
                    success: false,
                    message: 'El folio del contrato es requerido.'
                });
            }
            const data = await siggoService.getContractByFolio(folio);
            return res.json(data);
        } catch (error) {
            console.error('Error en SiggoController.getContractByFolio:', error.message);
            return res.status(500).json({
                success: false,
                message: 'Error al consultar contrato en gateway PABS',
                error: error.message
            });
        }
    }

    static async getEmployees(req, res) {
        try {
            const { q } = req.query;
            const data = await siggoService.getEmployeesByName(q || '');
            return res.json(data);
        } catch (error) {
            console.error('Error en SiggoController.getEmployees:', error.message);
            return res.status(500).json({
                success: false,
                message: 'Error al consultar empleados en gateway Siggo',
                error: error.message
            });
        }
    }

    static async getEmployeeWithDependents(req, res) {
        try {
            const { id } = req.params;
            if (!id) {
                return res.status(400).json({
                    success: false,
                    message: 'El ID de empleado es requerido.'
                });
            }
            const data = await siggoService.getEmployeeWithDependents(id);
            return res.json(data);
        } catch (error) {
            console.error('Error en SiggoController.getEmployeeWithDependents:', error.message);
            return res.status(500).json({
                success: false,
                message: 'Error al consultar beneficiarios de empleado en gateway Siggo',
                error: error.message
            });
        }
    }
}

module.exports = { SiggoController };
