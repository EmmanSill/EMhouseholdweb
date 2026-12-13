package com.example.familyos.model

import androidx.annotation.DrawableRes
import com.example.R

enum class HubDestination(val title: String, val shortLabel: String) {
  DASHBOARD("Household Dashboard", "Home"),
  KITCHEN("Kitchen & Meals", "Kitchen"),
  CHORES("Tasks & Chores", "Chores"),
  FINANCE("Finance & Home Bank", "Finance"),
  HEALTH("Health & Medicine", "Health"),
  CALENDAR("Calendar & Maintenance", "Calendar"),
  LIBRARY("Library & Growth", "Library"),
  RELATIONSHIPS("Relationships", "Care"),
  ROLES("Roles & Parenting", "Roles"),
}

data class FamilyMember(
  val id: String,
  val name: String,
  val role: String,
  val allergies: List<String>,
  val points: Int,
)

data class Recipe(
  val id: String,
  val title: String,
  val description: String,
  val category: String,
  val prepMinutes: Int,
  val cookMinutes: Int,
  val servings: Int,
  val calories: Int,
  val proteinGrams: Int,
  val estimatedCostCents: Int,
  @DrawableRes val imageRes: Int?,
  val isFavorite: Boolean,
  val ingredients: List<String>,
  val instructions: List<String>,
)

data class PlannedMeal(
  val id: String,
  val dateLabel: String,
  val slot: String,
  val title: String,
  val cookName: String,
  val servingTime: String,
  val servings: Int,
  val status: String,
)

data class GroceryItem(
  val id: String,
  val name: String,
  val category: String,
  val quantity: String,
  val estimatedCostCents: Int,
  val assignedTo: String,
  val reason: String,
  val isPurchased: Boolean = false,
)

data class InventoryItem(
  val id: String,
  val name: String,
  val location: String,
  val subLocation: String,
  val quantity: Double,
  val unit: String,
  val minStock: Double,
  val daysUntilExpiry: Int,
)

data class ChoreTask(
  val id: String,
  val title: String,
  val zone: String,
  val assignedTo: String,
  val dueLabel: String,
  val points: Int,
  val completed: Boolean = false,
)

data class FinanceAccount(
  val id: String,
  val name: String,
  val institution: String,
  val type: String,
  val balanceCents: Long,
  val detailNote: String,
)

data class RecurringBill(
  val id: String,
  val name: String,
  val category: String,
  val amountCents: Long,
  val dueDay: Int,
  val autoPay: Boolean,
  val paidThisMonth: Boolean,
)

data class HomeBankJar(
  val id: String,
  val memberName: String,
  val jarType: String,
  val balanceCents: Long,
)

data class HealthSchedule(
  val id: String,
  val memberName: String,
  val name: String,
  val kind: String,
  val dosage: String,
  val reminderTime: String,
  val todayStatus: String,
)

data class MedicineCabinetItem(
  val id: String,
  val name: String,
  val quantity: Int,
  val unitLabel: String,
  val lowStockThreshold: Int,
  val expiryDate: String,
  val storageLocation: String,
  val safetyNote: String,
)

data class CalendarEvent(
  val id: String,
  val title: String,
  val dateLabel: String,
  val timeRange: String,
  val category: String,
  val location: String,
  val membersSummary: String,
)

data class MaintenanceTask(
  val id: String,
  val title: String,
  val system: String,
  val dueLabel: String,
  val status: String,
  val assignedTo: String,
  val notes: String,
)

data class HouseholdNote(
  val id: String,
  val title: String,
  val dueLabel: String,
  val author: String,
  val completed: Boolean = false,
)

data class LibraryBook(
  val id: String,
  val title: String,
  val author: String,
  val readerName: String,
  val shelfLocation: String,
  val currentPage: Int,
  val totalPages: Int,
  val takeaway: String,
)

data class GrowthGoal(
  val id: String,
  val memberName: String,
  val title: String,
  val pillar: String,
  val loggedMinutes: Int,
  val targetMinutes: Int,
  val streakDays: Int,
)

data class RelationshipPerson(
  val id: String,
  val fullName: String,
  val roleOrTitle: String,
  val loveLanguage: String,
  val birthdayLabel: String,
  val daysSinceContact: Int,
  val overdueCheckIn: Boolean,
  val giftIdeas: String,
  val giftBudgetCents: Long,
  val notes: String,
)

data class RoleCharter(
  val id: String,
  val memberName: String,
  val rolesSummary: String,
  val mission: String,
)

data class PreBirthItem(
  val id: String,
  val phase: String,
  val title: String,
  val dueTarget: String,
  val completed: Boolean,
)

