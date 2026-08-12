const express = require('express');
const { SiggoController } = require('../controllers/siggoController');

const router = express.Router();

// Obtener contrato por folio
// GET /gateway/contracts-balanced/:folio
router.get('/contracts-balanced/:folio', SiggoController.getContractByFolio);

// Consulta de empleados por nombre
// GET /gateway/external-api/employees?q=...
router.get('/external-api/employees', SiggoController.getEmployees);

// Consulta de beneficiarios para empleados por empleado id
// GET /gateway/external-api/employees-with-dependents/:id
router.get('/external-api/employees-with-dependents/:id', SiggoController.getEmployeeWithDependents);

module.exports = router;
