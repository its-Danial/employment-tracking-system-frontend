export enum RouteName {
  // Layouts
  AuthLayout = 'auth-layout',
  AppLayout = 'app-layout',

  // Auth Pages
  Login = 'login',
  Register = 'register',
  ForgotPassword = 'forgot-password',
  ResetPassword = 'reset-password',
  VerifyEmail = 'verify-email',

  // App Page
  Dashboard = 'dashboard',
  Candidates = 'candidates',
  Candidate = 'candidate',
  NewCandidate = 'new-candidate',
  EditCandidate = 'edit-candidate',
  Contracts = 'contracts',
  NewContract = 'new-contract',
  EditContract = 'edit-contract',
  Team = 'team',
  Payments = 'payments',
  Companies = 'companies',
  Agents = 'agents',
  Agent = 'agent',
  Trades = 'trades',
  ActivityLog = 'activity-log',

  // Platform admin (hidden, not in any menu)
  Platform = 'platform',

  // Blank Pages
  NotFound = 'not-found',
  Error = 'error',
  Unauthorized = 'unauthorized',
}