data class FamilyOSUiState(
  val householdName: String = "Vance Family Home",
  val activeMemberId: String = "mem_1",
  val members: List<FamilyMember> = SeedData.members,
  val recipes: List<Recipe> = SeedData.recipes,
  val plannedMeals: List<PlannedMeal> = SeedData.plannedMeals,
  val groceries: List<GroceryItem> = SeedData.groceries,
  val inventory: List<InventoryItem> = SeedData.inventory,
  val chores: List<ChoreTask> = SeedData.chores,
  val accounts: List<FinanceAccount> = SeedData.accounts,
  val bills: List<RecurringBill> = SeedData.bills,
  val homeBankJars: List<HomeBankJar> = SeedData.homeBankJars,
  val healthSchedules: List<HealthSchedule> = SeedData.healthSchedules,
  val medicineCabinet: List<MedicineCabinetItem> = SeedData.medicineCabinet,
  val calendarEvents: List<CalendarEvent> = SeedData.calendarEvents,
  val maintenanceTasks: List<MaintenanceTask> = SeedData.maintenanceTasks,
  val notes: List<HouseholdNote> = SeedData.notes,
  val books: List<LibraryBook> = SeedData.books,
  val growthGoals: List<GrowthGoal> = SeedData.growthGoals,
  val relationships: List<RelationshipPerson> = SeedData.relationships,
  val roleCharters: List<RoleCharter> = SeedData.roleCharters,
  val preBirthChecklist: List<PreBirthItem> = SeedData.preBirthChecklist,
)

fun formatCurrency(cents: Long): String {
  val negative = cents < 0
  val abs = kotlin.math.abs(cents)
  val dollars = abs / 100
  val rem = (abs % 100).toString().padStart(2, '0')
  return "${if (negative) "-" else ""}$$dollars.$rem"
}

object SeedData {
  val members = listOf(
    FamilyMember("mem_1", "Sarah", "Parent & Chef", listOf("Shellfish"), 185),
    FamilyMember("mem_2", "Mark", "Parent & Home Steward", emptyList(), 170),
    FamilyMember("mem_3", "Chloe", "Teen", listOf("Tree Nuts"), 145),
    FamilyMember("mem_4", "Leo", "Child", listOf("Peanuts"), 120),
  )

  val recipes = listOf(
    Recipe(
      id = "rec_1",
      title = "Lemon Herb Chicken with Roasted Veggies",
      description = "Seared chicken breast marinated in lemon, fresh rosemary, and garlic alongside tender asparagus and sweet bell peppers.",
      category = "Dinner",
      prepMinutes = 15,
      cookMinutes = 25,
      servings = 4,
      calories = 420,
      proteinGrams = 46,
      estimatedCostCents = 1650,
      imageRes = R.drawable.img_lemon_chicken,
      isFavorite = true,
      ingredients = listOf(
        "1.5 lbs Chicken Breasts",
        "2 Fresh Lemons (juiced & zested)",
        "2 tbsp Fresh Rosemary",
        "1 bunch Asparagus",
        "2 Bell Peppers, sliced",
        "3 tbsp Extra Virgin Olive Oil",
      ),
      instructions = listOf(
        "Pat chicken dry and season with salt, pepper, and oregano.",
        "Whisk olive oil, lemon juice, minced garlic, and rosemary.",
        "Sear chicken 6-7 min per side until golden (165F).",
        "Roast asparagus and peppers at 400F for 15 minutes and serve.",
      ),
    ),
    Recipe(
      id = "rec_2",
      title = "Classic Family Beef Bolognese",
      description = "Slow-simmered savory beef ragu with mirepoix aromatics, San Marzano tomatoes, and al dente rigatoni.",
      category = "Dinner",
      prepMinutes = 20,
      cookMinutes = 40,
      servings = 6,
      calories = 580,
      proteinGrams = 38,
      estimatedCostCents = 1950,
      imageRes = R.drawable.img_beef_bolognese,
      isFavorite = true,
      ingredients = listOf(
        "1.5 lbs Lean Ground Beef",
        "1 lb Rigatoni Pasta",
        "28 oz Crushed Tomatoes",
        "Onion, Carrot & Celery",
        "0.5 cup Grated Parmesan",
      ),
      instructions = listOf(
        "Saute diced onion, carrot, and celery in olive oil for 8 minutes.",
        "Brown ground beef thoroughly in Dutch oven.",
        "Simmer with crushed tomatoes and herbs for 30 minutes.",
        "Toss with al dente rigatoni and freshly grated parmesan.",
      ),
    ),
    Recipe(
      id = "rec_3",
      title = "Sheet-Pan Mediterranean Fajitas",
      description = "Colorful bell peppers, chicken strips, and red onions roasted with smoked paprika and cumin in 20 minutes.",
      category = "Quick & Easy",
      prepMinutes = 10,
      cookMinutes = 20,
      servings = 4,
      calories = 390,
      proteinGrams = 36,
      estimatedCostCents = 1450,
      imageRes = R.drawable.img_fajitas,
      isFavorite = false,
      ingredients = listOf(
        "1.2 lbs Chicken Breasts, sliced",
        "3 Tri-Color Bell Peppers",
        "1 Red Onion, sliced",
        "8 Warm Tortillas",
        "2 Fresh Limes",
      ),
      instructions = listOf(
        "Preheat oven to 425F and grease a rimmed sheet pan.",
        "Toss chicken and vegetables with olive oil, cumin, and smoked paprika.",
        "Bake 18-20 minutes and serve in warm tortillas with lime.",
      ),
    ),
    Recipe(
      id = "rec_4",
      title = "Fluffy Oatmeal Blueberry Pancakes",
      description = "Wholesome weekend breakfast stacked high with rolled oats, wild blueberries, and pure maple syrup.",
      category = "Breakfast",
      prepMinutes = 10,
      cookMinutes = 15,
      servings = 4,
      calories = 310,
      proteinGrams = 12,
      estimatedCostCents = 750,
      imageRes = R.drawable.img_pancakes,
      isFavorite = true,
      ingredients = listOf(
        "2 cups Rolled Oats",
        "1.25 cups Whole Milk",
        "2 Pasture-Raised Eggs",
        "1 cup Wild Blueberries",
        "4 tbsp Pure Maple Syrup",
      ),
      instructions = listOf(
        "Blend rolled oats for 30 seconds into coarse oat flour.",
        "Whisk with baking powder, cinnamon, milk, eggs, and melted butter.",
        "Cook on medium griddle with blueberries until golden on both sides.",
      ),
    ),
  )

