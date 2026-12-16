const { ValidationError } = require('../errors');

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Invalid ID.');
  return id;
}

class ItemController {
  constructor(itemService, claimService) {
    this.itemService = itemService;
    this.claimService = claimService;
  }

  list = async (req, res) => {
    const { search, type, category, categoryId, status } = req.query;
    const items = await this.itemService.listItems({ search, type, category, categoryId, status });
    res.status(200).json(items);
  };

  getOne = async (req, res) => {
    const id = parseId(req.params.id);
    const item = await this.itemService.getItem(id);
    if (req.user && (item.userId === req.user.id || req.user.role === 'ADMIN')) {
      item.claims = await this.claimService.listClaimsForItem(id, req.user);
    }
    res.status(200).json(item);
  };

  create = async (req, res) => {
    const item = await this.itemService.createReport(req.body || {}, req.user.id);
    res.status(201).json(item);
  };

  update = async (req, res) => {
    const id = parseId(req.params.id);
    const item = await this.itemService.updateReport(id, req.body || {}, req.user);
    res.status(200).json(item);
  };

  remove = async (req, res) => {
    const id = parseId(req.params.id);
    const result = await this.itemService.deleteReport(id, req.user);
    res.status(200).json(result);
  };

  updateStatus = async (req, res) => {
    const id = parseId(req.params.id);
    const item = await this.itemService.updateStatus(id, (req.body || {}).status, req.user);
    res.status(200).json(item);
  };

  listClaims = async (req, res) => {
    const id = parseId(req.params.id);
    const claims = await this.claimService.listClaimsForItem(id, req.user);
    res.status(200).json(claims);
  };
}

module.exports = { ItemController };
