// ktp-backend/hash_password.js
const bcrypt = require('bcryptjs');

async function generateHash() {
  const password = 'Mansaba1985'; // Password yang ingin di-hash
  const saltRounds = 10;
  try {
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    console.log('Password Asli:', password);
    console.log('Password Hash:', hashedPassword);
  } catch (error) {
    console.error('Error hashing password:', error);
  }
}

generateHash();