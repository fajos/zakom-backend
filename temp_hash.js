// temp_hash.js
const bcrypt = require('bcrypt');

async function generateHash() {
  const hash = await bcrypt.hash('super123', 10);
  console.log(hash);
}

generateHash();