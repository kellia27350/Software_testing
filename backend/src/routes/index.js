const express = require('express');
const { controllers, repositories } = require('../container');
const { authRequired, optionalAuth, adminOnly } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

// ---------- Auth ----------
router.post('/auth/register', asyncHandler(controllers.auth.register));
router.post('/auth/login', asyncHandler(controllers.auth.login));
router.get('/auth/me', authRequired, asyncHandler(controllers.auth.me));

// ---------- Categories ----------
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    res.status(200).json(await repositories.categoryRepository.findAll());
  })
);

// ---------- Items ----------
router.get('/items', asyncHandler(controllers.item.list));
router.get('/items/:id', optionalAuth, asyncHandler(controllers.item.getOne));
router.post('/items', authRequired, asyncHandler(controllers.item.create));
router.patch('/items/:id', authRequired, asyncHandler(controllers.item.update));
router.delete('/items/:id', authRequired, asyncHandler(controllers.item.remove));
router.patch('/items/:id/status', authRequired, asyncHandler(controllers.item.updateStatus));
router.get('/items/:id/claims', authRequired, asyncHandler(controllers.item.listClaims));
router.post('/items/:id/claims', authRequired, asyncHandler(controllers.claim.create));

// ---------- Claims ----------
router.get('/claims/mine', authRequired, asyncHandler(controllers.claim.mine));

// ---------- Admin (ADMIN role only) ----------
router.get('/admin/users', authRequired, adminOnly, asyncHandler(controllers.admin.listUsers));
router.delete('/admin/items/:id', authRequired, adminOnly, asyncHandler(controllers.admin.deleteItem));
router.patch('/admin/items/:id/status', authRequired, adminOnly, asyncHandler(controllers.admin.updateStatus));

module.exports = router;
