require("reflect-metadata");
const { DataSource } = require('typeorm');
const { User } = require('../entities/User');
const { Folios } = require('../entities/Folios');
const { Solicitudes } = require('../entities/Solicitudes');

const AppDataSource = new DataSource({
    type: 'sqlite',
    database: './database/database.sqlite',
    synchronize: true,
    logging: false,
    entities: [User, Folios, Solicitudes]
});

module.exports = { AppDataSource };
