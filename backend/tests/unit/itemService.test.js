/**
 * Unit Tests: ItemService
 * ========================
 * Tests run in complete isolation — no database, no network.
 * ItemService's pure validation methods do not touch the repositories,
 * so both are injected as empty objects {}.
 *
 * Test plan coverage:
 *   UT-06  validateItemName  — normal name accepted
 *   UT-07  validateItemName  — whitespace-only name rejected
 *   UT-08  validateReportType — FOUND accepted
 *   UT-09  validateReportType — invalid type rejected
 *   UT-16  validateRequiredFields — missing location or date rejected
 *   UT-18  canModifyReport — cross-user edit attempt denied
 */

const { ItemService } = require('../../src/services/itemService');
const { ValidationError } = require('../../src/errors');

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('ItemService — unit tests (UT-06 to UT-09, UT-16, UT-18)', () => {
  let itemService;

  beforeEach(() => {
    // Pure validation methods never call the repositories, so plain empty
    // objects are sufficient as stand-ins.
    itemService = new ItemService({}, {});
  });

  // -------------------------------------------------------------------------
  // validateItemName
  // -------------------------------------------------------------------------

  describe('validateItemName', () => {
    // UT-06 — a descriptive item name should pass without error
    test('UT-06 accepts "Wireless Mouse" as a valid item name', () => {
      expect(itemService.validateItemName('Wireless Mouse')).toBe(true);
    });

    // UT-07 — whitespace only is effectively an empty submission
    test('UT-07 rejects a spaces-only string as a blank item name', () => {
      expect(() => itemService.validateItemName('   ')).toThrow(ValidationError);
      expect(() => itemService.validateItemName('   ')).toThrow(/cannot be blank/i);
    });

    test('also rejects null and empty string item names', () => {
      expect(() => itemService.validateItemName(null)).toThrow(ValidationError);
      expect(() => itemService.validateItemName('')).toThrow(ValidationError);
      expect(() => itemService.validateItemName(undefined)).toThrow(ValidationError);
    });

    test('rejects an item name that exceeds 120 characters', () => {
      const longName = 'A'.repeat(121);
      expect(() => itemService.validateItemName(longName)).toThrow(ValidationError);
      expect(() => itemService.validateItemName(longName)).toThrow(/120/);
    });

    test('accepts the fictional plan item names from Section 7', () => {
      expect(itemService.validateItemName('Black wireless mouse')).toBe(true);
      expect(itemService.validateItemName('Blue notebook')).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // validateReportType
  // -------------------------------------------------------------------------

  describe('validateReportType', () => {
    // UT-08 — FOUND is one of the two allowed types
    test('UT-08 accepts FOUND as a valid report type', () => {
      expect(itemService.validateReportType('FOUND')).toBe(true);
    });

    // UT-09 — anything outside LOST/FOUND must be rejected
    test('UT-09 rejects "MISSING" because only LOST or FOUND is allowed', () => {
      expect(() => itemService.validateReportType('MISSING')).toThrow(ValidationError);
      expect(() => itemService.validateReportType('MISSING')).toThrow(/LOST or FOUND/);
    });

    test('also accepts LOST as a valid report type', () => {
      expect(itemService.validateReportType('LOST')).toBe(true);
    });

    test('rejects null, empty string, and unrecognised strings', () => {
      expect(() => itemService.validateReportType(null)).toThrow(ValidationError);
      expect(() => itemService.validateReportType('')).toThrow(ValidationError);
      expect(() => itemService.validateReportType('RETURNED')).toThrow(ValidationError);
      expect(() => itemService.validateReportType('MISSING')).toThrow(ValidationError);
    });

    test('is case-insensitive — "found" and "lost" are normalised to uppercase before validation', () => {
      // The service calls .toUpperCase() internally, so lowercase inputs are valid.
      expect(itemService.validateReportType('found')).toBe(true);
      expect(itemService.validateReportType('lost')).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // validateRequiredFields
  // -------------------------------------------------------------------------

  describe('validateRequiredFields', () => {
    // UT-16 — a report missing location is incomplete and must be rejected
    test('UT-16 rejects a report with a missing location field', () => {
      const missingLocation = {
        itemName: 'Blue notebook',
        reportType: 'LOST',
        category: 'Books',
        description: 'Blue notebook with handwritten notes',
        location: '',           // ← intentionally blank
        reportDate: '2026-11-02',
      };
      expect(() => itemService.validateRequiredFields(missingLocation)).toThrow(ValidationError);
      expect(() => itemService.validateRequiredFields(missingLocation)).toThrow(/location/);
    });

    // UT-16 — a report missing the date is equally incomplete
    test('UT-16 rejects a report with a missing report date', () => {
      const missingDate = {
        itemName: 'Blue notebook',
        reportType: 'LOST',
        category: 'Books',
        description: 'Blue notebook with handwritten notes',
        location: 'Classroom B12',
        reportDate: null,       // ← intentionally blank
      };
      expect(() => itemService.validateRequiredFields(missingDate)).toThrow(ValidationError);
      expect(() => itemService.validateRequiredFields(missingDate)).toThrow(/report date/);
    });

    test('rejects null input outright', () => {
      expect(() => itemService.validateRequiredFields(null)).toThrow(ValidationError);
    });

    test('rejects a report where category is completely absent', () => {
      const missingCategory = {
        itemName: 'Blue notebook',
        reportType: 'LOST',
        // no category or categoryId
        description: 'Notes',
        location: 'Library',
        reportDate: '2026-11-02',
      };
      expect(() => itemService.validateRequiredFields(missingCategory)).toThrow(/category/);
    });

    test('accepts a fully populated report using categoryId', () => {
      const complete = {
        itemName: 'Black wireless mouse',
        reportType: 'FOUND',
        categoryId: 1,          // numeric id satisfies the category requirement
        description: 'Found near the main desk',
        location: 'Library',
        reportDate: '2026-11-03',
      };
      expect(itemService.validateRequiredFields(complete)).toBe(true);
    });

    test('accepts a fully populated report using a category name string', () => {
      const complete = {
        itemName: 'Black wireless mouse',
        reportType: 'FOUND',
        category: 'Electronics', // name string also satisfies the requirement
        description: 'Found near the main desk',
        location: 'Library',
        reportDate: '2026-11-03',
      };
      expect(itemService.validateRequiredFields(complete)).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // canModifyReport
  // -------------------------------------------------------------------------

  describe('canModifyReport', () => {
    // UT-18 — a student must not be able to edit another student's report
    test('UT-18 returns false when Student B tries to edit Student A\'s report', () => {
      const studentAItem = { id: 1, userId: 10 };
      const studentB    = { id: 20, role: 'STUDENT' };
      expect(itemService.canModifyReport(studentAItem, studentB)).toBe(false);
    });

    test('allows the report owner to modify their own report', () => {
      const item    = { id: 1, userId: 10 };
      const owner   = { id: 10, role: 'STUDENT' };
      expect(itemService.canModifyReport(item, owner)).toBe(true);
    });

    test('allows an Administrator to modify any report regardless of ownership', () => {
      const item  = { id: 1, userId: 10 };
      const admin = { id: 99, role: 'ADMIN' };
      expect(itemService.canModifyReport(item, admin)).toBe(true);
    });

    test('returns false when either item or user is null', () => {
      const item = { id: 1, userId: 10 };
      const user = { id: 10, role: 'STUDENT' };
      expect(itemService.canModifyReport(null, user)).toBe(false);
      expect(itemService.canModifyReport(item, null)).toBe(false);
      expect(itemService.canModifyReport(null, null)).toBe(false);
    });
  });
});