  val plannedMeals = listOf(
    PlannedMeal("m1", "Today", "Breakfast", "Fluffy Oatmeal Blueberry Pancakes", "Sarah", "07:30", 4, "Served"),
    PlannedMeal("m2", "Today", "Lunch", "Leftover Herb Chicken Quesadillas", "Mark", "12:30", 3, "Ready"),
    PlannedMeal("m3", "Today", "Dinner", "Lemon Herb Chicken with Roasted Veggies", "Sarah", "18:45", 4, "Preparing"),
    PlannedMeal("m4", "Tomorrow", "Dinner", "Classic Family Beef Bolognese", "Mark", "19:00", 6, "Not Started"),
    PlannedMeal("m5", "In 2 Days", "Dinner", "Sheet-Pan Mediterranean Fajitas", "Sarah", "18:30", 4, "Not Started"),
  )

  val groceries = listOf(
    GroceryItem("g1", "Artisan Sourdough Bread", "Bakery", "1 loaf", 549, "Mark", "Out of Stock", false),
    GroceryItem("g2", "Salted Grass-Fed Butter", "Dairy", "2 packs", 998, "Sarah", "Out of Stock", false),
    GroceryItem("g3", "Whole Milk", "Dairy", "1 gallon", 399, "Sarah", "Low Stock", false),
    GroceryItem("g4", "Baby Spinach", "Produce", "1 bag", 349, "Mark", "Low Stock", false),
    GroceryItem("g5", "Parmesan Reggiano Wedge", "Dairy", "1 piece", 599, "Mark", "Meal Plan", false),
    GroceryItem("g6", "Lean Ground Beef (85/15)", "Meat", "1.5 lbs", 899, "Sarah", "Meal Plan", true),
  )

  val inventory = listOf(
    InventoryItem("i1", "Organic Chicken Breasts", "Refrigerator", "Bottom Chiller Drawer", 2.0, "lbs", 1.0, 2),
    InventoryItem("i2", "Baby Spinach", "Refrigerator", "Left Crisper Drawer", 1.0, "bag", 1.0, 1),
    InventoryItem("i3", "Pasture-Raised Eggs", "Refrigerator", "Top Glass Shelf", 8.0, "pcs", 6.0, 14),
    InventoryItem("i4", "Rigatoni Pasta", "Pantry", "Shelf 2 Dry Goods", 2.0, "boxes", 1.0, 180),
    InventoryItem("i5", "San Marzano Tomatoes", "Pantry", "Shelf 3 Canned Rack", 3.0, "cans", 2.0, 360),
    InventoryItem("i6", "Wild Atlantic Salmon", "Freezer", "Upper Basket", 4.0, "fillets", 2.0, 90),
  )

