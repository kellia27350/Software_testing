const userRepository = require('./repositories/userRepository');
const categoryRepository = require('./repositories/categoryRepository');
const itemRepository = require('./repositories/itemRepository');
const claimRepository = require('./repositories/claimRepository');

const { UserService } = require('./services/userService');
const { AuthService } = require('./services/authService');
const { ItemService } = require('./services/itemService');
const { ClaimService } = require('./services/claimService');

const { AuthController } = require('./controllers/authController');
const { ItemController } = require('./controllers/itemController');
const { ClaimController } = require('./controllers/claimController');
const { AdminController } = require('./controllers/adminController');

const userService = new UserService(userRepository);
const authService = new AuthService(userRepository, userService);
const itemService = new ItemService(itemRepository, categoryRepository);
const claimService = new ClaimService(claimRepository, itemRepository);

const controllers = {
  auth: new AuthController(authService, userService),
  item: new ItemController(itemService, claimService),
  claim: new ClaimController(claimService),
  admin: new AdminController(userService, itemService),
};

module.exports = { controllers, services: { userService, authService, itemService, claimService }, repositories: { userRepository, categoryRepository, itemRepository, claimRepository } };
