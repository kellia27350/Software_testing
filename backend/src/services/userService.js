const bcrypt = require('bcryptjs');
const { ValidationError, ConflictError } = require('../errors');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;

function bcryptRounds() {
  const fromEnv = Number(process.env.BCRYPT_ROUNDS);
  if (Number.isInteger(fromEnv) && fromEnv > 0) return fromEnv;
  return process.env.NODE_ENV === 'test' ? 4 : 10;
}

/**
 * UserService holds account validation rules and registration logic.
 * Unit tests cover: validateEmail, validatePassword, validateStudentId.
 */
class UserService {
  constructor(userRepository) {
    this.userRepository = userRepository;
  }

  // UT-01, UT-02, UT-03
  validateEmail(email) {
    if (email === null || email === undefined || String(email).trim() === '') {
      throw new ValidationError('Email is required.');
    }
    const value = String(email).trim();
    if (!EMAIL_REGEX.test(value)) {
      throw new ValidationError('Email format is invalid. It must contain "@" and a domain.');
    }
    return true;
  }

  // UT-04, UT-05
  validatePassword(password) {
    if (password === null || password === undefined || String(password) === '') {
      throw new ValidationError('Password is required.');
    }
    const value = String(password);
    if (value.length < PASSWORD_MIN_LENGTH) {
      throw new ValidationError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`);
    }
    const hasUpper = /[A-Z]/.test(value);
    const hasLower = /[a-z]/.test(value);
    const hasNumber = /[0-9]/.test(value);
    const hasSpecial = /[^A-Za-z0-9]/.test(value);
    if (!hasUpper || !hasLower || !hasNumber || !hasSpecial) {
      throw new ValidationError(
        'Password must include an uppercase letter, a lowercase letter, a number, and a special character.'
      );
    }
    return true;
  }

  // UT-15
  validateStudentId(studentId) {
    if (studentId === null || studentId === undefined || String(studentId).trim() === '') {
      throw new ValidationError('Student ID is required.');
    }
    return true;
  }

  validateName(name) {
    if (name === null || name === undefined || String(name).trim() === '') {
      throw new ValidationError('Full name is required.');
    }
    return true;
  }

  async register({ name, studentId, email, password }) {
    this.validateName(name);
    this.validateStudentId(studentId);
    this.validateEmail(email);
    this.validatePassword(password);

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedStudentId = String(studentId).trim();

    const existingEmail = await this.userRepository.findByEmail(normalizedEmail);
    if (existingEmail) {
      throw new ConflictError('An account with this email already exists.');
    }
    const existingStudentId = await this.userRepository.findByStudentId(normalizedStudentId);
    if (existingStudentId) {
      throw new ConflictError('An account with this student ID already exists.');
    }

    const passwordHash = await bcrypt.hash(String(password), bcryptRounds());
    return this.userRepository.create({
      name: String(name).trim(),
      studentId: normalizedStudentId,
      email: normalizedEmail,
      passwordHash,
      role: 'STUDENT',
    });
  }

  async listUsers() {
    const users = await this.userRepository.findAll();
    return users.map((user) => this.toPublic(user));
  }

  toPublic(user) {
    if (!user) return null;
    const { passwordHash, ...publicUser } = user;
    return publicUser;
  }
}

module.exports = { UserService, EMAIL_REGEX, PASSWORD_MIN_LENGTH };
