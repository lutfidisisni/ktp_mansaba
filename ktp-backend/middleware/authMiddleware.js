
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Ambil user dari database tanpa password
      req.user = await User.findByPk(decoded.id, {
        attributes: { exclude: ['password'] }
      });

      if (!req.user) {
        return res.status(401).json({ message: 'User tidak ditemukan, otorisasi gagal' });
      }
      next();
    } catch (error) {
      console.error('Error_authMiddleware:', error.message);
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Token kedaluwarsa, otorisasi gagal' });
      }
      return res.status(401).json({ message: 'Token tidak valid, otorisasi gagal' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Tidak ada token, otorisasi gagal' });
  }
};

module.exports = { protect };