  val chores = listOf(
    ChoreTask("c1", "Unload dishwasher & wipe counters", "Kitchen", "Chloe", "Today 19:30", 20, false),
    ChoreTask("c2", "Sort soccer gear & muddy cleats", "Mudroom", "Leo", "Today 18:00", 15, false),
    ChoreTask("c3", "Take recycling & compost bins to curb", "Garage", "Mark", "Tonight 20:30", 15, false),
    ChoreTask("c4", "Reset study desk & reading nook", "Living Room", "Sarah", "Today 20:45", 10, true),
    ChoreTask("c5", "Fold clean towels & restock linen closet", "Laundry", "Chloe", "Tomorrow 17:00", 25, false),
  )

  val accounts = listOf(
    FinanceAccount("a1", "Household Joint Checking", "Summit Credit Union", "Checking", 684250, "Primary household account"),
    FinanceAccount("a2", "Family Emergency Reserve", "Ally Bank", "Emergency Fund", 2450000, "4.35% APY"),
    FinanceAccount("a3", "Travel & Gift Sinking Fund", "Ally Bank", "Savings", 412000, "4.20% APY"),
    FinanceAccount("a4", "Family Cashback Visa", "Chase", "Credit Card", 118400, "Due day 22 · Limit $12,000"),
  )

  val bills = listOf(
    RecurringBill("b1", "Home Mortgage", "Housing", 248000, 1, true, true),
    RecurringBill("b2", "City Electric & Gas", "Utilities", 18450, 15, true, false),
    RecurringBill("b3", "Fiber Home Internet", "Utilities", 7999, 18, true, false),
    RecurringBill("b4", "Youth Soccer League Fee", "Kids", 9500, 20, false, false),
    RecurringBill("b5", "Family Health Insurance", "Insurance", 42000, 5, true, true),
  )

  val homeBankJars = listOf(
    HomeBankJar("j1", "Chloe", "Save", 14500),
    HomeBankJar("j2", "Chloe", "Spend", 3850),
    HomeBankJar("j3", "Chloe", "Give", 2400),
    HomeBankJar("j4", "Leo", "Save", 6200),
    HomeBankJar("j5", "Leo", "Spend", 1900),
    HomeBankJar("j6", "Leo", "Give", 1450),
  )

  val healthSchedules = listOf(
    HealthSchedule("h1", "Sarah", "Vitamin D3 + K2", "Supplement", "2000 IU softgel", "08:00", "Taken"),
    HealthSchedule("h2", "Mark", "Omega-3 Fish Oil", "Supplement", "1000 mg with breakfast", "08:00", "Pending"),
    HealthSchedule("h3", "Chloe", "Daily Antihistamine", "Medication", "10 mg tablet", "07:30", "Pending"),
    HealthSchedule("h4", "Leo", "Children's Multivitamin", "Supplement", "1 chewable", "08:15", "Pending"),
  )

  val medicineCabinet = listOf(
    MedicineCabinetItem("mc1", "Children's Ibuprofen", 2, "bottles", 1, "2027-08", "Hallway High Cabinet", "Ages 2-11 weight-based syringe"),
    MedicineCabinetItem("mc2", "Epinephrine Auto-Injector", 2, "pens", 2, "2027-02", "Kitchen Emergency Shelf", "Peanut allergy emergency protocol for Leo"),
    MedicineCabinetItem("mc3", "Saline Nasal Spray", 1, "bottle", 2, "2027-04", "Master Bath Cabinet", "Gentle congestion relief"),
  )

  val calendarEvents = listOf(
    CalendarEvent("e1", "Family Dinner & Weekly Check-In", "Today", "18:30-19:30", "Family", "Dining Room", "Sarah, Mark, Chloe, Leo"),
    CalendarEvent("e2", "Chloe's Dentist Appointment", "Tomorrow", "15:30-16:30", "Appointment", "Oakridge Family Dental", "Sarah, Chloe"),
    CalendarEvent("e3", "Leo's Soccer Practice", "In 2 Days", "16:00-17:30", "Family", "Westfield Park Field 3", "Mark, Leo"),
    CalendarEvent("e4", "HVAC Seasonal Inspection Window", "In 3 Days", "10:00-11:30", "Reminder", "Apex Comfort HVAC", "Mark"),
  )

