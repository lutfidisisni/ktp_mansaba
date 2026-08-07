
const jwt = require('jsonwebtoken');
const { User } = require('../models');

// @desc    Login user & get token
// @route   POST /api/v1/auth/login
// @access  Public
const loginUser = async (req, res, next) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Harap masukkan username dan password' });
  }

  try {
    const user = await User.findOne({ where: { username } });

    if (user && (await user.isValidPassword(password))) {
      res.json({
        token: generateToken(user.id),
        user: {
          id: user.id,
          username: user.username,
        }
      });
    } else {
      res.status(401).json({ message: 'Username atau password salah' });
    }
  } catch (error) {
    next(error); // Pass error to global error handler
  }
};

// Generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
};

// @desc    Get current logged in user (example, if needed)
// @route   GET /api/v1/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  // req.user sudah di-set oleh middleware protect
  res.status(200).json(req.user);
};


module.exports = {
  loginUser,
  getMe,
};
