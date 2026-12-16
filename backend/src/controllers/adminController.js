const { ValidationError } = require('../errors');

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Invalid ID.');
  return id;
}

class AdminController {
  constructor(userService, itemService) {
    this.userService = userService;
    this.itemService = itemService;
  }

  listUsers = async (req, res) => {
    const users = await this.userService.listUsers();
    res.status(200).json(users);
  };

  deleteItem = async (req, res) => {
    const id = parseId(req.params.id);
    const result = await this.itemService.deleteReport(id, req.user);
    res.status(200).json(result);
  };

  updateStatus = async (req, res) => {
    const id = parseId(req.params.id);
    const item = await this.itemService.updateStatus(id, (req.body || {}).status, req.user);
    res.status(200).json(item);
  };
}

module.exports = { AdminController };
