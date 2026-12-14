'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function hashPassword(plain) {
  return bcrypt.hashSync(String(plain), 10);
}

function verifyPassword(plain, hash) {
  try {
    return bcrypt.compareSync(String(plain), hash);
  } catch (e) {
    return false;
  }
}

function getSecret() {
  return process.env.JWT_SECRET || 'insecure-dev-secret-change-me';
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role, jti: crypto.randomUUID() },
    getSecret(),
    { expiresIn: '12h' }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, getSecret());
  } catch (e) {
    return null;
  }
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken, getSecret };
