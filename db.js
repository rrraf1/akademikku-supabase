require('dotenv').config();

const fs = require('node:fs');
const { Pool } = require('pg');
const caValue = process.env.DB_SSL_CA;
const ca = caValue
	? caValue.includes("BEGIN CERTIFICATE")
		? caValue.replace(/\\n/g, "\n").trim()
		: fs.readFileSync(caValue, "utf8")
	: undefined;

const db = new Pool({
	connectionString: process.env.DATABASE_URL,

	ssl: {
		rejectUnauthorized: true,
		ca
	},

	max: 5,
	idleTimeoutMillis: 30000,
	connectionTimeoutMillis: 10000
});

module.exports = db;
