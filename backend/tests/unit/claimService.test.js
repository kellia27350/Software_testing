/**
 * Unit Tests: ClaimService
 * =========================
 * Tests run in complete isolation — no database, no network.
 * ClaimRepository is replaced with a Jest mock. ItemRepository is passed as
 * an empty object because the pure-logic methods under test never call it.
 *
 * Test plan coverage:
 *   UT-10  canClaim — FOUND + AVAILABLE item allows a claim
 *   UT-11  canClaim — LOST item does not allow a claim
 *   UT-12  canClaim — RETURNED item does not allow a claim
 *   UT-13  validateClaimExplanation — real explanation text accepted
 *   UT-14  validateClaimExplanation — empty string rejected
 *   UT-17  canSubmitDuplicateClaim — second active claim for same item blocked
 */

const { ClaimService } = require('../../src/services/claimService');
const { ValidationError } = require('../../src/errors');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a lightweight item object — the same shape ClaimService.canClaim
 * receives after a repository look-up.
 */
function makeItem(reportType, status) {
  return { id: 1, userId: 10, reportType, status };
}

/**
 * Builds a minimal ClaimRepository mock.
 * findActiveClaim is the only method called by the units under test.
 */
function makeClaimRepository() {
  return {
    findActiveClaim: jest.fn(),
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('ClaimService — unit tests (UT-10 to UT-14, UT-17)', () => {
  let claimRepository;
  let claimService;

  beforeEach(() => {
    claimRepository = makeClaimRepository();
    // ItemRepository is not needed for these pure validation methods.
    claimService = new ClaimService(claimRepository, {});
  });

  // -------------------------------------------------------------------------
  // canClaim
  // -------------------------------------------------------------------------

  describe('canClaim', () => {
    // UT-10 — the happy path: a FOUND item that hasn't been returned yet
    test('UT-10 returns true for a FOUND item with status AVAILABLE', () => {
      expect(claimService.canClaim(makeItem('FOUND', 'AVAILABLE'))).toBe(true);
    });

    // UT-11 — only FOUND items accept claims; LOST items belong to the reporter
    test('UT-11 returns false for a LOST item — claims only apply to FOUND items', () => {
      expect(claimService.canClaim(makeItem('LOST', 'AVAILABLE'))).toBe(false);
    });

    // UT-12 — once an item is returned, ownership is confirmed and claims close
    test('UT-12 returns false for a FOUND item already marked as RETURNED', () => {
      expect(claimService.canClaim(makeItem('FOUND', 'RETURNED'))).toBe(false);
    });

    test('returns false for a null item — cannot claim nothing', () => {
      expect(claimService.canClaim(null)).toBe(false);
    });

    test('is case-insensitive: accepts lowercase "found" and "available"', () => {
      expect(claimService.canClaim(makeItem('found', 'available'))).toBe(true);
    });

    test('returns false for an unrecognised report type', () => {
      expect(claimService.canClaim(makeItem('UNKNOWN', 'AVAILABLE'))).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // validateClaimExplanation
  // -------------------------------------------------------------------------

  describe('validateClaimExplanation', () => {
    // UT-13 — a meaningful ownership description from Section 7 of the plan
    test('UT-13 accepts a real ownership explanation', () => {
      const explanation = 'The mouse has a small blue sticker with my initials underneath.';
      expect(claimService.validateClaimExplanation(explanation)).toBe(true);
    });

    // UT-14 — submitting an empty claim explanation provides no ownership evidence
    test('UT-14 rejects an empty explanation because it is required', () => {
      expect(() => claimService.validateClaimExplanation('')).toThrow(ValidationError);
      expect(() => claimService.validateClaimExplanation('')).toThrow(/required/i);
    });

    test('rejects a whitespace-only explanation as effectively blank', () => {
      expect(() => claimService.validateClaimExplanation('   ')).toThrow(ValidationError);
    });

    test('rejects null and undefined explanations', () => {
      expect(() => claimService.validateClaimExplanation(null)).toThrow(ValidationError);
      expect(() => claimService.validateClaimExplanation(undefined)).toThrow(ValidationError);
    });

    test('also accepts the second plan explanation from Section 7', () => {
      expect(claimService.validateClaimExplanation('It has my initials on the back.')).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // canSubmitDuplicateClaim
  // -------------------------------------------------------------------------

  describe('canSubmitDuplicateClaim', () => {
    // UT-17 — a student who already has an open claim on an item is blocked
    test('UT-17 returns false when the student already has an ACTIVE claim on the item', async () => {
      // The repository finds an existing active claim for item 1 / user 2
      claimRepository.findActiveClaim.mockResolvedValue({
        id: 5,
        itemId: 1,
        userId: 2,
        status: 'ACTIVE',
      });

      await expect(claimService.canSubmitDuplicateClaim(1, 2)).resolves.toBe(false);
      expect(claimRepository.findActiveClaim).toHaveBeenCalledWith(1, 2);
    });

    test('returns true when no active claim exists for that item and user', async () => {
      // Repository returns null — the student has not yet claimed this item
      claimRepository.findActiveClaim.mockResolvedValue(null);

      await expect(claimService.canSubmitDuplicateClaim(1, 2)).resolves.toBe(true);
    });

    test('queries with the correct itemId and userId arguments', async () => {
      claimRepository.findActiveClaim.mockResolvedValue(null);

      await claimService.canSubmitDuplicateClaim(42, 7);

      expect(claimRepository.findActiveClaim).toHaveBeenCalledWith(42, 7);
    });
  });
});
