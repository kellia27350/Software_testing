const userRepository = require('../repositories/userRepository');
const { AuthService } = require('../services/authService');
const { UserService } = require('../services/userService');
const { UnauthorizedError, ForbiddenError } = require('../errors');

const authService = new AuthService(userRepository, new UserService(userRepository));

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function resolveUser(req) {
  const token = extractToken(req);
  if (!token) return null;
  let payload;
  try {
    payload = authService.verifyToken(token);
  } catch (error) {
    return null;
  }
  const user = await userRepository.findById(payload.sub);
  return user || null;
}

// Blocks the request when no valid token is supplied.
async function authRequired(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw new UnauthorizedError('Authentication is required. Please log in.');
    let payload;
    try {
      payload = authService.verifyToken(token);
    } catch (error) {
      throw new UnauthorizedError('Your session is invalid or has expired. Please log in again.');
    }
    const user = await userRepository.findById(payload.sub);
    if (!user) throw new UnauthorizedError('Account no longer exists.');
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

// Adds req.user when a valid token is present. Never blocks the request.
async function optionalAuth(req, res, next) {
  try {
    req.user = await resolveUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

function adminOnly(req, res, next) {
  if (!req.user) return next(new UnauthorizedError('Authentication is required. Please log in.'));
  if (req.user.role !== 'ADMIN') {
    return next(new ForbiddenError('Administrator access is required.'));
  }
  return next();
}

module.exports = { authRequired, optionalAuth, adminOnly, extractToken };
