import { RouteName } from '@/types/router'

/**
 * Page walkthroughs. `target` is the element's `data-tour` value; a step without one is shown in
 * the middle of the screen. Steps whose element isn't on the page (no permission, empty list,
 * phone layout) are skipped. Texts live in the locale files under `tours.<name>.<key>`.
 */
export type TourStep = {
  key: string
  target?: string
  side?: 'top' | 'bottom' | 'left' | 'right'
}

export type Tour = { name: string; steps: TourStep[] }

/** Shown before the first walkthrough someone sees, and again with the dashboard's */
export const WELCOME_TOUR: Tour = {
  name: 'welcome',
  steps: [
    { key: 'intro' },
    { key: 'menu', target: 'menu', side: 'right' },
    { key: 'help', target: 'help', side: 'bottom' },
    { key: 'account', target: 'account', side: 'right' },
  ],
}

const candidateForm: Tour = {
  name: 'candidateForm',
  steps: [
    { key: 'personal', target: 'personal' },
    { key: 'placement', target: 'placement' },
    { key: 'save', target: 'save', side: 'top' },
  ],
}

const contractForm: Tour = {
  name: 'contractForm',
  steps: [
    { key: 'details', target: 'details' },
    { key: 'visas', target: 'visas' },
    { key: 'save', target: 'save', side: 'top' },
  ],
}

export const TOURS: Partial<Record<RouteName, Tour>> = {
  [RouteName.Dashboard]: {
    name: 'dashboard',
    steps: [
      { key: 'pipeline', target: 'pipeline' },
      { key: 'attention', target: 'attention' },
      { key: 'money', target: 'money' },
      { key: 'flights', target: 'flights', side: 'top' },
      { key: 'latest', target: 'latest', side: 'top' },
    ],
  },
  [RouteName.Candidates]: {
    name: 'candidates',
    steps: [
      { key: 'add', target: 'add', side: 'bottom' },
      { key: 'stages', target: 'stages' },
      { key: 'filters', target: 'filters' },
      { key: 'card', target: 'first-card' },
    ],
  },
  [RouteName.Candidate]: {
    name: 'candidate',
    steps: [
      { key: 'identity', target: 'identity' },
      { key: 'journey', target: 'journey' },
      { key: 'nextStep', target: 'next-step', side: 'top' },
      { key: 'history', target: 'history' },
      { key: 'ledger', target: 'ledger' },
      { key: 'documents', target: 'documents' },
    ],
  },
  [RouteName.NewCandidate]: candidateForm,
  [RouteName.EditCandidate]: candidateForm,
  [RouteName.Contracts]: {
    name: 'contracts',
    steps: [
      { key: 'add', target: 'add', side: 'bottom' },
      { key: 'status', target: 'status' },
      { key: 'card', target: 'first-card' },
    ],
  },
  [RouteName.NewContract]: contractForm,
  [RouteName.EditContract]: contractForm,
  [RouteName.Payments]: {
    name: 'payments',
    steps: [
      { key: 'period', target: 'period' },
      { key: 'totals', target: 'totals' },
      { key: 'views', target: 'views' },
    ],
  },
  [RouteName.Agents]: {
    name: 'agents',
    steps: [
      { key: 'add', target: 'add', side: 'bottom' },
      { key: 'sort', target: 'sort' },
      { key: 'card', target: 'first-card' },
    ],
  },
  [RouteName.Agent]: {
    name: 'agent',
    steps: [
      { key: 'balance', target: 'balance' },
      { key: 'record', target: 'record', side: 'bottom' },
      { key: 'views', target: 'views' },
    ],
  },
  [RouteName.Companies]: {
    name: 'companies',
    steps: [
      { key: 'add', target: 'add', side: 'bottom' },
      { key: 'card', target: 'first-card' },
    ],
  },
  [RouteName.Trades]: {
    name: 'trades',
    steps: [
      { key: 'add', target: 'add', side: 'bottom' },
      { key: 'card', target: 'first-card' },
    ],
  },
  [RouteName.Team]: {
    name: 'team',
    steps: [
      { key: 'add', target: 'add', side: 'bottom' },
      { key: 'list', target: 'list' },
    ],
  },
  [RouteName.ActivityLog]: {
    name: 'activityLog',
    steps: [
      { key: 'filters', target: 'filters' },
      { key: 'day', target: 'first-day' },
    ],
  },
}

/** Walkthroughs for dialogs, started from the dialog itself. Targets are looked up inside it. */
export const DIALOG_TOURS = {
  recordMoney: {
    name: 'recordMoney',
    steps: [
      { key: 'kind', target: 'kind' },
      { key: 'candidate', target: 'candidate' },
      { key: 'amount', target: 'amount' },
      { key: 'due', target: 'due' },
      { key: 'method', target: 'method' },
      { key: 'balance', target: 'balance', side: 'top' },
    ],
  },
  agentForm: {
    name: 'agentForm',
    steps: [
      { key: 'money', target: 'money' },
      { key: 'active', target: 'active', side: 'top' },
    ],
  },
  userForm: {
    name: 'userForm',
    steps: [
      { key: 'password', target: 'password' },
      { key: 'role', target: 'role' },
      { key: 'active', target: 'active', side: 'top' },
    ],
  },
} satisfies Record<string, Tour>

export type DialogTourName = keyof typeof DIALOG_TOURS
