const { ValidationError, ForbiddenError, NotFoundError, ConflictError } = require('../errors');

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

/**
 * ClaimService holds ownership-claim business rules.
 * Unit tests cover: canClaim, validateClaimExplanation, canSubmitDuplicateClaim.
 */
class ClaimService {
  constructor(claimRepository, itemRepository) {
    this.claimRepository = claimRepository;
    this.itemRepository = itemRepository;
  }

  // UT-10, UT-11, UT-12
  canClaim(item) {
    if (!item) return false;
    const isFound = String(item.reportType || '').toUpperCase() === 'FOUND';
    const isReturned = String(item.status || '').toUpperCase() === 'RETURNED';
    return isFound && !isReturned;
  }

  // UT-13, UT-14
  validateClaimExplanation(text) {
    if (isBlank(text)) {
      throw new ValidationError('Claim explanation is required.');
    }
    return true;
  }

  // UT-17
  async canSubmitDuplicateClaim(itemId, userId) {
    const existing = await this.claimRepository.findActiveClaim(itemId, userId);
    return !existing;
  }

  async createClaim(itemId, userId, explanation) {
    const item = await this.itemRepository.findById(itemId);
    if (!item) throw new NotFoundError('Item report not found.');

    if (!this.canClaim(item)) {
      if (String(item.reportType || '').toUpperCase() === 'LOST') {
        throw new ValidationError('Claims are allowed only for FOUND items.');
      }
      throw new ValidationError('This item has already been returned. Claims are closed.');
    }

    this.validateClaimExplanation(explanation);

    const allowed = await this.canSubmitDuplicateClaim(itemId, userId);
    if (!allowed) {
      throw new ConflictError('You already have an active claim for this item.');
    }

    const created = await this.claimRepository.create({
      itemId,
      userId,
      explanation: String(explanation).trim(),
    });
    return this.claimRepository.findById(created.id);
  }

  async listClaimsForItem(itemId, user) {
    const item = await this.itemRepository.findById(itemId);
    if (!item) throw new NotFoundError('Item report not found.');
    if (!user || !(item.userId === user.id || user.role === 'ADMIN')) {
      throw new ForbiddenError('Only the report owner or an administrator can view claims for this item.');
    }
    return this.claimRepository.findByItemId(itemId);
  }

  async listMyClaims(userId) {
    return this.claimRepository.findByUserId(userId);
  }
}

module.exports = { ClaimService };
