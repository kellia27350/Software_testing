const { ValidationError } = require('../errors');

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Invalid ID.');
  return id;
}

class ClaimController {
  constructor(claimService) {
    this.claimService = claimService;
  }

  create = async (req, res) => {
    const itemId = parseId(req.params.id);
    const claim = await this.claimService.createClaim(itemId, req.user.id, (req.body || {}).explanation);
    res.status(201).json(claim);
  };

  mine = async (req, res) => {
    const claims = await this.claimService.listMyClaims(req.user.id);
    res.status(200).json(claims);
  };
}

module.exports = { ClaimController };
