/**
 * Unit Tests: UserService
 * ========================
 * Tests run in complete isolation — no database, no network.
 * The UserRepository is replaced with a Jest mock so failures
 * point directly at the method under test.
 *
 * Test plan coverage:
 *   UT-01  validateEmail  — valid address accepted
 *   UT-02  validateEmail  — missing "@" rejected
 *   UT-03  validateEmail  — empty string rejected
 *   UT-04  validatePassword — strong password accepted
 *   UT-05  validatePassword — too-short password rejected
 *   UT-15  validateStudentId — empty / null ID rejected
 */

const { UserService } = require('../../src/services/userService');
const { ValidationError } = require('../../src/errors');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Builds a minimal UserRepository mock. All methods are Jest stubs so the
 *  tests can override return values without touching a real database. */
function makeUserRepository() {
  return {
    findByEmail: jest.fn(),
    findByStudentId: jest.fn(),
    create: jest.fn(),
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('UserService — unit tests (UT-01 to UT-05, UT-15)', () => {
  let userRepository;
  let userService;

  beforeEach(() => {
    userRepository = makeUserRepository();
    userService = new UserService(userRepository);
  });

  // -------------------------------------------------------------------------
  // validateEmail
  // -------------------------------------------------------------------------

  describe('validateEmail', () => {
    // UT-01 ─ a properly formatted address should pass
    test('UT-01 accepts a valid email address like kellia@example.com', () => {
      expect(userService.validateEmail('kellia@example.com')).toBe(true);
    });

    // UT-02 ─ no "@" means the address is structurally invalid
    test('UT-02 rejects kelliaexample.com because the "@" symbol is missing', () => {
      expect(() => userService.validateEmail('kelliaexample.com')).toThrow(ValidationError);
      expect(() => userService.validateEmail('kelliaexample.com')).toThrow(/@/);
    });

    // UT-03 ─ blank input means the field was left empty
    test('UT-03 rejects an empty string as a required field', () => {
      expect(() => userService.validateEmail('')).toThrow(ValidationError);
      expect(() => userService.validateEmail('')).toThrow(/required/i);
    });

    // Additional edge-cases beyond the plan
    test('also rejects null, undefined, and whitespace-only input', () => {
      expect(() => userService.validateEmail(null)).toThrow(ValidationError);
      expect(() => userService.validateEmail(undefined)).toThrow(ValidationError);
      expect(() => userService.validateEmail('   ')).toThrow(ValidationError);
    });

    test('accepts other correctly formatted addresses', () => {
      expect(userService.validateEmail('another.test@example.com')).toBe(true);
      expect(userService.validateEmail('admin.test@example.com')).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // validatePassword
  // -------------------------------------------------------------------------

  describe('validatePassword', () => {
    // UT-04 ─ a password that meets every policy rule should pass
    test('UT-04 accepts Pass@2026 which satisfies all complexity rules', () => {
      expect(userService.validatePassword('Pass@2026')).toBe(true);
    });

    // UT-05 ─ passwords shorter than 8 characters are always rejected
    test('UT-05 rejects "abc" for being below the 8-character minimum', () => {
      expect(() => userService.validatePassword('abc')).toThrow(ValidationError);
      expect(() => userService.validatePassword('abc')).toThrow(/at least 8/i);
    });

    // Complexity rules — each missing requirement triggers its own message
    test('rejects a blank or empty password as a required field', () => {
      expect(() => userService.validatePassword('')).toThrow(/required/i);
      expect(() => userService.validatePassword(null)).toThrow(ValidationError);
    });

    test('rejects a password with no uppercase letter', () => {
      // "password1@" — lowercase + number + special but no uppercase
      expect(() => userService.validatePassword('password1@')).toThrow(/uppercase/i);
    });

    test('rejects a password with no lowercase letter', () => {
      // "PASSWORD@1" — uppercase + number + special but no lowercase
      expect(() => userService.validatePassword('PASSWORD@1')).toThrow(/lowercase/i);
    });

    test('rejects a password with no digit', () => {
      // "Password@" — has upper, lower, special but no number
      expect(() => userService.validatePassword('Password@')).toThrow(/number/i);
    });

    test('rejects a password with no special character', () => {
      // "Password1" — has upper, lower, number but no special char
      expect(() => userService.validatePassword('Password1')).toThrow(/special character/i);
    });

    test('also accepts the admin test password Admin@2026', () => {
      expect(userService.validatePassword('Admin@2026')).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // validateStudentId
  // -------------------------------------------------------------------------

  describe('validateStudentId', () => {
    // UT-15 ─ a missing student ID must be caught before account creation
    test('UT-15 rejects an empty string student ID', () => {
      expect(() => userService.validateStudentId('')).toThrow(ValidationError);
      expect(() => userService.validateStudentId('')).toThrow(/Student ID is required/);
    });

    test('UT-15 rejects a null student ID', () => {
      expect(() => userService.validateStudentId(null)).toThrow(ValidationError);
      expect(() => userService.validateStudentId(null)).toThrow(/Student ID is required/);
    });

    test('UT-15 rejects undefined and whitespace-only student IDs', () => {
      expect(() => userService.validateStudentId(undefined)).toThrow(ValidationError);
      expect(() => userService.validateStudentId('   ')).toThrow(ValidationError);
    });

    test('accepts the fictional plan student IDs TEST001, TEST002 and ADMIN01', () => {
      expect(userService.validateStudentId('TEST001')).toBe(true);
      expect(userService.validateStudentId('TEST002')).toBe(true);
      expect(userService.validateStudentId('ADMIN01')).toBe(true);
    });
  });
});
