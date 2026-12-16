class AuthController {
  constructor(authService, userService) {
    this.authService = authService;
    this.userService = userService;
  }

  register = async (req, res) => {
    const { name, studentId, email, password } = req.body || {};
    const user = await this.userService.register({ name, studentId, email, password });
    const token = this.authService.issueToken(user);
    res.status(201).json({ token, user: this.userService.toPublic(user) });
  };

  login = async (req, res) => {
    const { email, password } = req.body || {};
    const result = await this.authService.login(email, password);
    res.status(200).json(result);
  };

  me = async (req, res) => {
    res.status(200).json({ user: this.userService.toPublic(req.user) });
  };
}

module.exports = { AuthController };
