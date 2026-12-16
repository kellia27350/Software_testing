const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ValidationError, UnauthorizedError } = require('../errors');

const TOKEN_LIFETIME = '7d';

function jwtSecret() {
  return process.env.JWT_SECRET || 'campus-lost-found-dev-secret-change-me';
}

/**
 * AuthService verifies login credentials and issues JSON Web Tokens.
 */
class AuthService {
  constructor(userRepository, userService) {
    this.userRepository = userRepository;
    this.userService = userService;
  }

  issueToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, jwtSecret(), { expiresIn: TOKEN_LIFETIME });
  }

  verifyToken(token) {
    return jwt.verify(token, jwtSecret());
  }

  async login(email, password) {
    if (email === null || email === undefined || String(email).trim() === '' || password === null || password === undefined || String(password) === '') {
      throw new ValidationError('Email and password are required.');
    }

    const user = await this.userRepository.findByEmail(String(email).trim().toLowerCase());
    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const matches = await bcrypt.compare(String(password), user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    return { token: this.issueToken(user), user: this.userService.toPublic(user) };
  }
}

module.exports = { AuthService, jwtSecret };
