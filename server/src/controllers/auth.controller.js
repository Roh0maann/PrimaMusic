const bcrypt = require('bcrypt');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { logAudit } = require('../utils/auditLogger');
const AppError = require('../utils/appError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const register = async (req, res, next) => {
  try {
    const { name, email, student_id, password } = req.body || {};

    if (!name || !email || !student_id || !password) {
      throw new AppError(400, 'Name, email, NIM (student_id), and password are required.');
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanNim = String(student_id).trim();

    if (!cleanName || !EMAIL_REGEX.test(cleanEmail)) {
      throw new AppError(400, 'Please provide a valid name and email address.');
    }

    if (cleanNim.length < 3) {
      throw new AppError(400, 'Please provide a valid NIM (student_id).');
    }

    if (String(password).length < 6) {
      throw new AppError(400, 'Password must be at least 6 characters.');
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      throw new AppError(409, 'Email is already registered.');
    }

    const existingNim = await User.findOne({ role: 'STUDENT', student_id: cleanNim });
    if (existingNim) {
      throw new AppError(409, 'NIM is already registered.');
    }

    const hashed = await bcrypt.hash(String(password), 12);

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
      return next(new AppError(409, 'Email or NIM is already registered.'));
    }
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      throw new AppError(400, 'Email and password are required.');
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
      throw new AppError(401, 'Invalid credentials.');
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
      throw new AppError(401, 'Invalid credentials.');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError(403, 'Account is suspended.');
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
    return next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    await logAudit({
      actor_id: req.user._id,
      actor_type: req.user.role,
      action: 'LOGOUT',
      target: req.user._id.toString(),
    });
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res) => {
  return res.status(200).json({ success: true, data: req.user });
};

module.exports = { register, login, logout, getMe };