  val maintenanceTasks = listOf(
    MaintenanceTask("mt1", "Test & Clean Sump Pump", "Plumbing", "2 days overdue", "Overdue", "Sarah", "Pour water to verify float switch."),
    MaintenanceTask("mt2", "Change HVAC Air Filter", "HVAC", "Due today", "Due Soon", "Sarah", "Replace 20x25x1 MERV-11 filter."),
    MaintenanceTask("mt3", "Test Smoke & CO Detectors", "Safety", "Tomorrow", "Due Soon", "Mark", "Check hallway, kitchen, and basement alarms."),
    MaintenanceTask("mt4", "Inspect & Clean Gutters", "Roof & Gutters", "In 4 days", "Scheduled", "Mark", "Clear leaves and verify downspouts."),
  )

  val notes = listOf(
    HouseholdNote("n1", "Change HVAC air filters (spares on top garage shelf)", "By Friday", "Sarah", false),
    HouseholdNote("n2", "Wash Leo's soccer jersey before Saturday game", "Tonight", "Mark", false),
    HouseholdNote("n3", "Confirm charcoal & salad greens for Sunday BBQ", "Sunday 3 PM", "Sarah", false),
  )

  val books = listOf(
    LibraryBook("bk1", "Atomic Habits", "James Clear", "Sarah", "Study Room Walnut Shelf", 215, 320, "Small 1% daily systems compound into lasting family rhythms."),
    LibraryBook("bk2", "Python for Teen Robotics", "Dr. Elena Vance", "Chloe", "Maker Studio Cubby", 148, 240, "PID loops and clean state machines keep autonomous bots steady."),
    LibraryBook("bk3", "The Wild Robot", "Peter Brown", "Leo", "Reading Nook Basket", 164, 288, "Kindness and curiosity help Roz unite the island animals."),
    LibraryBook("bk4", "Deep Work", "Cal Newport", "Mark", "Study Room Reference", 296, 296, "Protect distraction-free 45-minute focus blocks with clear shutdown rituals."),
  )

  val growthGoals = listOf(
    GrowthGoal("gg1", "Sarah", "Mindful Family Leadership Reading", "Family Leadership", 135, 175, 9),
    GrowthGoal("gg2", "Mark", "Distributed Systems & Deep Work", "Career Skills", 115, 150, 6),
    GrowthGoal("gg3", "Chloe", "Autonomous Robotics Python Labs", "Academic Mastery", 155, 180, 7),
    GrowthGoal("gg4", "Leo", "Chapter Book Adventure Club", "Reading Habit", 120, 140, 11),
  )

  val relationships = listOf(
    RelationshipPerson("r1", "Grandma Eleanor Vance", "Maternal Grandmother", "Quality Time", "In 5 days", 11, true, "Hardcover photo album & Earl Grey tea", 12000, "Ask for sourdough starter recipe on Sunday call."),
    RelationshipPerson("r2", "Priya Nair", "Close Friend & Soccer Carpool", "Acts of Service", "Next month", 17, true, "Artisan olive oil or sourdough loaf", 4500, "Invite Priya's family to Sunday BBQ."),
    RelationshipPerson("r3", "Grandpa Robert Vance", "Maternal Grandfather", "Acts of Service", "In 3 months", 4, false, "Classic jazz vinyl & woodworking kit", 10000, "Helping Leo build a cedar birdhouse next visit."),
  )

  val roleCharters = listOf(
    RoleCharter("rc1", "Sarah", "Culinary Lead · Health Coordinator · School Calendar", "Keep our kitchen nourishing, calm, and prepared for busy school weeks."),
    RoleCharter("rc2", "Mark", "Home Systems Steward · Finance Lead · Athletics Coach", "Maintain reliable home systems, clear cash flow, and active weekends."),
    RoleCharter("rc3", "Chloe", "Evening Kitchen Reset Partner · Study Mentor", "Model ownership, kindness, and steady study discipline."),
    RoleCharter("rc4", "Leo", "Table Setter · Mudroom Captain · Reading Nook Keeper", "Practice responsibility with joy and help care for shared rooms."),
  )

  val preBirthChecklist = listOf(
    PreBirthItem("pb1", "Medical & Safety", "Confirm pediatric clinic & emergency contacts card", "Completed", true),
    PreBirthItem("pb2", "Nursery & Home", "Verify smoke/CO detectors & crib safety clearances", "Completed", true),
    PreBirthItem("pb3", "Meal Readiness", "Stock 10 freezer meals & restock pantry essentials", "Week 36", false),
    PreBirthItem("pb4", "Finance & Admin", "Review family insurance & emergency reserve target", "Week 34", false),
  )
}
