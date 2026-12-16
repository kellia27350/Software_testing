const { ValidationError, ForbiddenError, NotFoundError } = require('../errors');

const REPORT_TYPES = ['LOST', 'FOUND'];
const ITEM_STATUSES = ['AVAILABLE', 'RETURNED'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

function isValidReportDate(value) {
  if (isBlank(value)) return false;
  const text = String(value).trim();
  if (!DATE_PATTERN.test(text)) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text;
}

/**
 * ItemService holds item report validation and business rules.
 * Unit tests cover: validateItemName, validateReportType, validateRequiredFields, canModifyReport.
 */
class ItemService {
  constructor(itemRepository, categoryRepository) {
    this.itemRepository = itemRepository;
    this.categoryRepository = categoryRepository;
  }

  // UT-06, UT-07
  validateItemName(name) {
    if (isBlank(name)) {
      throw new ValidationError('Item name is required and cannot be blank.');
    }
    if (String(name).trim().length > 120) {
      throw new ValidationError('Item name must not be longer than 120 characters.');
    }
    return true;
  }

  // UT-08, UT-09
  validateReportType(type) {
    if (isBlank(type)) {
      throw new ValidationError('Report type is required. Use LOST or FOUND.');
    }
    const value = String(type).trim().toUpperCase();
    if (!REPORT_TYPES.includes(value)) {
      throw new ValidationError('Report type must be LOST or FOUND.');
    }
    return true;
  }

  // UT-16
  validateRequiredFields(req) {
    if (!req || typeof req !== 'object') {
      throw new ValidationError('Item report data is required.');
    }
    const missing = [];
    if (isBlank(req.itemName)) missing.push('item name');
    if (isBlank(req.reportType)) missing.push('report type');
    const hasCategory =
      !isBlank(req.categoryId) || !isBlank(req.category);
    if (!hasCategory) missing.push('category');
    if (isBlank(req.description)) missing.push('description');
    if (isBlank(req.location)) missing.push('location');
    if (isBlank(req.reportDate)) missing.push('report date');
    if (missing.length > 0) {
      throw new ValidationError(`Missing required field(s): ${missing.join(', ')}.`);
    }
    return true;
  }

  // UT-18
  canModifyReport(item, user) {
    if (!item || !user) return false;
    return item.userId === user.id || user.role === 'ADMIN';
  }

  async resolveCategory(categoryId, categoryName) {
    if (!isBlank(categoryId)) {
      const category = await this.categoryRepository.findById(Number(categoryId));
      if (!category) throw new ValidationError('Selected category does not exist.');
      return category;
    }
    const category = await this.categoryRepository.findByName(String(categoryName).trim());
    if (!category) throw new ValidationError('Selected category does not exist.');
    return category;
  }

  normalizeCreateRequest(req) {
    this.validateItemName(req && req.itemName);
    this.validateReportType(req && req.reportType);
    this.validateRequiredFields(req);
    if (!isValidReportDate(req.reportDate)) {
      throw new ValidationError('Report date must be a valid date in YYYY-MM-DD format.');
    }
  }

  async createReport(req, userId) {
    this.normalizeCreateRequest(req);
    const category = await this.resolveCategory(req.categoryId, req.category);
    const created = await this.itemRepository.create({
      itemName: String(req.itemName).trim(),
      categoryId: category.id,
      description: String(req.description).trim(),
      location: String(req.location).trim(),
      reportDate: String(req.reportDate).trim(),
      reportType: String(req.reportType).trim().toUpperCase(),
      photo: req.photo || null,
      userId,
    });
    return this.itemRepository.findById(created.id);
  }

  async listItems(filters = {}) {
    return this.itemRepository.findAll(filters);
  }

  async getItem(id) {
    const item = await this.itemRepository.findById(id);
    if (!item) throw new NotFoundError('Item report not found.');
    return item;
  }

  async updateReport(id, req, user) {
    const item = await this.getItem(id);
    if (!this.canModifyReport(item, user)) {
      throw new ForbiddenError('Only the report owner or an administrator can modify this report.');
    }
    const merged = {
      itemName: req.itemName !== undefined ? req.itemName : item.itemName,
      categoryId: req.categoryId !== undefined ? req.categoryId : undefined,
      category: req.category !== undefined ? req.category : undefined,
      description: req.description !== undefined ? req.description : item.description,
      location: req.location !== undefined ? req.location : item.location,
      reportDate: req.reportDate !== undefined ? req.reportDate : item.reportDate,
      reportType: req.reportType !== undefined ? req.reportType : item.reportType,
      photo: req.photo !== undefined ? req.photo : item.photo,
    };
    if (req.categoryId === undefined && req.category === undefined) {
      merged.categoryId = item.categoryId;
    }
    this.normalizeCreateRequest(merged);
    const category = await this.resolveCategory(merged.categoryId, merged.category);
    await this.itemRepository.update(id, {
      itemName: String(merged.itemName).trim(),
      categoryId: category.id,
      description: String(merged.description).trim(),
      location: String(merged.location).trim(),
      reportDate: String(merged.reportDate).trim().slice(0, 10),
      reportType: String(merged.reportType).trim().toUpperCase(),
      photo: merged.photo || null,
    });
    return this.itemRepository.findById(id);
  }

  async deleteReport(id, user) {
    const item = await this.getItem(id);
    if (!this.canModifyReport(item, user)) {
      throw new ForbiddenError('Only the report owner or an administrator can delete this report.');
    }
    await this.itemRepository.remove(id);
    return { message: 'Report deleted successfully.' };
  }

  async updateStatus(id, status, user) {
    if (isBlank(status)) {
      throw new ValidationError('Status is required. Use AVAILABLE or RETURNED.');
    }
    const normalized = String(status).trim().toUpperCase();
    if (!ITEM_STATUSES.includes(normalized)) {
      throw new ValidationError('Status must be AVAILABLE or RETURNED.');
    }
    const item = await this.getItem(id);
    if (!this.canModifyReport(item, user)) {
      throw new ForbiddenError('Only the report owner or an administrator can change this status.');
    }
    await this.itemRepository.updateStatus(id, normalized);
    return this.itemRepository.findById(id);
  }
}

module.exports = { ItemService, REPORT_TYPES, ITEM_STATUSES, isValidReportDate };
