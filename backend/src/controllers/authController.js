const bcrypt = require('bcrypt');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { logAudit } = require('../utils/auditLogger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// @desc  Register a new student account (public; Admin accounts are seeded only)
// @route POST /api/auth/register
// @access Public
const register = async (req, res) => {
  try {
    const { name, email, student_id, password } = req.body || {};

    if (!name || !email || !student_id || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, NIM (student_id), and password are required.',
      });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanNim = String(student_id).trim();

    if (!cleanName || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid name and email address.',
      });
    }

    if (cleanNim.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid NIM (student_id).',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
      });
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      return res.status(409).json({ success: false, message: 'Email is already registered.' });
    }

    const existingNim = await User.findOne({ role: 'STUDENT', student_id: cleanNim });
    if (existingNim) {
      return res.status(409).json({ success: false, message: 'NIM is already registered.' });
    }

    const hashed = await bcrypt.hash(String(password), 12);

    // Public registration is strictly STUDENT (ignores any role field in body)
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      student_id: cleanNim,
      password: hashed,
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    await logAudit({
      actor_id: user._id,
      actor_type: 'STUDENT',
      action: 'REGISTER',
      target: user._id.toString(),
      detail: { email: user.email, student_id: user.student_id },
    });

    return res.status(201).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        student_id: user.student_id,
        role: user.role,
        token: generateToken(user._id, user.role),
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Email or NIM is already registered.' });
    }
    console.error('[authController.register]', err);
    return res.status(500).json({ success: false, message: 'Registration failed.' });
  }
};

// @desc  Login user (STUDENT or ADMIN) and return JWT
// @route POST /api/auth/login
// @access Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      await logAudit({
        actor_id: null,
        actor_type: 'SYSTEM',
        action: 'LOGIN_FAILED',
        target: cleanEmail,
        detail: { reason: 'user_not_found' },
      });
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      await logAudit({
        actor_id: user._id,
        actor_type: user.role,
        action: 'LOGIN_FAILED',
        target: user._id.toString(),
        detail: { reason: 'wrong_password' },
      });
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: 'Account is suspended.' });
    }

    await logAudit({
      actor_id: user._id,
      actor_type: user.role,
      action: 'LOGIN',
      target: user._id.toString(),
      detail: { role: user.role },
    });

    return res.status(200).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        student_id: user.student_id,
        role: user.role,
        token: generateToken(user._id, user.role),
      },
    });
  } catch (err) {
    console.error('[authController.login]', err);
    return res.status(500).json({ success: false, message: 'Login failed.' });
  }
};

// @desc  Logout current user (client invalidates token; server records audit event)
// @route POST /api/auth/logout
// @access Private
const logout = async (req, res) => {
  try {
    await logAudit({
      actor_id: req.user._id,
      actor_type: req.user.role,
      action: 'LOGOUT',
      target: req.user._id.toString(),
    });
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    console.error('[authController.logout]', err);
    return res.status(500).json({ success: false, message: 'Logout failed.' });
  }
};

// @desc  Get current logged-in user profile
// @route GET /api/auth/me
// @access Private
const getMe = async (req, res) => {
  return res.status(200).json({ success: true, data: req.user });
};

module.exports = { register, login, logout, getMe };
