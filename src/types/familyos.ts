export type HubId =
  | 'dashboard'
  | 'kitchen'
  | 'chores'
  | 'finance'
  | 'health'
  | 'calendar'
  | 'library'
  | 'relationships'
  | 'roles';

export type MoodTheme = 'indigo' | 'sanctuary';

export interface FamilyMember {
  id: string;
  name: string;
  role: string;
  avatarColor: string;
  allergies: string[];
  dietaryNotes: string[];
  points: number;
}

export interface RecipeIngredient {
  name: string;
  quantity: number;
  unit: string;
  note?: string;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  category: 'Breakfast' | 'Lunch' | 'Dinner' | 'Quick & Easy';
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories: number;
  proteinGrams: number;
  estimatedCostCents: number;
  imageUrl?: string;
  isFavorite: boolean;
  ingredients: RecipeIngredient[];
  instructions: string[];
}

export interface PlannedMeal {
  id: string;
  dateOffset: number;
  dateLabel: string;
  slot: 'Breakfast' | 'Lunch' | 'Dinner';
  recipeId?: string;
  title: string;
  servings: number;
  cookName: string;
  servingTime: string;
  status: 'Not Started' | 'Preparing' | 'Ready' | 'Served';
}

export interface GroceryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  estimatedCostCents: number;
  isPurchased: boolean;
  assignedTo: string;
  reason: 'Out of Stock' | 'Low Stock' | 'Meal Plan' | 'Manual';
  locationHint?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  location: 'Refrigerator' | 'Pantry' | 'Freezer';
  subLocation: string;
  quantity: number;
  unit: string;
  minStock: number;
  daysUntilExpiry: number;
  isLeftover?: boolean;
}

export interface ChoreTask {
  id: string;
  title: string;
  zone: string;
  assignedTo: string;
  dueLabel: string;
  points: number;
  completed: boolean;
}

export interface FinanceAccount {
  id: string;
  name: string;
  institution: string;
  type: 'Checking' | 'High-Yield Savings' | 'Emergency Fund' | 'Credit Card';
  balanceCents: number;
  limitCents?: number;
  apyPercent?: number;
  dueDay?: number;
}

export interface RecurringBill {
  id: string;
  name: string;
  category: string;
  amountCents: number;
  dueDay: number;
  autoPay: boolean;
  paidThisMonth: boolean;
}

export interface HomeBankJar {
  id: string;
  memberName: string;
  jarType: 'Save' | 'Spend' | 'Give';
  balanceCents: number;
}

export interface HealthSchedule {
  id: string;
  memberName: string;
  name: string;
  kind: 'Medication' | 'Supplement';
  dosage: string;
  purpose: string;
  reminderTimes: string[];
  todayStatus: 'Pending' | 'Taken' | 'Skipped';
}

export interface MedicineCabinetItem {
  id: string;
  name: string;
  activeIngredient: string;
  quantity: number;
  unitLabel: string;
  lowStockThreshold: number;
  expiryDate: string;
  storageLocation: string;
  safetyNote: string;
}

export interface HealthComplaint {
  id: string;
  memberName: string;
  title: string;
  severity: 'Mild' | 'Moderate' | 'Monitoring';
  status: 'Active' | 'Improving' | 'Resolved';
  symptoms: string;
  remedyNote: string;
  onsetDate: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  dateLabel: string;
  startTime: string;
  endTime: string;
  category: 'Family' | 'Appointment' | 'Reminder' | 'Task';
  members: string[];
  location: string;
}

export interface MaintenanceTask {
  id: string;
  title: string;
  system: 'HVAC' | 'Plumbing' | 'Safety' | 'Roof & Gutters' | 'Appliances';
  scheduleType: 'Today' | 'Weekly' | 'Seasonal';
  dueLabel: string;
  status: 'Overdue' | 'Due Soon' | 'Scheduled' | 'Completed';
  assignedTo: string;
  estimatedCostCents: number;
  notes: string;
}

export interface HouseholdNote {
  id: string;
  title: string;
  body: string;
  dueLabel: string;
  author: string;
  pinned: boolean;
  completed: boolean;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  category: string;
  shelfLocation: string;
  currentPage: number;
  totalPages: number;
  readerName: string;
  status: 'Reading' | 'Completed' | 'Reference';
  takeaway: string;
  lentTo?: string;
}

export interface GrowthGoal {
  id: string;
  memberName: string;
  title: string;
  pillar: string;
  loggedMinutesThisWeek: number;
  targetMinutesPerWeek: number;
  streakDays: number;
  habitPrompt: string;
}

export interface RelationshipPerson {
  id: string;
  fullName: string;
  roleOrTitle: string;
  category: 'Immediate Family' | 'Extended Family' | 'Community & Care';
  loveLanguage: string;
  birthdayLabel: string;
  checkInFrequency: string;
  daysSinceContact: number;
  overdueCheckIn: boolean;
  giftIdeas: string;
  giftBudgetCents: number;
  phone: string;
  notes: string;
}

export interface RoleCharter {
  id: string;
  memberName: string;
  roles: string[];
  householdMission: string;
}

export interface CoreValue {
  id: string;
  title: string;
  tagline: string;
  practiceNote: string;
}

export interface PreBirthItem {
  id: string;
  phase: string;
  title: string;
  dueTarget: string;
  completed: boolean;
}

export interface FamilyOSState {
  householdName: string;
  currencySymbol: string;
  activeMemberId: string;
  members: FamilyMember[];
  recipes: Recipe[];
  plannedMeals: PlannedMeal[];
  groceries: GroceryItem[];
  inventory: InventoryItem[];
  chores: ChoreTask[];
  accounts: FinanceAccount[];
  bills: RecurringBill[];
  homeBankJars: HomeBankJar[];
  healthSchedules: HealthSchedule[];
  medicineCabinet: MedicineCabinetItem[];
  healthComplaints: HealthComplaint[];
  calendarEvents: CalendarEvent[];
  maintenanceTasks: MaintenanceTask[];
  notes: HouseholdNote[];
  books: LibraryBook[];
  growthGoals: GrowthGoal[];
  relationships: RelationshipPerson[];
  roleCharters: RoleCharter[];
  coreValues: CoreValue[];
  preBirthChecklist: PreBirthItem[];
}
