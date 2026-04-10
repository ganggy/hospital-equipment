const mysql = require('mysql2/promise');
require('dotenv').config();

const iconv = require('iconv-lite');

// Pool for HosXP database (hos) - read-only for auth & departments
const hosPool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_HOS,
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  charset: 'latin1',
  typeCast: function (field, next) {
    if (field.type === 'VAR_STRING' || field.type === 'STRING' || field.type === 'BLOB') {
      const buf = field.buffer();
      if (!buf) return null;
      return iconv.decode(buf, 'tis620');
    }
    return next();
  }
});

// Pool for Equipment database - full read/write
const equipPool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_EQUIPMENT,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8'
});

// VERY IMPORTANT: Older MySQL versions default to tis620 even when utf8 is requested in the pool config.
// We must explicitly FORCE the connection to use utf8 down to the session level, otherwise all inserts will be garbled.
equipPool.on('connection', function (connection) {
  connection.query('SET NAMES utf8');
  connection.query("SET character_set_client = 'utf8'");
  connection.query("SET character_set_connection = 'utf8'");
  connection.query("SET character_set_results = 'utf8'");
});

module.exports = { hosPool, equipPool };
