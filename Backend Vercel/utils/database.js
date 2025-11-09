const fs = require('fs').promises;
const path = require('path');

const DB_PATH = path.join('/tmp', 'premium-users.json');

async function getDb() {
  try {
    const data = await fs.readFile(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return {
      users: {},
      pending: {},
      logs: []
    };
  }
}

async function saveDb(db) {
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

module.exports = { getDb, saveDb };