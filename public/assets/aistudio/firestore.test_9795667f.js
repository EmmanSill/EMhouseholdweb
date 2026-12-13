const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_user_001";
const BOB_UID = "bob_user_002";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated user: cannot read or write any user profile or subcollections", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const pastTime = new Date(Date.now() - 2000);

  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .set({
        userId: ALICE_UID,
        displayName: "Unauthorized",
        email: "unauth@example.com",
        createdAt: pastTime,
        updatedAt: pastTime,
      })
  );
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("wishlistItems")
      .get()
  );
});

test("UserAccount: owner create, partial update, cross-user denial, and immutable field protection", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice & Partner",
      email: "alice@example.com",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Partial update preserving createdAt and userId, including summary mode/household fields
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .update({
        displayName: "Alice & Alex",
        accountType: "WORKING",
        ownerAge: 28,
        householdType: "COUPLE",
        householdName: "Alice & Alex Household",
        updatedAt: new Date(Date.now() - 1000),
      })
  );

  // Cross-user PII get/list/update/delete denied for regular user Bob
  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("users").get());
  await assertFails(
    bobDb
      .collection("users")
      .doc(ALICE_UID)
      .update({ displayName: "Hijacked", updatedAt: new Date(Date.now() - 500) })
  );

  // Verified App Owner (emmanuelsillah19@gmail.com) can list & read registered users directory
  const ownerDb = testEnv
    .authenticatedContext("owner_admin_uid", {
      email: "emmanuelsillah19@gmail.com",
      email_verified: true,
    })
    .firestore();
  await assertSucceeds(ownerDb.collection("users").get());
  await assertSucceeds(ownerDb.collection("users").doc(ALICE_UID).get());

  // Unverified owner email cannot list other users
  const unverifiedOwnerDb = testEnv
    .authenticatedContext("unverified_owner_uid", {
      email: "emmanuelsillah19@gmail.com",
      email_verified: false,
    })
    .firestore();
  await assertFails(unverifiedOwnerDb.collection("users").doc(ALICE_UID).get());

  // Tampered future timestamp rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .update({
        displayName: "Future Update",
        updatedAt: new Date(Date.now() + 60000),
      })
  );

  // Ghost field injection rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .update({
        isAdmin: true,
        updatedAt: new Date(Date.now() - 500),
      })
  );
});

test("FinancialProfileDoc: owner create & update at profiles/main only", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .set({
        userId: ALICE_UID,
        monthlySalary: 4800.0,
        existingSavings: 3500.0,
        targetEmergencyMonths: 3,
        unplannedBufferPercent: 8.0,
        discretionaryBudgetCap: 450.0,
        currencySymbol: "$",
        partner1Name: "Partner 1",
        partner1IsVariable: false,
        partner1MinIncome: 3000.0,
        partner1ExpectedIncome: 3000.0,
        partner2Name: "Partner 2",
        partner2IsVariable: true,
        partner2MinIncome: 1800.0,
        partner2ExpectedIncome: 2450.0,
        accountType: "WORKING",
        ownerAge: 28,
        parentSupportEnabled: false,
        parentSupporterName: "Parent / Guardian",
        parentMonthlySupport: 0.0,
        onboardingCompleted: true,
        createdAt: created,
        updatedAt: created,
      })
  );

  // Wrong document ID rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("secondary")
      .set({
        userId: ALICE_UID,
        monthlySalary: 4800.0,
        existingSavings: 3500.0,
        targetEmergencyMonths: 3,
        unplannedBufferPercent: 8.0,
        discretionaryBudgetCap: 450.0,
        currencySymbol: "$",
        partner1Name: "Partner 1",
        partner1IsVariable: false,
        partner1MinIncome: 3000.0,
        partner1ExpectedIncome: 3000.0,
        partner2Name: "Partner 2",
        partner2IsVariable: true,
        partner2MinIncome: 1800.0,
        partner2ExpectedIncome: 2450.0,
        accountType: "WORKING",
        ownerAge: 28,
        parentSupportEnabled: false,
        parentSupporterName: "Parent / Guardian",
        parentMonthlySupport: 0.0,
        onboardingCompleted: true,
        createdAt: created,
        updatedAt: created,
      })
  );

  // Valid partial update to Student Savings-Only (Age 16) + Parent Support
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .update({
        existingSavings: 4100.0,
        accountType: "STUDENT_SAVINGS",
        ownerAge: 16,
        parentSupportEnabled: true,
        parentSupporterName: "Mom & Dad",
        parentMonthlySupport: 150.0,
        updatedAt: new Date(Date.now() - 1000),
      })
  );

  // Underage Student (< 13) rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .update({
        ownerAge: 10,
        updatedAt: new Date(Date.now() - 500),
      })
  );

  // Invalid accountType enum rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .update({
        accountType: "UNKNOWN_MODE",
        updatedAt: new Date(Date.now() - 500),
      })
  );

  // Valid Household Structure, Non-Working Adult & Creator Metadata update
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .update({
        accountType: "WORKING",
        householdType: "SINGLE_PARENT",
        householdName: "Lin Family",
        partner1IsWorking: true,
        partner2IsWorking: false,
        creatorUid: ALICE_UID,
        creatorEmail: "alice@example.com",
        updatedAt: new Date(Date.now() - 400),
      })
  );

  // Invalid householdType rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .update({
        householdType: "MULTI_HOUSEHOLD",
        updatedAt: new Date(Date.now() - 300),
      })
  );

  // Oversized creatorUid (>128 chars) rejected
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("profiles")
      .doc("main")
      .update({
        creatorUid: "x".repeat(140),
        updatedAt: new Date(Date.now() - 250),
      })
  );
});

test("Financial subcollections: owner CRUD, list queries, and cross-user isolation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const aliceRef = aliceDb.collection("users").doc(ALICE_UID);

  // CoupleMilestone
  await assertSucceeds(
    aliceRef.collection("milestones").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      title: "Family Car",
      milestoneType: "CAR",
      targetAmount: 14000.0,
      savedAmount: 3200.0,
      monthlyContribution: 350.0,
      annualReturnPercent: 4.0,
      targetDateMillis: Date.now() + 86400000,
      priority: "MUST_HAVE",
      notes: "Hybrid SUV",
      visionImageUri: "file:///data/user/0/app/files/milestone_vision_1.png",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertFails(
    aliceRef.collection("milestones").doc("item_1").update({
      visionImageUri: "u".repeat(1100),
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // RecurringExpense (Joint & Personal)
  await assertSucceeds(
    aliceRef.collection("expenses").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      title: "Rent",
      amount: 1450.0,
      category: "Housing",
      dueDayOfMonth: 1,
      autoPay: true,
      paidThisMonth: true,
      ownershipScope: "JOINT",
      ownerLabel: "Shared",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceRef.collection("expenses").doc("item_2").set({
      userId: ALICE_UID,
      localId: 2,
      title: "Phone Plan",
      amount: 45.0,
      category: "Utilities",
      dueDayOfMonth: 10,
      autoPay: true,
      paidThisMonth: false,
      ownershipScope: "PERSONAL",
      ownerLabel: "Alice",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Invalid ownershipScope rejected
  await assertFails(
    aliceRef.collection("expenses").doc("item_bad_scope").set({
      userId: ALICE_UID,
      localId: 99,
      title: "Bad Scope",
      amount: 20.0,
      category: "Other",
      dueDayOfMonth: 5,
      autoPay: false,
      paidThisMonth: false,
      ownershipScope: "SHARED_ALL",
      ownerLabel: "Shared",
      createdAt: created,
      updatedAt: created,
    })
  );

  // CreditCard
  await assertSucceeds(
    aliceRef.collection("creditCards").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      cardName: "Visa",
      currentBalance: 1200.0,
      minimumPayment: 50.0,
      plannedMonthlyPayment: 300.0,
      aprPercent: 22.0,
      dueDayOfMonth: 15,
      createdAt: created,
      updatedAt: created,
    })
  );

  // WishlistItem (with optional purchasedDateMillis omitted)
  await assertSucceeds(
    aliceRef.collection("wishlistItems").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      title: "Espresso Machine",
      price: 450.0,
      linkUrl: "https://example.com/espresso",
      photoUri: "",
      priority: "MUST_HAVE",
      targetDateMillis: Date.now() + 86400000,
      category: "Home",
      savingsGoal: true,
      purchased: false,
      notes: "Morning coffee",
      createdAtMillis: Date.now() - 1000,
      createdAt: created,
      updatedAt: created,
    })
  );

  // GoalInstallment
  await assertSucceeds(
    aliceRef.collection("installments").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      wishlistItemId: 1,
      monthIndex: 0,
      monthLabel: "Month 1",
      installmentAmount: 150.0,
      paid: false,
      createdAt: created,
      updatedAt: created,
    })
  );

  // ScheduledReminder
  await assertSucceeds(
    aliceRef.collection("reminders").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      title: "Payday Check",
      reminderType: "INCOME_CHECK",
      amount: 4800.0,
      dayOfMonth: 1,
      targetAccountNotes: "Checking account",
      completedThisMonth: false,
      enabled: true,
      createdAt: created,
      updatedAt: created,
    })
  );

  // MonthlyCheckIn
  await assertSucceeds(
    aliceRef.collection("checkIns").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      monthYearLabel: "Nov 2026",
      timestampMillis: Date.now() - 1000,
      plannedCombinedIncome: 4800.0,
      actualPartner1Income: 3000.0,
      actualPartner2Income: 2400.0,
      actualCombinedIncome: 5400.0,
      incomeWasConsistent: true,
      plannedSavingsBalance: 3500.0,
      actualVerifiedBankBalance: 3800.0,
      balanceVariance: 300.0,
      linkedTransferAmount: 1380.0,
      reviewNotes: "Verified",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Owner list queries succeed
  await assertSucceeds(aliceRef.collection("milestones").get());
  await assertSucceeds(aliceRef.collection("wishlistItems").get());

  // Cross-user list and write denied
  const bobRefToAlice = bobDb.collection("users").doc(ALICE_UID);
  await assertFails(bobRefToAlice.collection("milestones").get());
  await assertFails(bobRefToAlice.collection("wishlistItems").doc("item_1").delete());

  // Invalid enum rejected
  await assertFails(
    aliceRef.collection("reminders").doc("item_bad").set({
      userId: ALICE_UID,
      localId: 2,
      title: "Bad Enum",
      reminderType: "UNKNOWN_TYPE",
      amount: 10.0,
      dayOfMonth: 1,
      targetAccountNotes: "",
      completedThisMonth: false,
      enabled: true,
      createdAt: created,
      updatedAt: created,
    })
  );

  // HouseholdMember: Non-working child + Working spouse + validation rejections + cross-user denial
  await assertSucceeds(
    aliceRef.collection("householdMembers").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      name: "Leo",
      role: "CHILD",
      age: 9,
      working: false,
      monthlyIncome: 0.0,
      monthlyAllowance: 40.0,
      notes: "Elementary school",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceRef.collection("householdMembers").doc("item_2").set({
      userId: ALICE_UID,
      localId: 2,
      name: "Sam",
      role: "SPOUSE",
      age: 33,
      working: true,
      monthlyIncome: 2200.0,
      monthlyAllowance: 0.0,
      notes: "Part-time teacher",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Update member working status cleanly
  await assertSucceeds(
    aliceRef.collection("householdMembers").doc("item_2").update({
      working: false,
      monthlyIncome: 0.0,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Invalid role rejected
  await assertFails(
    aliceRef.collection("householdMembers").doc("item_bad_role").set({
      userId: ALICE_UID,
      localId: 3,
      name: "Guest",
      role: "NEIGHBOR",
      age: 30,
      working: false,
      monthlyIncome: 0.0,
      monthlyAllowance: 0.0,
      notes: "",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Negative income rejected
  await assertFails(
    aliceRef.collection("householdMembers").doc("item_bad_income").set({
      userId: ALICE_UID,
      localId: 4,
      name: "Negative",
      role: "PARENT",
      age: 62,
      working: true,
      monthlyIncome: -100.0,
      monthlyAllowance: 0.0,
      notes: "",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Cross-user read & delete denied on householdMembers
  await assertFails(bobRefToAlice.collection("householdMembers").get());
  await assertFails(bobRefToAlice.collection("householdMembers").doc("item_1").delete());

  // Cross-user delete denied on user root doc & profiles/main
  await assertFails(bobRefToAlice.delete());
  await assertFails(bobRefToAlice.collection("profiles").doc("main").delete());

  // Owner Reset All Data / Account Deletion cleanup across ledgers succeeds
  await assertSucceeds(aliceRef.collection("milestones").doc("item_1").delete());
  await assertSucceeds(aliceRef.collection("expenses").doc("item_1").delete());
  await assertSucceeds(aliceRef.collection("householdMembers").doc("item_1").delete());
  await assertSucceeds(aliceRef.delete());
});

// ═══════════════════════════════════════════════════════════════════════════
// Home Bank System Security Rules Tests (/households/{householdId}/**)
// ═══════════════════════════════════════════════════════════════════════════

const CAROL_UID = "carol_outsider_003";
const HOUSEHOLD_ID = "hh_alice_bob_001";

async function seedHousehold(aliceDb, created) {
  await assertSucceeds(
    aliceDb
      .collection("households")
      .doc(HOUSEHOLD_ID)
      .set({
        ownerUid: ALICE_UID,
        name: "Alice & Bob Home Bank",
        memberUids: [ALICE_UID, BOB_UID],
        adminUids: [ALICE_UID],
        createdAt: created,
        updatedAt: created,
      })
  );
}

test("HomeBank: unauthenticated users denied on households and all Home Bank subcollections", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const created = new Date(Date.now() - 5000);

  await seedHousehold(aliceDb, created);

  const hhRef = unauthDb.collection("households").doc(HOUSEHOLD_ID);
  await assertFails(hhRef.get());
  await assertFails(hhRef.collection("homeBankAccounts").get());
  await assertFails(hhRef.collection("homeBankTransferRequests").get());
  await assertFails(hhRef.collection("homeBankTransactions").get());
  await assertFails(hhRef.collection("homeBankRules").get());
  await assertFails(hhRef.collection("deviceTokens").get());
  await assertFails(
    hhRef.collection("homeBankAccounts").doc("acc_unauth").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: ALICE_UID,
      name: "Hacked Pot",
      accountType: "SPEND_JAR",
      balanceCents: 10000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID],
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("HomeBank: household creation, admin updates, and outsider isolation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await seedHousehold(aliceDb, created);

  // Member Bob can read household doc and list his households
  await assertSucceeds(bobDb.collection("households").doc(HOUSEHOLD_ID).get());
  await assertSucceeds(
    bobDb
      .collection("households")
      .where("memberUids", "array-contains", BOB_UID)
      .get()
  );

  // Non-admin member Bob cannot update household adminUids or delete household
  await assertFails(
    bobDb
      .collection("households")
      .doc(HOUSEHOLD_ID)
      .update({
        adminUids: [ALICE_UID, BOB_UID],
        updatedAt: new Date(Date.now() - 1000),
      })
  );
  await assertFails(bobDb.collection("households").doc(HOUSEHOLD_ID).delete());

  // Outsider Carol cannot read or write household
  await assertFails(carolDb.collection("households").doc(HOUSEHOLD_ID).get());

  // Admin Alice can update household name and promote Bob to admin
  await assertSucceeds(
    aliceDb
      .collection("households")
      .doc(HOUSEHOLD_ID)
      .update({
        name: "Updated Family Vault",
        memberUids: [ALICE_UID, BOB_UID],
        adminUids: [ALICE_UID, BOB_UID],
        updatedAt: new Date(Date.now() - 1000),
      })
  );
});

test("HomeBankAccounts: admin CRUD, unlocked member hold/balance updates, locked jar protection, and negative balance rules", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await seedHousehold(aliceDb, created);

  const aliceAccounts = aliceDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankAccounts");
  const bobAccounts = bobDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankAccounts");
  const carolAccounts = carolDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankAccounts");

  // Admin creates Treasury, Bob's Spend Jar, Bob's Locked Save Jar, and a Loan Account (negative balance allowed)
  await assertSucceeds(
    aliceAccounts.doc("acc_treasury").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: ALICE_UID,
      name: "Family Backing Pot",
      accountType: "TREASURY_BACKING",
      balanceCents: 100000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceAccounts.doc("acc_bob_spend").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: BOB_UID,
      name: "Bob Spend Jar",
      accountType: "SPEND_JAR",
      balanceCents: 15000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceAccounts.doc("acc_bob_save_locked").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: BOB_UID,
      name: "Bob Locked Save Jar",
      accountType: "SAVE_JAR",
      balanceCents: 20000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.01,
      isLocked: true,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceAccounts.doc("acc_bob_loan").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: BOB_UID,
      name: "Laptop Loan",
      accountType: "LOAN_ACCOUNT",
      balanceCents: -25000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Negative balance rejected for non-loan SPEND_JAR
  await assertFails(
    aliceAccounts.doc("acc_neg_spend").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: BOB_UID,
      name: "Bad Spend",
      accountType: "SPEND_JAR",
      balanceCents: -500,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Non-admin member Bob cannot create new accounts directly
  await assertFails(
    bobAccounts.doc("acc_bob_hack").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: BOB_UID,
      name: "Self Minted Jar",
      accountType: "SPEND_JAR",
      balanceCents: 999999,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Member Bob can query accounts via Kotlin-aligned array-contains filter
  await assertSucceeds(
    bobAccounts.where("memberUids", "array-contains", BOB_UID).get()
  );

  // Member Bob can update pendingHoldCents & balanceCents on unlocked jar (matching updateHomeBankAccountBalanceAndHold)
  await assertSucceeds(
    bobAccounts.doc("acc_bob_spend").update({
      balanceCents: 15000,
      pendingHoldCents: 3000,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Member Bob CANNOT modify name or unlock a locked jar
  await assertFails(
    bobAccounts.doc("acc_bob_save_locked").update({
      balanceCents: 10000,
      pendingHoldCents: 5000,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    bobAccounts.doc("acc_bob_save_locked").update({
      isLocked: false,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Outsider Carol denied read and write
  await assertFails(carolAccounts.doc("acc_bob_spend").get());
  await assertFails(
    carolAccounts.where("memberUids", "array-contains", CAROL_UID).get()
  );
});

test("HomeBankTransferRequests: two-phase workflow, target/admin settlement, initiator cancel, and query alignment", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await seedHousehold(aliceDb, created);

  const aliceAccounts = aliceDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankAccounts");

  await assertSucceeds(
    aliceAccounts.doc("acc_alice_spend").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: ALICE_UID,
      name: "Alice Spend",
      accountType: "SPEND_JAR",
      balanceCents: 30000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    aliceAccounts.doc("acc_bob_spend").set({
      householdId: HOUSEHOLD_ID,
      ownerMemberId: BOB_UID,
      name: "Bob Spend",
      accountType: "SPEND_JAR",
      balanceCents: 12000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  const aliceReqs = aliceDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankTransferRequests");
  const bobReqs = bobDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankTransferRequests");
  const carolReqs = carolDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankTransferRequests");

  // Bob creates a WITHDRAWAL request from his own jar in PENDING_REAL_ACTION
  await assertSucceeds(
    bobReqs.doc("req_bob_wd_1").set({
      householdId: HOUSEHOLD_ID,
      type: "WITHDRAWAL",
      fromAccountId: "acc_bob_spend",
      initiatorMemberId: BOB_UID,
      targetMemberIds: [ALICE_UID],
      amountCents: 4000,
      payoutMethod: "CASH",
      note: "Lunch money",
      status: "PENDING_REAL_ACTION",
      createdAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Bob CANNOT create a request pulling from Alice's jar
  await assertFails(
    bobReqs.doc("req_bob_steal").set({
      householdId: HOUSEHOLD_ID,
      type: "WITHDRAWAL",
      fromAccountId: "acc_alice_spend",
      initiatorMemberId: BOB_UID,
      targetMemberIds: [ALICE_UID],
      amountCents: 4000,
      payoutMethod: "CASH",
      note: "Unauthorized pull",
      status: "PENDING_REAL_ACTION",
      createdAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Cannot create directly in SETTLED status (must start at PENDING_REAL_ACTION)
  await assertFails(
    bobReqs.doc("req_bob_skip").set({
      householdId: HOUSEHOLD_ID,
      type: "WITHDRAWAL",
      fromAccountId: "acc_bob_spend",
      initiatorMemberId: BOB_UID,
      targetMemberIds: [ALICE_UID],
      amountCents: 1000,
      payoutMethod: "CASH",
      note: "Skip phase 1",
      status: "SETTLED",
      createdAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Kotlin-aligned snapshot listener query (memberUids array-contains + status == PENDING_REAL_ACTION)
  await assertSucceeds(
    aliceReqs
      .where("memberUids", "array-contains", ALICE_UID)
      .where("status", "==", "PENDING_REAL_ACTION")
      .get()
  );

  // Non-target initiator Bob CANNOT self-settle his own withdrawal
  await assertFails(
    bobReqs.doc("req_bob_wd_1").update({
      status: "SETTLED",
      settledAt: Date.now(),
      settledByMemberId: BOB_UID,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Target/Admin Alice marks paid then settles cleanly
  await assertSucceeds(
    aliceReqs.doc("req_bob_wd_1").update({
      status: "MARKED_PAID",
      settledByMemberId: ALICE_UID,
      updatedAt: new Date(Date.now() - 800),
    })
  );
  await assertSucceeds(
    aliceReqs.doc("req_bob_wd_1").update({
      status: "SETTLED",
      settledAt: Date.now(),
      settledByMemberId: ALICE_UID,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Settled request is finalized and cannot be updated again; non-admin cannot delete, while Household Admin can purge on reset
  await assertFails(
    aliceReqs.doc("req_bob_wd_1").update({
      status: "CANCELLED",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(bobReqs.doc("req_bob_wd_1").delete());
  await assertSucceeds(aliceReqs.doc("req_bob_wd_1").delete());

  // Initiator Bob CAN cancel his own open request
  await assertSucceeds(
    bobReqs.doc("req_bob_cancel").set({
      householdId: HOUSEHOLD_ID,
      type: "WITHDRAWAL",
      fromAccountId: "acc_bob_spend",
      initiatorMemberId: BOB_UID,
      targetMemberIds: [ALICE_UID],
      amountCents: 1500,
      payoutMethod: "BANK_TRANSFER",
      note: "Cancel test",
      status: "PENDING_REAL_ACTION",
      createdAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    bobReqs.doc("req_bob_cancel").update({
      status: "CANCELLED",
      settledAt: Date.now(),
      settledByMemberId: BOB_UID,
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Outsider Carol denied
  await assertFails(carolReqs.doc("req_bob_wd_1").get());
});

test("HomeBankTransactions: strictly append-only immutable double-entry ledger", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await seedHousehold(aliceDb, created);

  const aliceTxs = aliceDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankTransactions");
  const bobTxs = bobDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankTransactions");
  const carolTxs = carolDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankTransactions");

  // Household member appends immutable ledger entry
  await assertSucceeds(
    aliceTxs.doc("tx_ledger_001").set({
      householdId: HOUSEHOLD_ID,
      requestId: "req_bob_wd_1",
      accountId: "acc_bob_spend",
      counterpartyAccountId: "acc_treasury",
      amountCents: 4000,
      direction: "DEBIT",
      category: "WITHDRAWAL",
      note: "Cash payout settled",
      timestampMillis: Date.now(),
      approvedByMemberId: ALICE_UID,
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
    })
  );

  // Zero-amount or invalid category rejected
  await assertFails(
    aliceTxs.doc("tx_bad_zero").set({
      householdId: HOUSEHOLD_ID,
      accountId: "acc_bob_spend",
      amountCents: 0,
      direction: "DEBIT",
      category: "WITHDRAWAL",
      note: "Zero amount",
      timestampMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
    })
  );

  // Member Bob can read and list transactions via memberUids filter
  await assertSucceeds(bobTxs.doc("tx_ledger_001").get());
  await assertSucceeds(
    bobTxs.where("memberUids", "array-contains", BOB_UID).get()
  );

  // Immutability enforced on updates (even Admin cannot edit), non-admin cannot delete, while Admin can purge on Household Reset
  await assertFails(
    aliceTxs.doc("tx_ledger_001").update({
      amountCents: 100,
      note: "Tampered history",
    })
  );
  await assertFails(bobTxs.doc("tx_ledger_001").delete());
  await assertSucceeds(aliceTxs.doc("tx_ledger_001").delete());

  // Outsider Carol denied
  await assertFails(carolTxs.doc("tx_ledger_001").get());
});

test("HomeBankRules & DeviceTokens: admin-only rules management and owner-scoped FCM tokens", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);

  await seedHousehold(aliceDb, created);

  const aliceRules = aliceDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankRules");
  const bobRules = bobDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("homeBankRules");

  // Admin Alice creates household allowance & Save-jar interest rule
  await assertSucceeds(
    aliceRules.doc("rule_default").set({
      householdId: HOUSEHOLD_ID,
      allowanceAmountCents: 2000,
      allowanceFrequency: "WEEKLY",
      allowanceDayOfMonth: 1,
      spendSplitPercent: 70,
      saveSplitPercent: 20,
      giveSplitPercent: 10,
      saveInterestRateMonthly: 0.01,
      saveInterestBalanceCapCents: 50000,
      adultAutonomousSpendLimitCents: 20000,
      isEnabled: true,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Member Bob can read rules, but CANNOT create, update, or delete rules
  await assertSucceeds(bobRules.doc("rule_default").get());
  await assertSucceeds(
    bobRules.where("memberUids", "array-contains", BOB_UID).get()
  );
  await assertFails(
    bobRules.doc("rule_default").update({
      allowanceAmountCents: 999999,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(bobRules.doc("rule_default").delete());

  // Invalid interest rate (> 1.0) rejected even for admin
  await assertFails(
    aliceRules.doc("rule_bad_rate").set({
      householdId: HOUSEHOLD_ID,
      allowanceAmountCents: 2000,
      allowanceFrequency: "WEEKLY",
      allowanceDayOfMonth: 1,
      spendSplitPercent: 70,
      saveSplitPercent: 20,
      giveSplitPercent: 10,
      saveInterestRateMonthly: 2.5,
      saveInterestBalanceCapCents: 50000,
      adultAutonomousSpendLimitCents: 20000,
      isEnabled: true,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // DeviceTokens: Bob registers & refreshes his own SHA-256 keyed FCM token
  const bobTokens = bobDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("deviceTokens");
  const aliceTokens = aliceDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("deviceTokens");
  const carolTokens = carolDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("deviceTokens");

  const tokenDocId = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
  await assertSucceeds(
    bobTokens.doc(tokenDocId).set({
      token: "fcm_raw_token_bob_device_xyz123",
      registeredUserId: BOB_UID,
      memberId: BOB_UID,
      householdId: HOUSEHOLD_ID,
      platform: "ANDROID",
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    bobTokens.doc(tokenDocId).update({
      token: "fcm_raw_token_bob_device_refreshed",
      memberId: BOB_UID,
      platform: "ANDROID",
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Alice cannot hijack Bob's device token via update, though admin can delete stale tokens
  await assertFails(
    aliceTokens.doc(tokenDocId).update({
      token: "fcm_hijacked",
      memberId: ALICE_UID,
      platform: "ANDROID",
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID],
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertSucceeds(aliceTokens.doc(tokenDocId).delete());

  // Outsider Carol cannot read or register tokens in this household
  await assertFails(
    carolTokens.doc("carol_tok_12345").set({
      token: "fcm_carol",
      registeredUserId: CAROL_UID,
      memberId: CAROL_UID,
      householdId: HOUSEHOLD_ID,
      platform: "ANDROID",
      updatedAtMillis: Date.now(),
      memberUids: [CAROL_UID],
      createdAt: created,
      updatedAt: created,
    })
  );
});

// ═══════════════════════════════════════════════════════════════════════════
// Real-World Money Locations & Extended CreditCard Rules Tests
// ═══════════════════════════════════════════════════════════════════════════

test("MoneyLocations & Extended CreditCards: owner CRUD, validation, cross-user isolation, and immutability", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const created = new Date(Date.now() - 5000);

  const aliceRef = aliceDb.collection("users").doc(ALICE_UID);
  const bobRefToAlice = bobDb.collection("users").doc(ALICE_UID);

  // Extended CreditCard with creditLimit, last4Digits, and ownerLabel
  await assertSucceeds(
    aliceRef.collection("creditCards").doc("item_ext_1").set({
      userId: ALICE_UID,
      localId: 10,
      cardName: "Sapphire Visa",
      currentBalance: 1200.0,
      minimumPayment: 45.0,
      plannedMonthlyPayment: 300.0,
      aprPercent: 21.9,
      dueDayOfMonth: 15,
      creditLimit: 5000.0,
      last4Digits: "4242",
      ownerLabel: "Shared Household",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Negative creditLimit rejected
  await assertFails(
    aliceRef.collection("creditCards").doc("item_ext_bad").set({
      userId: ALICE_UID,
      localId: 11,
      cardName: "Bad Limit Card",
      currentBalance: 100.0,
      minimumPayment: 25.0,
      plannedMonthlyPayment: 50.0,
      aprPercent: 20.0,
      dueDayOfMonth: 10,
      creditLimit: -500.0,
      last4Digits: "1234",
      ownerLabel: "Shared Household",
      createdAt: created,
      updatedAt: created,
    })
  );

  // MoneyLocation: Bank Checking create
  await assertSucceeds(
    aliceRef.collection("moneyLocations").doc("loc_bank_1").set({
      userId: ALICE_UID,
      locationId: "loc_bank_1",
      name: "Chase Joint Checking",
      type: "BANK_CHECKING",
      institutionName: "Chase",
      last4Digits: "1122",
      balanceCents: 350000,
      annualYieldPercent: 0.25,
      storageLocationNote: "",
      ownerMemberId: "SHARED",
      ownerLabel: "Shared Household",
      countsTowardHomeBankBacking: true,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // MoneyLocation: Linked Debit Card create (with linkedAccountId)
  await assertSucceeds(
    aliceRef.collection("moneyLocations").doc("loc_debit_1").set({
      userId: ALICE_UID,
      locationId: "loc_debit_1",
      name: "Chase Everyday Debit",
      type: "DEBIT_CARD",
      institutionName: "Chase",
      last4Digits: "9988",
      balanceCents: 0,
      linkedAccountId: "loc_bank_1",
      annualYieldPercent: 0.0,
      storageLocationNote: "",
      ownerMemberId: ALICE_UID,
      ownerLabel: "Alice",
      countsTowardHomeBankBacking: false,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // MoneyLocation: Physical Cash Home Safe with storage note
  await assertSucceeds(
    aliceRef.collection("moneyLocations").doc("loc_safe_1").set({
      userId: ALICE_UID,
      locationId: "loc_safe_1",
      name: "Emergency Home Safe",
      type: "CASH_SAFE",
      institutionName: "",
      last4Digits: "",
      balanceCents: 75000,
      annualYieldPercent: 0.0,
      storageLocationNote: "Fireproof safe in master closet",
      ownerMemberId: "SHARED",
      ownerLabel: "Shared Household",
      countsTowardHomeBankBacking: true,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // Owner read & list succeed
  await assertSucceeds(aliceRef.collection("moneyLocations").get());
  await assertSucceeds(aliceRef.collection("moneyLocations").doc("loc_safe_1").get());

  // Owner partial update (balance verify + unlink debit card via null)
  await assertSucceeds(
    aliceRef.collection("moneyLocations").doc("loc_safe_1").update({
      balanceCents: 80000,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertSucceeds(
    aliceRef.collection("moneyLocations").doc("loc_debit_1").update({
      linkedAccountId: null,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Immutable locationId modification rejected
  await assertFails(
    aliceRef.collection("moneyLocations").doc("loc_safe_1").update({
      locationId: "loc_hijacked",
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Invalid type enum rejected
  await assertFails(
    aliceRef.collection("moneyLocations").doc("loc_bad_type").set({
      userId: ALICE_UID,
      locationId: "loc_bad_type",
      name: "Unknown Vault",
      type: "CRYPTO_UNKNOWN",
      institutionName: "",
      last4Digits: "",
      balanceCents: 1000,
      annualYieldPercent: 0.0,
      storageLocationNote: "",
      ownerMemberId: "SHARED",
      ownerLabel: "Shared Household",
      countsTowardHomeBankBacking: false,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // Negative balanceCents rejected
  await assertFails(
    aliceRef.collection("moneyLocations").doc("loc_neg_bal").set({
      userId: ALICE_UID,
      locationId: "loc_neg_bal",
      name: "Negative Safe",
      type: "CASH_SAFE",
      institutionName: "",
      last4Digits: "",
      balanceCents: -500,
      annualYieldPercent: 0.0,
      storageLocationNote: "",
      ownerMemberId: "SHARED",
      ownerLabel: "Shared Household",
      countsTowardHomeBankBacking: false,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // Cross-user Bob & unauthenticated users denied
  await assertFails(bobRefToAlice.collection("moneyLocations").get());
  await assertFails(bobRefToAlice.collection("moneyLocations").doc("loc_safe_1").get());
  await assertFails(bobRefToAlice.collection("moneyLocations").doc("loc_safe_1").delete());
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("moneyLocations").get());

  // Owner delete succeeds
  await assertSucceeds(aliceRef.collection("moneyLocations").doc("loc_debit_1").delete());
});

test("Solo Household & RecurringExpense paymentSourceLabel: valid writes succeed and oversized labels fail", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const aliceRef = aliceDb.collection("users").doc(ALICE_UID);

  // UserAccount accepts householdType: SOLO
  await assertSucceeds(
    aliceRef.set({
      userId: ALICE_UID,
      displayName: "Jordan Solo",
      email: "jordan@example.com",
      accountType: "WORKING",
      ownerAge: 29,
      householdType: "SOLO",
      householdName: "Jordan",
      createdAt: created,
      updatedAt: created,
    })
  );

  // FinancialProfileDoc accepts householdType: SOLO
  await assertSucceeds(
    aliceRef.collection("profiles").doc("main").set({
      userId: ALICE_UID,
      monthlySalary: 4200.0,
      existingSavings: 3500.0,
      targetEmergencyMonths: 3,
      unplannedBufferPercent: 8.0,
      discretionaryBudgetCap: 350.0,
      currencySymbol: "$",
      partner1Name: "Jordan",
      partner1IsVariable: false,
      partner1MinIncome: 4200.0,
      partner1ExpectedIncome: 4200.0,
      partner2Name: "",
      partner2IsVariable: false,
      partner2MinIncome: 0.0,
      partner2ExpectedIncome: 0.0,
      accountType: "WORKING",
      ownerAge: 29,
      householdType: "SOLO",
      householdName: "Jordan",
      partner1IsWorking: true,
      partner2IsWorking: false,
      parentSupportEnabled: false,
      parentSupporterName: "Parent / Guardian",
      parentMonthlySupport: 0.0,
      onboardingCompleted: true,
      createdAt: created,
      updatedAt: created,
    })
  );

  // RecurringExpense accepts optional paymentSourceLabel
  await assertSucceeds(
    aliceRef.collection("expenses").doc("exp_with_source").set({
      userId: ALICE_UID,
      localId: 101,
      title: "Fiber Internet",
      amount: 70.0,
      category: "Utilities",
      dueDayOfMonth: 12,
      autoPay: true,
      paidThisMonth: false,
      ownershipScope: "PERSONAL",
      ownerLabel: "Jordan",
      paymentSourceLabel: "Chase Checking (Checking)",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Partial update on paymentSourceLabel succeeds
  await assertSucceeds(
    aliceRef.collection("expenses").doc("exp_with_source").update({
      paymentSourceLabel: "Sapphire Visa (Credit Card)",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Oversized paymentSourceLabel (> 100 chars) rejected
  await assertFails(
    aliceRef.collection("expenses").doc("exp_bad_source").set({
      userId: ALICE_UID,
      localId: 102,
      title: "Bad Source Bill",
      amount: 30.0,
      category: "Other",
      dueDayOfMonth: 5,
      autoPay: false,
      paidThisMonth: false,
      ownershipScope: "PERSONAL",
      ownerLabel: "Jordan",
      paymentSourceLabel: "A".repeat(120),
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("Shared Household & Dual-Scope Isolation: User A creates household + invite code, User B joins via code, reads/writes shared finances & Home Bank, and is denied User A personalFinances", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const nowMillis = Date.now() - 2000;
  const expiresAtMillis = Date.now() + 24 * 60 * 60 * 1000;
  const sharedHouseholdId = "household_shared_family_01";
  const inviteCode = "FAM789";

  // 1. User A creates her user profile, a shared household, and a 6-character invite code
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      email: "alice@example.com",
      activeHouseholdId: sharedHouseholdId,
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceDb.collection("households").doc(sharedHouseholdId).set({
      householdId: sharedHouseholdId,
      name: "Alice & Bob Shared Household",
      inviteCode: inviteCode,
      createdByUid: ALICE_UID,
      memberUids: [ALICE_UID],
      adminUids: [ALICE_UID],
      createdAt: nowMillis,
      updatedAt: nowMillis,
    })
  );

  await assertSucceeds(
    aliceDb.collection("householdInvites").doc(inviteCode).set({
      code: inviteCode,
      householdId: sharedHouseholdId,
      householdName: "Alice & Bob Shared Household",
      createdByUid: ALICE_UID,
      assignedRole: "ADMIN",
      status: "PENDING",
      expiresAt: expiresAtMillis,
      createdAt: nowMillis,
    })
  );

  // User A stores a Personal Private item under users/{ALICE_UID}/personalFinances
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("personalFinances")
      .doc("priv_asset_1")
      .set({
        ownerUid: ALICE_UID,
        scope: "PERSONAL_PRIVATE",
        title: "Alice Private Brokerage",
        balanceCents: 950000,
      })
  );

  // 2. User B looks up the 6-character invite code (get succeeds, list is denied to prevent scraping)
  await assertSucceeds(bobDb.collection("householdInvites").doc(inviteCode).get());
  await assertFails(bobDb.collection("householdInvites").get());

  // User B joins the household by adding BOB_UID to memberUids and adminUids
  await assertSucceeds(
    bobDb.collection("households").doc(sharedHouseholdId).update({
      memberUids: [ALICE_UID, BOB_UID],
      adminUids: [ALICE_UID, BOB_UID],
      updatedAt: Date.now() - 1000,
    })
  );

  // Now User B can read & write shared household finances and Home Bank accounts/transfer requests
  await assertSucceeds(
    bobDb
      .collection("households")
      .doc(sharedHouseholdId)
      .collection("sharedFinances")
      .doc("shared_expense_1")
      .set({
        scope: "FAMILY_SHARED",
        title: "Family Mortgage",
        amount: 2200.0,
      })
  );
  await assertSucceeds(
    bobDb
      .collection("households")
      .doc(sharedHouseholdId)
      .collection("sharedFinances")
      .doc("shared_expense_1")
      .get()
  );

  // User A creates a Home Bank account for User B in the shared household, and User B creates a transfer request
  await assertSucceeds(
    aliceDb
      .collection("households")
      .doc(sharedHouseholdId)
      .collection("homeBankAccounts")
      .doc("acc_bob_jar")
      .set({
        householdId: sharedHouseholdId,
        ownerMemberId: BOB_UID,
        name: "Bob Shared Spend Jar",
        accountType: "SPEND_JAR",
        balanceCents: 25000,
        pendingHoldCents: 0,
        interestRateMonthly: 0.0,
        isLocked: false,
        updatedAtMillis: Date.now(),
        memberUids: [ALICE_UID, BOB_UID],
        createdAt: created,
        updatedAt: created,
      })
  );

  await assertSucceeds(
    bobDb
      .collection("households")
      .doc(sharedHouseholdId)
      .collection("homeBankTransferRequests")
      .doc("req_bob_shared_1")
      .set({
        householdId: sharedHouseholdId,
        type: "WITHDRAWAL",
        fromAccountId: "acc_bob_jar",
        initiatorMemberId: BOB_UID,
        targetMemberIds: [ALICE_UID],
        amountCents: 5000,
        payoutMethod: "CASH",
        note: "Groceries reimbursement",
        status: "PENDING_REAL_ACTION",
        createdAtMillis: Date.now(),
        memberUids: [ALICE_UID, BOB_UID],
        createdAt: created,
        updatedAt: created,
      })
  );

  // 3. User B is strictly DENIED read or write access to User A's personalFinances
  await assertFails(
    bobDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("personalFinances")
      .doc("priv_asset_1")
      .get()
  );
  await assertFails(
    bobDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("personalFinances")
      .get()
  );
  await assertFails(
    bobDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("personalFinances")
      .doc("priv_asset_1")
      .set({
        ownerUid: BOB_UID,
        scope: "PERSONAL_PRIVATE",
        title: "Tampered Private Asset",
        balanceCents: 0,
      })
  );
  await assertFails(
    bobDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("personalFinances")
      .doc("priv_asset_1")
      .delete()
  );

  // Outsider Carol (who has not joined) is denied access to the shared household's sharedFinances
  await assertFails(
    carolDb
      .collection("households")
      .doc(sharedHouseholdId)
      .collection("sharedFinances")
      .doc("shared_expense_1")
      .get()
  );
});

test("Account-First Cash Flow: recurringDeposits, accountTransactions, and sourceAccountId on bills & installments", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const aliceRef = aliceDb.collection("users").doc(ALICE_UID);
  const bobRefToAlice = bobDb.collection("users").doc(ALICE_UID);

  // RecurringDeposit create & update
  await assertSucceeds(
    aliceRef.collection("recurringDeposits").doc("dep_paycheck_1").set({
      userId: ALICE_UID,
      depositId: "dep_paycheck_1",
      title: "Bi-Weekly Salary",
      targetAccountId: "loc_bank_1",
      amountCents: 210000,
      frequency: "BIWEEKLY",
      nextPayDayOfMonth: 15,
      ownerLabel: "Alice",
      isVariable: false,
      expectedAmountCents: 210000,
      isEnabled: true,
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceRef.collection("recurringDeposits").doc("dep_paycheck_1").update({
      amountCents: 225000,
      expectedAmountCents: 240000,
      isVariable: true,
      lastPostedAt: Date.now(),
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Invalid deposit frequency rejected
  await assertFails(
    aliceRef.collection("recurringDeposits").doc("dep_bad_freq").set({
      userId: ALICE_UID,
      depositId: "dep_bad_freq",
      title: "Bad Freq",
      targetAccountId: "loc_bank_1",
      amountCents: 10000,
      frequency: "DAILY",
      nextPayDayOfMonth: 1,
      ownerLabel: "Alice",
      isVariable: false,
      expectedAmountCents: 10000,
      isEnabled: true,
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // AccountTransaction create & validated owner update succeeds; immutable txId tamper is denied
  await assertSucceeds(
    aliceRef.collection("accountTransactions").doc("tx_unplanned_1").set({
      userId: ALICE_UID,
      txId: "tx_unplanned_1",
      accountId: "loc_bank_1",
      direction: "WITHDRAWAL",
      category: "UNPLANNED_EXPENSE",
      amountCents: 8500,
      note: "Emergency car tire repair",
      timestampMillis: Date.now(),
      createdAt: created,
    })
  );

  await assertSucceeds(
    aliceRef.collection("accountTransactions").doc("tx_unplanned_1").update({
      amountCents: 9000,
      note: "Updated car tire repair receipt",
    })
  );

  await assertFails(
    aliceRef.collection("accountTransactions").doc("tx_unplanned_1").update({
      txId: "tampered_tx_id",
      note: "Tampered ledger",
    })
  );

  // Zero-amount account transaction rejected
  await assertFails(
    aliceRef.collection("accountTransactions").doc("tx_zero").set({
      userId: ALICE_UID,
      txId: "tx_zero",
      accountId: "loc_bank_1",
      direction: "DEPOSIT",
      category: "DEPOSIT",
      amountCents: 0,
      note: "Zero deposit",
      timestampMillis: Date.now(),
      createdAt: created,
    })
  );

  // Expense & Installment with sourceAccountId linked to a real MoneyLocation
  await assertSucceeds(
    aliceRef.collection("expenses").doc("item_50").set({
      userId: ALICE_UID,
      localId: 50,
      title: "Electric Bill",
      amount: 120.0,
      category: "Utilities",
      dueDayOfMonth: 10,
      autoPay: true,
      paidThisMonth: true,
      ownershipScope: "JOINT",
      ownerLabel: "Shared",
      paymentSourceLabel: "Chase Checking",
      sourceAccountId: "loc_bank_1",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    aliceRef.collection("installments").doc("item_50").set({
      userId: ALICE_UID,
      localId: 50,
      wishlistItemId: 1,
      monthIndex: 0,
      monthLabel: "Month 1",
      installmentAmount: 150.0,
      paid: true,
      paidDateMillis: Date.now(),
      sourceAccountId: "loc_bank_1",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Cross-user isolation enforced
  await assertFails(bobRefToAlice.collection("recurringDeposits").get());
  await assertFails(bobRefToAlice.collection("accountTransactions").get());
  await assertFails(bobRefToAlice.collection("recurringDeposits").doc("dep_paycheck_1").delete());
  await assertFails(bobRefToAlice.collection("accountTransactions").doc("tx_unplanned_1").delete());

  // Owner delete allowed for workspace reset
  await assertSucceeds(aliceRef.collection("recurringDeposits").doc("dep_paycheck_1").delete());
  await assertSucceeds(aliceRef.collection("accountTransactions").doc("tx_unplanned_1").delete());
});

test("HouseholdAccess: accessMembers transparency, creator protection, role enforcement, and child purchase approvals", async () => {
  const DAVE_UID = "dave_child_004";
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const daveDb = testEnv.authenticatedContext(DAVE_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const hhId = "hh_access_controls_015";

  // Seed household with Alice (creator/admin), Bob (partner), Dave (junior child)
  await assertSucceeds(
    aliceDb.collection("households").doc(hhId).set({
      ownerUid: ALICE_UID,
      name: "Family Access Household",
      memberUids: [ALICE_UID, BOB_UID, DAVE_UID],
      adminUids: [ALICE_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  const aliceHh = aliceDb.collection("households").doc(hhId);
  const bobHh = bobDb.collection("households").doc(hhId);
  const daveHh = daveDb.collection("households").doc(hhId);
  const carolHh = carolDb.collection("households").doc(hhId);

  const makeAccessDoc = (memberId, overrides = {}) => ({
    memberId,
    householdId: hhId,
    linkedAuthUid: memberId,
    displayName: "Member",
    email: `${memberId}@example.com`,
    memberCategory: "OWNER",
    age: 35,
    isSignedInAccount: true,
    isHouseholdCreator: false,
    accessRole: "ADMIN",
    hasCustomOverrides: false,
    canEditHouseholdProfile: true,
    canManageAccountsAndDeposits: true,
    canEditBillsAndExpenses: true,
    canEditGoalsAndCards: true,
    canManageJarsAndAllowances: true,
    canApproveRequests: true,
    canManageMembersAndPermissions: true,
    requireApprovalForWithdrawals: false,
    autonomousSpendLimitCents: -1,
    lockSaveAndGiveJars: false,
    hideHouseholdBankBalances: false,
    canSubmitApprovalRequests: true,
    updatedAtMillis: Date.now(),
    memberUids: [ALICE_UID, BOB_UID, DAVE_UID],
    createdAt: created,
    updatedAt: created,
    ...overrides,
  });

  // 1. Admin creates creator, partner, and junior child access records
  await assertSucceeds(
    aliceHh.collection("accessMembers").doc(ALICE_UID).set(
      makeAccessDoc(ALICE_UID, { displayName: "Alice", isHouseholdCreator: true, accessRole: "ADMIN" })
    )
  );
  await assertSucceeds(
    aliceHh.collection("accessMembers").doc(BOB_UID).set(
      makeAccessDoc(BOB_UID, {
        displayName: "Bob",
        memberCategory: "SPOUSE",
        accessRole: "PARTNER",
        canManageMembersAndPermissions: false,
        autonomousSpendLimitCents: 25000,
      })
    )
  );
  await assertSucceeds(
    aliceHh.collection("accessMembers").doc(DAVE_UID).set(
      makeAccessDoc(DAVE_UID, {
        displayName: "Dave",
        memberCategory: "CHILD",
        age: 10,
        accessRole: "JUNIOR",
        canEditHouseholdProfile: false,
        canManageAccountsAndDeposits: false,
        canEditBillsAndExpenses: false,
        canEditGoalsAndCards: false,
        canManageJarsAndAllowances: false,
        canApproveRequests: false,
        canManageMembersAndPermissions: false,
        requireApprovalForWithdrawals: true,
        autonomousSpendLimitCents: 0,
        lockSaveAndGiveJars: true,
        hideHouseholdBankBalances: true,
        canSubmitApprovalRequests: true,
      })
    )
  );

  // 2. Transparency: all household members can read accessMembers, outsider denied
  await assertSucceeds(bobHh.collection("accessMembers").get());
  await assertSucceeds(daveHh.collection("accessMembers").get());
  await assertFails(carolHh.collection("accessMembers").get());

  // 3. Non-admins (Bob & Dave) cannot edit accessMembers or self-escalate
  await assertFails(
    bobHh.collection("accessMembers").doc(DAVE_UID).update({
      accessRole: "ADMIN",
      canManageMembersAndPermissions: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    daveHh.collection("accessMembers").doc(DAVE_UID).update({
      accessRole: "ADMIN",
      canEditBillsAndExpenses: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // 4. Creator Protection: even Admin cannot demote or delete the household creator
  await assertFails(
    aliceHh.collection("accessMembers").doc(ALICE_UID).update({
      accessRole: "VIEWER",
      canManageMembersAndPermissions: false,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(aliceHh.collection("accessMembers").doc(ALICE_UID).delete());

  // 5. Server-side enforcement: Junior (Dave) denied writing sharedFinances & homeBankAccounts
  await assertFails(
    daveHh.collection("sharedFinances").doc("bills_dave_hack").set({
      title: "Unauthorized Bill Edit",
      amount: 10,
    })
  );
  await assertFails(
    daveHh.collection("homeBankAccounts").doc("acc_dave_hack").set({
      householdId: hhId,
      ownerMemberId: DAVE_UID,
      name: "Self Created Jar",
      accountType: "SPEND_JAR",
      balanceCents: 999999,
      pendingHoldCents: 0,
      isLocked: false,
      interestRateMonthly: 0.0,
      isArchived: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID, DAVE_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Partner (Bob) IS allowed to write sharedFinances
  await assertSucceeds(
    bobHh.collection("sharedFinances").doc("bills_bob_ok").set({
      title: "Groceries Budget",
      amount: 450,
    })
  );

  // 6. Child Purchase Approval Flow: Junior (Dave) CAN submit PURCHASE_APPROVAL request
  await assertSucceeds(
    daveHh.collection("homeBankTransferRequests").doc("req_child_purchase_1").set({
      householdId: hhId,
      type: "PURCHASE_APPROVAL",
      fromAccountId: "household_purchase_request",
      toAccountId: null,
      initiatorMemberId: DAVE_UID,
      targetMemberIds: [ALICE_UID, BOB_UID],
      amountCents: 2500,
      payoutMethod: "CASH",
      status: "PENDING_REAL_ACTION",
      note: "Science Fair Kit",
      createdAtMillis: Date.now(),
      memberUids: [ALICE_UID, BOB_UID, DAVE_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // Junior (Dave) CANNOT approve/settle his own purchase request
  await assertFails(
    daveHh.collection("homeBankTransferRequests").doc("req_child_purchase_1").update({
      status: "SETTLED",
      settledAt: Date.now(),
      settledByMemberId: DAVE_UID,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Partner (Bob, who has canApproveRequests = true) CAN approve & settle Dave's request
  await assertSucceeds(
    bobHh.collection("homeBankTransferRequests").doc("req_child_purchase_1").update({
      status: "SETTLED",
      settledAt: Date.now(),
      settledByMemberId: BOB_UID,
      updatedAt: new Date(Date.now() - 400),
    })
  );
});

test("Multi-Phone Shared Household: email invite discovery, 6-char code join, all 12 shared subcollections, Home Bank visibility, escalation guard, and leave", async () => {
  const WIFE_UID = "wife_sarah_005";
  const husbandDb = testEnv
    .authenticatedContext(ALICE_UID, {
      email: "husband@example.com",
      email_verified: true,
    })
    .firestore();
  const wifeDb = testEnv
    .authenticatedContext(WIFE_UID, {
      email: "wife@example.com",
      email_verified: true,
    })
    .firestore();
  const carolDb = testEnv
    .authenticatedContext(CAROL_UID, {
      email: "carol@example.com",
      email_verified: true,
    })
    .firestore();

  const hhId = "hh_shared_phones_901";
  const generalCode = "K7P4M9";
  const emailInviteCode = "W8R2N6";
  const nowMillis = Date.now() - 2000;
  const expiresAtMillis = nowMillis + 7 * 24 * 60 * 60 * 1000;
  const created = new Date(nowMillis);

  // 1. Husband creates household + general 7-day code + targeted email invite for wife (PARTNER role)
  await assertSucceeds(
    husbandDb.collection("households").doc(hhId).set({
      householdId: hhId,
      ownerUid: ALICE_UID,
      createdByUid: ALICE_UID,
      name: "The Sillah Family",
      inviteCode: generalCode,
      memberUids: [ALICE_UID],
      adminUids: [ALICE_UID],
      createdAt: nowMillis,
      updatedAt: nowMillis,
    })
  );

  await assertSucceeds(
    husbandDb.collection("householdInvites").doc(generalCode).set({
      code: generalCode,
      householdId: hhId,
      householdName: "The Sillah Family",
      createdByUid: ALICE_UID,
      createdByName: "Emmanuel",
      invitedEmail: "",
      invitedName: "",
      assignedRole: "PARTNER",
      status: "PENDING",
      expiresAt: expiresAtMillis,
      createdAt: nowMillis,
    })
  );

  await assertSucceeds(
    husbandDb.collection("householdInvites").doc(emailInviteCode).set({
      code: emailInviteCode,
      householdId: hhId,
      householdName: "The Sillah Family",
      createdByUid: ALICE_UID,
      createdByName: "Emmanuel",
      invitedEmail: "wife@example.com",
      invitedName: "Sarah",
      assignedRole: "PARTNER",
      status: "PENDING",
      expiresAt: expiresAtMillis,
      createdAt: nowMillis,
    })
  );

  // Husband seeds shared household profile, expense, money location, and pre-existing Home Bank jar
  const husbandHh = husbandDb.collection("households").doc(hhId);
  await assertSucceeds(
    husbandHh.collection("profiles").doc("main").set({
      userId: ALICE_UID,
      householdName: "The Sillah Family",
      householdType: "COUPLE",
      monthlySalary: 6200.0,
      existingSavings: 8500.0,
      targetEmergencyMonths: 6,
      unplannedBufferPercent: 10.0,
      discretionaryBudgetCap: 500.0,
      currencySymbol: "$",
      partner1Name: "Emmanuel",
      partner1IsVariable: false,
      partner1MinIncome: 4000.0,
      partner1ExpectedIncome: 4000.0,
      partner2Name: "Sarah",
      partner2IsVariable: false,
      partner2MinIncome: 2200.0,
      partner2ExpectedIncome: 2200.0,
      accountType: "WORKING",
      ownerAge: 32,
      parentSupportEnabled: false,
      parentSupporterName: "",
      parentMonthlySupport: 0.0,
      onboardingCompleted: true,
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    husbandHh.collection("expenses").doc("item_1").set({
      userId: ALICE_UID,
      localId: 1,
      title: "Mortgage",
      amount: 1900.0,
      category: "Housing",
      dueDayOfMonth: 1,
      autoPay: true,
      paidThisMonth: true,
      ownershipScope: "JOINT",
      ownerLabel: "Shared",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    husbandHh.collection("homeBankAccounts").doc("jar_preexisting").set({
      householdId: hhId,
      ownerMemberId: ALICE_UID,
      name: "Family Backing",
      accountType: "TREASURY_BACKING",
      balanceCents: 150000,
      pendingHoldCents: 0,
      interestRateMonthly: 0.0,
      isLocked: false,
      updatedAtMillis: Date.now(),
      memberUids: [ALICE_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  // 2. Wife queries pending invites targeted to her Google email — succeeds!
  await assertSucceeds(
    wifeDb
      .collection("householdInvites")
      .where("invitedEmail", "==", "wife@example.com")
      .where("status", "==", "PENDING")
      .get()
  );

  // Husband queries his own sent invites — succeeds!
  await assertSucceeds(
    husbandDb
      .collection("householdInvites")
      .where("createdByUid", "==", ALICE_UID)
      .get()
  );

  // Outsider Carol CANNOT scrape wife's email invites or all invites
  await assertFails(
    carolDb
      .collection("householdInvites")
      .where("invitedEmail", "==", "wife@example.com")
      .get()
  );
  await assertFails(carolDb.collection("householdInvites").get());

  // 3. Role escalation guard: Wife CANNOT add herself to adminUids using a PARTNER invite
  await assertFails(
    wifeDb.collection("households").doc(hhId).update({
      memberUids: [ALICE_UID, WIFE_UID],
      adminUids: [ALICE_UID, WIFE_UID],
      lastJoinedInviteCode: emailInviteCode,
      updatedAt: Date.now() - 500,
    })
  );

  // 4. Wife joins cleanly using the targeted email invite code (memberUids only) & marks invite ACCEPTED
  await assertSucceeds(
    wifeDb.collection("households").doc(hhId).update({
      memberUids: [ALICE_UID, WIFE_UID],
      lastJoinedInviteCode: emailInviteCode,
      updatedAt: Date.now() - 500,
    })
  );
  await assertSucceeds(
    wifeDb.collection("householdInvites").doc(emailInviteCode).update({
      status: "ACCEPTED",
      acceptedByUid: WIFE_UID,
      acceptedAt: Date.now() - 400,
    })
  );

  // 5. Wife can immediately read & write ALL shared household financial ledgers + pre-existing Home Bank jars
  const wifeHh = wifeDb.collection("households").doc(hhId);
  await assertSucceeds(wifeHh.collection("profiles").doc("main").get());
  await assertSucceeds(wifeHh.collection("expenses").get());
  await assertSucceeds(wifeHh.collection("homeBankAccounts").get());

  // Wife adds a shared expense and a shared money location
  await assertSucceeds(
    wifeHh.collection("expenses").doc("item_2").set({
      userId: WIFE_UID,
      localId: 2,
      title: "Groceries",
      amount: 650.0,
      category: "Food",
      dueDayOfMonth: 5,
      autoPay: false,
      paidThisMonth: false,
      ownershipScope: "JOINT",
      ownerLabel: "Sarah",
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    wifeHh.collection("moneyLocations").doc("loc_joint_1").set({
      userId: WIFE_UID,
      locationId: "loc_joint_1",
      name: "Family Checking",
      type: "BANK_CHECKING",
      institutionName: "Chase",
      last4Digits: "4411",
      balanceCents: 420000,
      annualYieldPercent: 0.1,
      storageLocationNote: "",
      ownerMemberId: "SHARED",
      ownerLabel: "Shared Household",
      countsTowardHomeBankBacking: true,
      lastVerifiedAt: Date.now(),
      updatedAtMillis: Date.now(),
      createdAt: created,
      updatedAt: created,
    })
  );

  // 6. Outsider Carol is strictly denied reading or writing shared household ledgers
  const carolHh = carolDb.collection("households").doc(hhId);
  await assertFails(carolHh.collection("profiles").doc("main").get());
  await assertFails(carolHh.collection("expenses").get());
  await assertFails(carolHh.collection("moneyLocations").get());
  await assertFails(carolHh.collection("homeBankAccounts").get());

  // 7. Wife cleanly leaves the household (removes only herself from memberUids)
  await assertSucceeds(
    wifeHh.update({
      memberUids: [ALICE_UID],
      updatedAt: Date.now() - 200,
    })
  );

  // After leaving, wife can no longer read household expenses
  await assertFails(wifeHh.collection("expenses").get());
});

// ═══════════════════════════════════════════════════════════════════════════
// Permanent Household Unique ID, Owner-Approved Join Requests, Live Presence & Activity Events
// ═══════════════════════════════════════════════════════════════════════════

test("Permanent Household ID Directory, Owner-Approved Join Requests, Member Presence & Activity Events", async () => {
  const OWNER_UID = ALICE_UID;
  const SPOUSE_UID = "spouse_live_uid_01";
  const OUTSIDER_UID = CAROL_UID;
  const hhId = "hh_live_presence_001";
  const shortId = "K7P4M9";

  const ownerDb = testEnv.authenticatedContext(OWNER_UID, { email: "owner@example.com", email_verified: true }).firestore();
  const spouseDb = testEnv.authenticatedContext(SPOUSE_UID, { email: "spouse@example.com", email_verified: true }).firestore();
  const outsiderDb = testEnv.authenticatedContext(OUTSIDER_UID, { email: "outsider@example.com", email_verified: true }).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const now = Date.now();

  // 1. Owner creates household with permanent 6-char shortId + directory lookup entry
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).set({
      ownerUid: OWNER_UID,
      name: "The Sillah Family",
      shortId: shortId,
      memberUids: [OWNER_UID],
      adminUids: [OWNER_UID],
      createdAt: now - 5000,
      updatedAt: now - 5000,
    })
  );

  await assertSucceeds(
    ownerDb.collection("householdDirectory").doc(shortId).set({
      shortId: shortId,
      householdId: hhId,
      householdName: "The Sillah Family",
      ownerName: "Emmanuel",
      createdByUid: OWNER_UID,
      createdAt: now - 4000,
      updatedAt: now - 4000,
    })
  );

  // Signed-in spouse can exact-get by shortId, but NOBODY can list/scrape /householdDirectory
  await assertSucceeds(spouseDb.collection("householdDirectory").doc(shortId).get());
  await assertFails(spouseDb.collection("householdDirectory").get());
  await assertFails(unauthDb.collection("householdDirectory").doc(shortId).get());

  // Outsider cannot overwrite or delete the directory entry
  await assertFails(
    outsiderDb.collection("householdDirectory").doc(shortId).update({
      householdName: "Hijacked Family",
      updatedAt: now,
    })
  );
  await assertFails(outsiderDb.collection("householdDirectory").doc(shortId).delete());

  // 2. Spouse submits a PENDING join request (and persists pending metadata on own /users/{uid})
  const spouseReqRef = spouseDb.collection("households").doc(hhId).collection("joinRequests").doc(SPOUSE_UID);
  await assertSucceeds(
    spouseReqRef.set({
      requesterUid: SPOUSE_UID,
      requesterName: "Aminata",
      requesterEmail: "spouse@example.com",
      requesterPhotoUrl: "",
      householdId: hhId,
      householdName: "The Sillah Family",
      shortId: shortId,
      status: "PENDING",
      requestedAt: now - 2000,
      assignedRole: "PARTNER",
    })
  );

  // Spouse can persist pending join state on their own user doc
  await assertSucceeds(
    spouseDb.collection("users").doc(SPOUSE_UID).set({
      userId: SPOUSE_UID,
      displayName: "Aminata",
      email: "spouse@example.com",
      pendingJoinHouseholdId: hhId,
      pendingJoinHouseholdName: "The Sillah Family",
      pendingJoinShortId: shortId,
      createdAt: new Date(now - 3000),
      updatedAt: new Date(now - 2000),
    })
  );

  // Spouse CANNOT self-approve their own join request
  await assertFails(
    spouseReqRef.update({
      status: "APPROVED",
      reviewedByUid: SPOUSE_UID,
      reviewedAt: now,
    })
  );

  // Outsider CANNOT read or list join requests
  await assertFails(
    outsiderDb.collection("households").doc(hhId).collection("joinRequests").doc(SPOUSE_UID).get()
  );
  await assertFails(
    outsiderDb.collection("households").doc(hhId).collection("joinRequests").get()
  );

  // Spouse can read their own join request to listen for approval
  await assertSucceeds(spouseReqRef.get());

  // 3. Owner lists pending join requests, adds spouse to household memberUids, and marks APPROVED
  const ownerReqCol = ownerDb.collection("households").doc(hhId).collection("joinRequests");
  await assertSucceeds(ownerReqCol.where("status", "==", "PENDING").get());
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).update({
      memberUids: [OWNER_UID, SPOUSE_UID],
      updatedAt: now - 1000,
    })
  );
  await assertSucceeds(
    ownerReqCol.doc(SPOUSE_UID).update({
      status: "APPROVED",
      assignedRole: "PARTNER",
      reviewedByUid: OWNER_UID,
      reviewedAt: now - 900,
    })
  );

  // 4. Live Member Presence: members update own online status & read all members; outsiders denied
  const ownerPresence = ownerDb.collection("households").doc(hhId).collection("memberPresence");
  const spousePresence = spouseDb.collection("households").doc(hhId).collection("memberPresence");
  const outsiderPresence = outsiderDb.collection("households").doc(hhId).collection("memberPresence");

  await assertSucceeds(
    ownerPresence.doc(OWNER_UID).set({
      uid: OWNER_UID,
      displayName: "Emmanuel",
      email: "owner@example.com",
      photoUrl: "",
      role: "ADMIN",
      isOnline: true,
      lastActiveAt: now,
    })
  );
  await assertSucceeds(
    spousePresence.doc(SPOUSE_UID).set({
      uid: SPOUSE_UID,
      displayName: "Aminata",
      email: "spouse@example.com",
      photoUrl: "",
      role: "PARTNER",
      isOnline: true,
      lastActiveAt: now,
    })
  );

  // Members can list who is online
  await assertSucceeds(spousePresence.get());

  // Non-admin spouse CANNOT spoof owner's presence doc
  await assertFails(
    spousePresence.doc(OWNER_UID).set({
      uid: OWNER_UID,
      displayName: "Spoofed",
      email: "owner@example.com",
      photoUrl: "",
      role: "PARTNER",
      isOnline: false,
      lastActiveAt: now,
    })
  );

  // Outsider denied presence read & write
  await assertFails(outsiderPresence.get());
  await assertFails(
    outsiderPresence.doc(OUTSIDER_UID).set({
      uid: OUTSIDER_UID,
      displayName: "Carol",
      email: "outsider@example.com",
      photoUrl: "",
      role: "PARTNER",
      isOnline: true,
      lastActiveAt: now,
    })
  );

  // 5. Household Activity Events: member append-only, actorUid enforced, immutable, outsider denied
  const spouseEvents = spouseDb.collection("households").doc(hhId).collection("activityEvents");
  const ownerEvents = ownerDb.collection("households").doc(hhId).collection("activityEvents");
  const outsiderEvents = outsiderDb.collection("households").doc(hhId).collection("activityEvents");

  await assertSucceeds(
    spouseEvents.doc("evt_bill_001").set({
      eventId: "evt_bill_001",
      householdId: hhId,
      actorUid: SPOUSE_UID,
      actorName: "Aminata",
      category: "EXPENSE",
      title: "Aminata updated Electric Bill",
      summary: "Marked paid for November",
      targetDestination: "expenses",
      createdAtMillis: now,
    })
  );

  // Enriched activity event with amountCents, currencySymbol, itemCount, actionType, relatedId succeeds
  await assertSucceeds(
    spouseEvents.doc("evt_homebank_002").set({
      eventId: "evt_homebank_002",
      householdId: hhId,
      actorUid: SPOUSE_UID,
      actorName: "Aminata",
      category: "HOME_BANK",
      title: "Distributed allowance across 3 jars",
      summary: "Aminata distributed $120.00 in allowances across 3 jars",
      targetDestination: "home_bank",
      amountCents: 12000,
      currencySymbol: "$",
      itemCount: 3,
      actionType: "SETTLED",
      relatedId: "run_nov_2026",
      createdAtMillis: now,
      createdAt: new Date(Date.now() - 1000),
    })
  );

  // Invalid actionType rejected
  await assertFails(
    spouseEvents.doc("evt_bad_action").set({
      eventId: "evt_bad_action",
      householdId: hhId,
      actorUid: SPOUSE_UID,
      actorName: "Aminata",
      category: "HOME_BANK",
      title: "Bad action",
      summary: "Should fail",
      targetDestination: "home_bank",
      actionType: "HACKED",
      createdAtMillis: now,
    })
  );

  // Out-of-bounds itemCount rejected
  await assertFails(
    spouseEvents.doc("evt_bad_count").set({
      eventId: "evt_bad_count",
      householdId: hhId,
      actorUid: SPOUSE_UID,
      actorName: "Aminata",
      category: "SYNC",
      title: "Bad count",
      summary: "Should fail",
      targetDestination: "overview",
      itemCount: 0,
      createdAtMillis: now,
    })
  );

  // Spoofed actorUid rejected
  await assertFails(
    spouseEvents.doc("evt_spoof_002").set({
      eventId: "evt_spoof_002",
      householdId: hhId,
      actorUid: OWNER_UID,
      actorName: "Emmanuel",
      category: "EXPENSE",
      title: "Spoofed update",
      summary: "Should fail",
      targetDestination: "expenses",
      createdAtMillis: now,
    })
  );

  // Members can read activity events
  await assertSucceeds(ownerEvents.get());

  // Activity events remain immutable to edits (even household admin cannot update)
  await assertFails(ownerEvents.doc("evt_bill_001").update({ title: "Edited" }));

  // Non-admin member, outsider, and unauthenticated users CANNOT delete activity events
  const unauthEvents = testEnv.unauthenticatedContext().firestore()
    .collection("households").doc(hhId).collection("activityEvents");
  await assertFails(spouseEvents.doc("evt_bill_001").delete());
  await assertFails(outsiderEvents.doc("evt_bill_001").delete());
  await assertFails(unauthEvents.doc("evt_bill_001").delete());

  // Household Admin CAN delete activity events to clear logs
  await assertSucceeds(ownerEvents.doc("evt_bill_001").delete());

  // App Owner CAN delete activity events across households
  const appOwnerDb = testEnv.authenticatedContext("app_owner_uid_test", {
    email: "emmanuelsillah19@gmail.com",
    email_verified: true,
  }).firestore();
  await assertSucceeds(
    appOwnerDb.collection("households").doc(hhId).collection("activityEvents").doc("evt_homebank_002").delete()
  );

  // Outsider denied reading or posting activity events
  await assertFails(outsiderEvents.get());
  await assertFails(
    outsiderEvents.doc("evt_outsider").set({
      eventId: "evt_outsider",
      householdId: hhId,
      actorUid: OUTSIDER_UID,
      actorName: "Carol",
      category: "EXPENSE",
      title: "Spam",
      summary: "Should fail",
      targetDestination: "overview",
      createdAtMillis: now,
    })
  );
});

test("AccountDeletion: partner deletes own account cleanly, creator transfers ownership safely, and sole owner deletes household", async () => {
  const OWNER_UID = "del_owner_001";
  const PARTNER_UID = "del_partner_002";
  const THIRD_UID = "del_third_003";
  const OUTSIDER_UID = "del_outsider_004";
  const hhId = "hh_account_delete_001";
  const shortId = "D7E4L9";
  const now = Date.now() - 5000;
  const created = new Date(now);

  const ownerDb = testEnv.authenticatedContext(OWNER_UID, { email: "owner@example.com" }).firestore();
  const partnerDb = testEnv.authenticatedContext(PARTNER_UID, { email: "partner@example.com" }).firestore();
  const thirdDb = testEnv.authenticatedContext(THIRD_UID, { email: "third@example.com" }).firestore();
  const outsiderDb = testEnv.authenticatedContext(OUTSIDER_UID, { email: "outsider@example.com" }).firestore();

  // Seed 3-member household + directory + user docs + presence + accessMembers
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).set({
      householdId: hhId,
      ownerUid: OWNER_UID,
      createdByUid: OWNER_UID,
      name: "Shared Family Home",
      shortId,
      memberUids: [OWNER_UID, PARTNER_UID, THIRD_UID],
      adminUids: [OWNER_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    ownerDb.collection("householdDirectory").doc(shortId).set({
      shortId,
      householdId: hhId,
      householdName: "Shared Family Home",
      ownerName: "Owner",
      createdByUid: OWNER_UID,
      createdAt: now,
    })
  );

  for (const [uid, db, name, isCreator, role] of [
    [OWNER_UID, ownerDb, "Owner", true, "ADMIN"],
    [PARTNER_UID, partnerDb, "Partner", false, "PARTNER"],
    [THIRD_UID, thirdDb, "Third", false, "PARTNER"],
  ]) {
    await assertSucceeds(
      db.collection("users").doc(uid).set({
        userId: uid,
        displayName: name,
        activeHouseholdId: hhId,
        createdAt: created,
        updatedAt: created,
      })
    );
    await assertSucceeds(
      db.collection("households").doc(hhId).collection("memberPresence").doc(uid).set({
        uid,
        displayName: name,
        role,
        isOnline: true,
        lastActiveAt: now,
      })
    );
    await assertSucceeds(
      ownerDb.collection("households").doc(hhId).collection("accessMembers").doc(uid).set({
        householdId: hhId,
        memberId: uid,
        linkedAuthUid: uid,
        displayName: name,
        email: `${name.toLowerCase()}@example.com`,
        memberCategory: isCreator ? "OWNER" : "SPOUSE",
        age: 30,
        isSignedInAccount: true,
        isHouseholdCreator: isCreator,
        accessRole: role,
        hasCustomOverrides: false,
        canEditHouseholdProfile: isCreator,
        canManageAccountsAndDeposits: true,
        canEditBillsAndExpenses: true,
        canEditGoalsAndCards: true,
        canManageJarsAndAllowances: isCreator,
        canApproveRequests: isCreator,
        canManageMembersAndPermissions: isCreator,
        requireApprovalForWithdrawals: false,
        autonomousSpendLimitCents: -1,
        lockSaveAndGiveJars: false,
        hideHouseholdBankBalances: false,
        canSubmitApprovalRequests: true,
        updatedAtMillis: now,
        memberUids: [OWNER_UID, PARTNER_UID, THIRD_UID],
        createdAt: created,
        updatedAt: created,
      })
    );
  }

  // 1. Non-creator member (THIRD_UID) deletes their own account cleanly without harming shared household
  await assertSucceeds(
    thirdDb.collection("households").doc(hhId).collection("memberPresence").doc(THIRD_UID).delete()
  );
  await assertSucceeds(
    thirdDb.collection("households").doc(hhId).collection("accessMembers").doc(THIRD_UID).delete()
  );
  // Cannot delete another member's presence or accessMember
  await assertFails(
    thirdDb.collection("households").doc(hhId).collection("accessMembers").doc(PARTNER_UID).delete()
  );
  await assertSucceeds(
    thirdDb.collection("households").doc(hhId).update({
      memberUids: [OWNER_UID, PARTNER_UID],
      adminUids: [OWNER_UID],
      updatedAt: now + 1000,
    })
  );
  await assertSucceeds(thirdDb.collection("users").doc(THIRD_UID).delete());

  // 2. Creator (OWNER_UID) deletes their account while PARTNER_UID remains -> transfers ownership cleanly
  // Creator cannot transfer ownership to an outsider
  await assertFails(
    ownerDb.collection("households").doc(hhId).update({
      ownerUid: OUTSIDER_UID,
      createdByUid: OUTSIDER_UID,
      memberUids: [PARTNER_UID, OUTSIDER_UID],
      adminUids: [OUTSIDER_UID],
      updatedAt: now + 2000,
    })
  );
  // Creator deletes own presence, then transfers ownership to PARTNER_UID and leaves cleanly
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).collection("memberPresence").doc(OWNER_UID).delete()
  );
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).update({
      ownerUid: PARTNER_UID,
      createdByUid: PARTNER_UID,
      memberUids: [PARTNER_UID],
      adminUids: [PARTNER_UID],
      updatedAt: now + 2000,
    })
  );
  await assertSucceeds(ownerDb.collection("users").doc(OWNER_UID).delete());

  // Former owner is now locked out of the household
  await assertFails(ownerDb.collection("households").doc(hhId).get());

  // 3. New sole owner (PARTNER_UID) deletes their account -> tears down household, directory, and user doc
  await assertSucceeds(
    partnerDb.collection("households").doc(hhId).collection("memberPresence").doc(PARTNER_UID).delete()
  );
  await assertSucceeds(
    partnerDb.collection("households").doc(hhId).collection("accessMembers").doc(PARTNER_UID).delete()
  );
  await assertSucceeds(partnerDb.collection("householdDirectory").doc(shortId).delete());
  await assertSucceeds(partnerDb.collection("households").doc(hhId).delete());
  await assertSucceeds(partnerDb.collection("users").doc(PARTNER_UID).delete());
});

test("AdminMemberRemovalAndInviteOnlyRejoin: removed member is locked out of short-ID join requests until invited again", async () => {
  const OWNER_UID = "rem_owner_001";
  const SPOUSE_UID = "rem_spouse_002";
  const OUTSIDER_UID = "rem_outsider_003";
  const hhId = "hh_remove_invite_001";
  const shortId = "R7M2K4";
  const newInviteCode = "N3W9P2";
  const now = Date.now() - 5000;
  const created = new Date(now);

  const ownerDb = testEnv.authenticatedContext(OWNER_UID, { email: "owner@example.com" }).firestore();
  const spouseDb = testEnv.authenticatedContext(SPOUSE_UID, { email: "spouse@example.com" }).firestore();
  const outsiderDb = testEnv.authenticatedContext(OUTSIDER_UID, { email: "outsider@example.com" }).firestore();

  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).set({
      householdId: hhId,
      ownerUid: OWNER_UID,
      createdByUid: OWNER_UID,
      name: "Oak Family",
      shortId,
      memberUids: [OWNER_UID, SPOUSE_UID],
      adminUids: [OWNER_UID, SPOUSE_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    ownerDb.collection("householdDirectory").doc(shortId).set({
      shortId,
      householdId: hhId,
      householdName: "Oak Family",
      ownerName: "Owner",
      createdByUid: OWNER_UID,
      createdAt: now,
    })
  );

  // Admin removes SPOUSE_UID and writes revokedMembers/{SPOUSE_UID}
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).update({
      memberUids: [OWNER_UID],
      adminUids: [OWNER_UID],
      updatedAt: now + 500,
    })
  );
  await assertSucceeds(
    ownerDb.collection("households").doc(hhId).collection("revokedMembers").doc(SPOUSE_UID).set({
      uid: SPOUSE_UID,
      householdId: hhId,
      revokedByUid: OWNER_UID,
      revokedAt: now + 500,
      email: "spouse@example.com",
    })
  );

  // Outsider or removed user cannot forge or delete revokedMembers before rejoining
  await assertFails(
    outsiderDb.collection("households").doc(hhId).collection("revokedMembers").doc(SPOUSE_UID).get()
  );
  await assertFails(
    spouseDb.collection("households").doc(hhId).collection("revokedMembers").doc(SPOUSE_UID).delete()
  );

  // Removed user can inspect their own revocation lock and is blocked from self-service short-ID joinRequests
  await assertSucceeds(
    spouseDb.collection("households").doc(hhId).collection("revokedMembers").doc(SPOUSE_UID).get()
  );
  await assertFails(
    spouseDb.collection("households").doc(hhId).collection("joinRequests").doc(SPOUSE_UID).set({
      requesterUid: SPOUSE_UID,
      requesterName: "Spouse",
      requesterEmail: "spouse@example.com",
      householdId: hhId,
      householdName: "Oak Family",
      shortId,
      status: "PENDING",
      requestedAt: now + 1000,
    })
  );

  // Admin creates a fresh 6-char Email Invite -> SPOUSE_UID joins cleanly and deletes revokedMembers/{SPOUSE_UID}
  await assertSucceeds(
    ownerDb.collection("householdInvites").doc(newInviteCode).set({
      code: newInviteCode,
      householdId: hhId,
      householdName: "Oak Family",
      createdByUid: OWNER_UID,
      createdByName: "Owner",
      invitedEmail: "spouse@example.com",
      invitedName: "Spouse",
      assignedRole: "PARTNER",
      status: "PENDING",
      expiresAt: now + 86400000,
      createdAt: now + 1500,
    })
  );

  await assertSucceeds(
    spouseDb.collection("households").doc(hhId).update({
      memberUids: [OWNER_UID, SPOUSE_UID],
      lastJoinedInviteCode: newInviteCode,
      updatedAt: now + 2000,
    })
  );
  await assertSucceeds(
    spouseDb.collection("households").doc(hhId).collection("revokedMembers").doc(SPOUSE_UID).delete()
  );
});

test("AppOwnerCompleteUserDeletion: verified App Owner can purge solo households, transfer/extract from shared households, wipe user subcollections, and write tombstones", async () => {
  const OWNER_ADMIN_UID = "app_owner_001";
  const TARGET_UID = "target_user_002";
  const CO_ADMIN_UID = "co_admin_003";
  const soloHhId = "hh_solo_target_001";
  const sharedHhId = "hh_shared_target_002";
  const soloShortId = "S0L099";
  const inviteCode = "INV999";
  const now = Date.now() - 10_000;
  const created = new Date(now);

  const appOwnerDb = testEnv
    .authenticatedContext(OWNER_ADMIN_UID, {
      email: "emmanuelsillah19@gmail.com",
      email_verified: true,
    })
    .firestore();
  const targetDb = testEnv
    .authenticatedContext(TARGET_UID, {
      email: "target@example.com",
      email_verified: true,
    })
    .firestore();
  const coAdminDb = testEnv
    .authenticatedContext(CO_ADMIN_UID, {
      email: "coadmin@example.com",
      email_verified: true,
    })
    .firestore();

  // Seed target user doc + wishlist + append-only accountTransaction + profile
  await assertSucceeds(
    targetDb.collection("users").doc(TARGET_UID).set({
      userId: TARGET_UID,
      displayName: "Target User",
      email: "target@example.com",
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    targetDb.collection("users").doc(TARGET_UID).collection("profiles").doc("main").set({
      userId: TARGET_UID,
      monthlySalary: 3000,
      existingSavings: 500,
      targetEmergencyMonths: 3,
      unplannedBufferPercent: 5,
      discretionaryBudgetCap: 300,
      currencySymbol: "$",
      partner1Name: "Target",
      partner1IsVariable: false,
      partner1MinIncome: 3000,
      partner1ExpectedIncome: 3000,
      partner2Name: "Optional",
      partner2IsVariable: false,
      partner2MinIncome: 0,
      partner2ExpectedIncome: 0,
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    targetDb.collection("users").doc(TARGET_UID).collection("accountTransactions").doc("tx_1").set({
      userId: TARGET_UID,
      txId: "tx_1",
      accountId: "loc_1",
      direction: "DEPOSIT",
      category: "PAYCHECK",
      amountCents: 10000,
      note: "Paycheck",
      timestampMillis: now,
      createdAt: created,
    })
  );

  // Seed target user's solo household + directory + invite + immutable logs
  await assertSucceeds(
    targetDb.collection("households").doc(soloHhId).set({
      householdId: soloHhId,
      ownerUid: TARGET_UID,
      createdByUid: TARGET_UID,
      name: "Solo Household",
      shortId: soloShortId,
      memberUids: [TARGET_UID],
      adminUids: [TARGET_UID],
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    targetDb.collection("householdDirectory").doc(soloShortId).set({
      shortId: soloShortId,
      householdId: soloHhId,
      householdName: "Solo Household",
      ownerName: "Target",
      createdByUid: TARGET_UID,
      createdAt: now,
    })
  );
  await assertSucceeds(
    targetDb.collection("householdInvites").doc(inviteCode).set({
      code: inviteCode,
      householdId: soloHhId,
      householdName: "Solo Household",
      createdByUid: TARGET_UID,
      createdByName: "Target",
      invitedEmail: "friend@example.com",
      invitedName: "Friend",
      assignedRole: "PARTNER",
      status: "PENDING",
      expiresAt: now + 86400000,
      createdAt: now,
    })
  );
  await assertSucceeds(
    targetDb.collection("households").doc(soloHhId).collection("homeBankTransactions").doc("hb_tx_1").set({
      householdId: soloHhId,
      accountId: "jar_1",
      amountCents: 500,
      direction: "CREDIT",
      category: "ALLOWANCE",
      note: "Weekly",
      timestampMillis: now,
      memberUids: [TARGET_UID],
      createdAt: created,
    })
  );
  await assertSucceeds(
    targetDb.collection("households").doc(soloHhId).collection("activityEvents").doc("evt_1").set({
      eventId: "evt_1",
      householdId: soloHhId,
      actorUid: TARGET_UID,
      actorName: "Target",
      category: "UPDATE",
      title: "Solo Event",
      summary: "Created solo event",
      targetDestination: "overview",
      createdAtMillis: now,
      createdAt: created,
    })
  );

  // Seed shared household created by TARGET_UID with CO_ADMIN_UID
  await assertSucceeds(
    targetDb.collection("households").doc(sharedHhId).set({
      householdId: sharedHhId,
      ownerUid: TARGET_UID,
      createdByUid: TARGET_UID,
      name: "Shared Family",
      memberUids: [TARGET_UID, CO_ADMIN_UID],
      adminUids: [TARGET_UID, CO_ADMIN_UID],
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    targetDb.collection("households").doc(sharedHhId).collection("memberPresence").doc(TARGET_UID).set({
      uid: TARGET_UID,
      displayName: "Target",
      isOnline: true,
      lastActiveAt: now,
    })
  );

  // 1. Verified App Owner creates /adminUserDeletions/{TARGET_UID} tombstone
  await assertSucceeds(
    appOwnerDb.collection("adminUserDeletions").doc(TARGET_UID).set({
      targetUid: TARGET_UID,
      targetEmail: "target@example.com",
      deletedByUid: OWNER_ADMIN_UID,
      deletedAt: now + 1000,
    })
  );
  // Target can read own deletion tombstone; immutable against updates/deletes
  await assertSucceeds(targetDb.collection("adminUserDeletions").doc(TARGET_UID).get());
  await assertFails(appOwnerDb.collection("adminUserDeletions").doc(TARGET_UID).delete());
  // App Owner cannot write tombstone for self or App Owner email
  await assertFails(
    appOwnerDb.collection("adminUserDeletions").doc(OWNER_ADMIN_UID).set({
      targetUid: OWNER_ADMIN_UID,
      deletedByUid: OWNER_ADMIN_UID,
      deletedAt: now + 1000,
    })
  );
  await assertFails(
    appOwnerDb.collection("adminUserDeletions").doc("other_uid_999").set({
      targetUid: "other_uid_999",
      targetEmail: "emmanuelsillah19@gmail.com",
      deletedByUid: OWNER_ADMIN_UID,
      deletedAt: now + 1000,
    })
  );

  // 2. App Owner cleans target out of shared household & transfers creator ownership to CO_ADMIN_UID
  await assertSucceeds(
    appOwnerDb.collection("households").doc(sharedHhId).collection("memberPresence").doc(TARGET_UID).delete()
  );
  await assertSucceeds(
    appOwnerDb.collection("households").doc(sharedHhId).update({
      ownerUid: CO_ADMIN_UID,
      createdByUid: CO_ADMIN_UID,
      memberUids: [CO_ADMIN_UID],
      adminUids: [CO_ADMIN_UID],
      updatedAt: now + 2000,
    })
  );
  await assertSucceeds(coAdminDb.collection("households").doc(sharedHhId).get());

  // 3. App Owner tears down target's solo household, directory, invites, user subcollections, and /users/{TARGET_UID}
  await assertSucceeds(
    appOwnerDb.collection("households").doc(soloHhId).collection("homeBankTransactions").doc("hb_tx_1").delete()
  );
  await assertSucceeds(
    appOwnerDb.collection("households").doc(soloHhId).collection("activityEvents").doc("evt_1").delete()
  );
  await assertSucceeds(appOwnerDb.collection("householdDirectory").doc(soloShortId).delete());
  await assertSucceeds(appOwnerDb.collection("householdInvites").doc(inviteCode).delete());
  await assertSucceeds(appOwnerDb.collection("households").doc(soloHhId).delete());
  await assertSucceeds(
    appOwnerDb.collection("users").doc(TARGET_UID).collection("accountTransactions").doc("tx_1").delete()
  );
  await assertSucceeds(
    appOwnerDb.collection("users").doc(TARGET_UID).collection("profiles").doc("main").delete()
  );
  await assertSucceeds(appOwnerDb.collection("users").doc(TARGET_UID).delete());
});

test("NonOwnerAndUnverifiedOwnerDeniedCompleteUserDeletion: regular users and unverified owner email cannot delete other users or forge tombstones", async () => {
  const UNVERIFIED_OWNER_UID = "unverified_owner_001";
  const TARGET_UID = "victim_user_002";
  const OUTSIDER_UID = "outsider_user_003";
  const now = Date.now() - 5000;
  const created = new Date(now);

  const unverifiedOwnerDb = testEnv
    .authenticatedContext(UNVERIFIED_OWNER_UID, {
      email: "emmanuelsillah19@gmail.com",
      email_verified: false,
    })
    .firestore();
  const outsiderDb = testEnv
    .authenticatedContext(OUTSIDER_UID, {
      email: "outsider@example.com",
      email_verified: true,
    })
    .firestore();
  const targetDb = testEnv
    .authenticatedContext(TARGET_UID, {
      email: "victim@example.com",
      email_verified: true,
    })
    .firestore();

  await assertSucceeds(
    targetDb.collection("users").doc(TARGET_UID).set({
      userId: TARGET_UID,
      displayName: "Victim",
      email: "victim@example.com",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertFails(
    unverifiedOwnerDb.collection("adminUserDeletions").doc(TARGET_UID).set({
      targetUid: TARGET_UID,
      deletedByUid: UNVERIFIED_OWNER_UID,
      deletedAt: now + 500,
    })
  );
  await assertFails(
    outsiderDb.collection("adminUserDeletions").doc(TARGET_UID).set({
      targetUid: TARGET_UID,
      deletedByUid: OUTSIDER_UID,
      deletedAt: now + 500,
    })
  );
  await assertFails(unverifiedOwnerDb.collection("users").doc(TARGET_UID).delete());
  await assertFails(outsiderDb.collection("users").doc(TARGET_UID).delete());
  await assertFails(outsiderDb.collection("adminUserDeletions").doc(TARGET_UID).get());
  await assertFails(outsiderDb.collection("adminUserDeletions").get());
});

test("CreatorOrAdminOwnershipLockAndAdminReset: strict creator-or-admin updates/deletes, legacy admin-only lock, and co-admin reset", async () => {
  const CO_ADMIN_UID = "co_admin_009";
  const PARTNER_A_UID = "partner_a_010";
  const PARTNER_B_UID = "partner_b_011";
  const hhId = "hh_ownership_lock_001";
  const now = Date.now() - 5000;
  const created = new Date(now);

  const creatorDb = testEnv.authenticatedContext(ALICE_UID, { email: "creator@example.com" }).firestore();
  const coAdminDb = testEnv.authenticatedContext(CO_ADMIN_UID, { email: "coadmin@example.com" }).firestore();
  const partnerADb = testEnv.authenticatedContext(PARTNER_A_UID, { email: "partnera@example.com" }).firestore();
  const partnerBDb = testEnv.authenticatedContext(PARTNER_B_UID, { email: "partnerb@example.com" }).firestore();

  await assertSucceeds(
    creatorDb.collection("households").doc(hhId).set({
      householdId: hhId,
      ownerUid: ALICE_UID,
      createdByUid: ALICE_UID,
      name: "Ownership Lock Family",
      memberUids: [ALICE_UID, CO_ADMIN_UID, PARTNER_A_UID, PARTNER_B_UID],
      adminUids: [ALICE_UID, CO_ADMIN_UID],
      createdAt: created,
      updatedAt: created,
    })
  );

  const creatorHh = creatorDb.collection("households").doc(hhId);
  const coAdminHh = coAdminDb.collection("households").doc(hhId);
  const partnerAHh = partnerADb.collection("households").doc(hhId);
  const partnerBHh = partnerBDb.collection("households").doc(hhId);

  // 1. Partner A cannot spoof createdByUid on create
  await assertFails(
    partnerAHh.collection("expenses").doc("exp_spoof").set({
      userId: PARTNER_A_UID,
      localId: 101,
      title: "Spoofed Bill",
      amount: 99.0,
      category: "Utilities",
      dueDayOfMonth: 5,
      autoPay: false,
      paidThisMonth: false,
      ownershipScope: "JOINT",
      ownerLabel: "Shared",
      createdByUid: PARTNER_B_UID,
      createdByName: "Partner B",
      createdAt: created,
      updatedAt: created,
    })
  );

  // 2. Partner A creates a shared bill with their own createdByUid -> succeeds
  await assertSucceeds(
    partnerAHh.collection("expenses").doc("exp_partner_a").set({
      userId: PARTNER_A_UID,
      localId: 102,
      title: "Internet Fiber",
      amount: 75.0,
      category: "Utilities",
      dueDayOfMonth: 12,
      autoPay: true,
      paidThisMonth: false,
      ownershipScope: "JOINT",
      ownerLabel: "Shared",
      createdByUid: PARTNER_A_UID,
      createdByName: "Partner A",
      createdAt: created,
      updatedAt: created,
    })
  );

  // 3. Partner A CAN update their own bill while preserving createdByUid, but CANNOT alter createdByUid
  await assertSucceeds(
    partnerAHh.collection("expenses").doc("exp_partner_a").update({
      paidThisMonth: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    partnerAHh.collection("expenses").doc("exp_partner_a").update({
      createdByUid: PARTNER_B_UID,
      updatedAt: new Date(Date.now() - 900),
    })
  );

  // 4. Non-creator Partner B is strictly DENIED updating or deleting Partner A's bill
  await assertFails(
    partnerBHh.collection("expenses").doc("exp_partner_a").update({
      amount: 10.0,
      updatedAt: new Date(Date.now() - 800),
    })
  );
  await assertFails(partnerBHh.collection("expenses").doc("exp_partner_a").delete());

  // 5. Legacy item (no createdByUid) created before tracking: Partner A & B are DENIED update/delete; Co-Admin SUCCEEDS
  await assertSucceeds(
    creatorHh.collection("wishlistItems").doc("wish_legacy_1").set({
      userId: ALICE_UID,
      localId: 201,
      title: "Legacy Patio Set",
      price: 600.0,
      linkUrl: "",
      photoUri: "",
      priority: "MEDIUM",
      targetDateMillis: Date.now() + 86400000,
      category: "Home",
      savingsGoal: false,
      purchased: false,
      notes: "Pre-tracking item",
      createdAtMillis: now,
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertFails(
    partnerAHh.collection("wishlistItems").doc("wish_legacy_1").update({
      price: 500.0,
      updatedAt: new Date(Date.now() - 700),
    })
  );
  await assertFails(partnerAHh.collection("wishlistItems").doc("wish_legacy_1").delete());
  await assertSucceeds(
    coAdminHh.collection("wishlistItems").doc("wish_legacy_1").update({
      price: 550.0,
      updatedAt: new Date(Date.now() - 600),
    })
  );

  // 6. Co-Admin (non-creator Household Admin) CAN modify/delete Partner A's item and perform full shared + Home Bank reset
  await assertSucceeds(
    coAdminHh.collection("expenses").doc("exp_partner_a").update({
      amount: 80.0,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertSucceeds(coAdminHh.collection("expenses").doc("exp_partner_a").delete());
  await assertSucceeds(coAdminHh.collection("wishlistItems").doc("wish_legacy_1").delete());

  // Partner A can delete their own newly created record
  await assertSucceeds(
    partnerAHh.collection("reminders").doc("rem_partner_a").set({
      userId: PARTNER_A_UID,
      localId: 301,
      title: "Water Bill Reminder",
      reminderType: "TRANSFER",
      amount: 55.0,
      dayOfMonth: 18,
      targetAccountNotes: "",
      completedThisMonth: false,
      enabled: true,
      createdByUid: PARTNER_A_UID,
      createdByName: "Partner A",
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertFails(partnerBHh.collection("reminders").doc("rem_partner_a").delete());
  await assertSucceeds(partnerAHh.collection("reminders").doc("rem_partner_a").delete());
});

test("Household App Branding: Admin-only appBrandName & appIconPreset update with strict validation", async () => {
  const HOUSEHOLD_ID = "hh_branding_1";
  const CO_ADMIN_UID = "co_admin_branding";
  const PARTNER_UID = "partner_branding";
  const created = new Date(Date.now() - 10000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("households").doc(HOUSEHOLD_ID).set({
      householdId: HOUSEHOLD_ID,
      ownerUid: ALICE_UID,
      createdByUid: ALICE_UID,
      name: "Sillah Family",
      shortId: "BRND01",
      memberUids: [ALICE_UID, CO_ADMIN_UID, PARTNER_UID],
      adminUids: [ALICE_UID, CO_ADMIN_UID],
      createdAt: created,
      updatedAt: created,
    });
  });

  const creatorDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const coAdminDb = testEnv.authenticatedContext(CO_ADMIN_UID).firestore();
  const partnerDb = testEnv.authenticatedContext(PARTNER_UID).firestore();
  const outsiderDb = testEnv.authenticatedContext(BOB_UID).firestore();

  // 1. Creator / Admin can update appBrandName and appIconPreset
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "Sillah Wealth",
      appIconPreset: "CHAMPAGNE_GOLD",
      updatedAt: new Date(Date.now() - 2000),
    })
  );

  // 2. Co-Admin can also update branding
  await assertSucceeds(
    coAdminDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "Family Vault",
      appIconPreset: "OBSIDIAN_VAULT",
      updatedAt: new Date(Date.now() - 1500),
    })
  );

  // 3. Household member (Partner) CAN read synced branding but CANNOT modify it
  await assertSucceeds(partnerDb.collection("households").doc(HOUSEHOLD_ID).get());
  await assertFails(
    partnerDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "Partner Override",
      appIconPreset: "WARM_IVORY",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // 4. Outsider cannot read or write branding
  await assertFails(outsiderDb.collection("households").doc(HOUSEHOLD_ID).get());
  await assertFails(
    outsiderDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "Hacked",
      updatedAt: new Date(Date.now() - 900),
    })
  );

  // 5. Invalid icon preset, oversized name (>24 chars), or blank name rejected even for Admin
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appIconPreset: "INVALID_ICON_STYLE",
      updatedAt: new Date(Date.now() - 800),
    })
  );
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "TwentyFourCharBrandName!",
      updatedAt: new Date(Date.now() - 750),
    })
  );
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "TwentyFiveCharBrandName!!",
      updatedAt: new Date(Date.now() - 700),
    })
  );
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "",
      updatedAt: new Date(Date.now() - 600),
    })
  );

  // 6. Admin & Co-Admin can upload and clear custom appLogoBase64, and non-admin member reads the synced branding
  const sampleLogoB64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appBrandName: "Sillah Wealth",
      appIconPreset: "CHAMPAGNE_GOLD",
      appLogoBase64: sampleLogoB64,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  const partnerReadSnap = await assertSucceeds(
    partnerDb.collection("households").doc(HOUSEHOLD_ID).get()
  );
  if (
    partnerReadSnap.data().appBrandName !== "Sillah Wealth" ||
    partnerReadSnap.data().appIconPreset !== "CHAMPAGNE_GOLD" ||
    partnerReadSnap.data().appLogoBase64 !== sampleLogoB64
  ) {
    throw new Error("Non-admin household member failed to read synced branding fields");
  }

  // 7. Partner (non-Admin) & outsider CANNOT upload, overwrite, or clear appLogoBase64 / appBrandName
  await assertFails(
    partnerDb.collection("households").doc(HOUSEHOLD_ID).update({
      appLogoBase64: "",
      updatedAt: new Date(Date.now() - 450),
    })
  );
  await assertFails(
    coAdminDb.collection("households").doc(HOUSEHOLD_ID).update({
      appLogoBase64: "",
      updatedAt: new Date(Date.now() - 400),
    }).then(() =>
      partnerDb.collection("households").doc(HOUSEHOLD_ID).update({
        appLogoBase64: sampleLogoB64,
        updatedAt: new Date(Date.now() - 300),
      })
    )
  );
  await assertFails(
    outsiderDb.collection("households").doc(HOUSEHOLD_ID).update({
      appLogoBase64: sampleLogoB64,
      updatedAt: new Date(Date.now() - 250),
    })
  );

  // 8. Oversized appLogoBase64 (> 140000 chars) or non-string rejected even for Admin
  const oversizedLogo = "A".repeat(140001);
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appLogoBase64: oversizedLogo,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      appLogoBase64: 12345,
      updatedAt: new Date(Date.now() - 150),
    })
  );
});

test("FinancialProfile synced planning defaults: valid bounds succeed and invalid values fail", async () => {
  const OWNER_ID = "owner_planning_sync";
  const HOUSEHOLD_ID = "hh_planning_sync";
  const ownerDb = testEnv.authenticatedContext(OWNER_ID).firestore();

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("households").doc(HOUSEHOLD_ID).set({
      id: HOUSEHOLD_ID,
      name: "Planning Sync Home",
      creatorUid: OWNER_ID,
      memberUids: [OWNER_ID],
      adminUids: [OWNER_ID],
      createdAt: new Date(Date.now() - 10000),
      updatedAt: new Date(Date.now() - 10000),
    });
  });

  const createdAt = new Date(Date.now() - 5000);
  const baseProfile = {
    userId: OWNER_ID,
    householdName: "Sync Family",
    monthlySalary: 4200,
    existingSavings: 2500,
    targetEmergencyMonths: 6,
    unplannedBufferPercent: 10,
    discretionaryBudgetCap: 350,
    currencySymbol: "€",
    partner1Name: "Alex",
    partner1IsVariable: false,
    partner1MinIncome: 2200,
    partner1ExpectedIncome: 2200,
    partner2Name: "Sam",
    partner2IsVariable: false,
    partner2MinIncome: 2000,
    partner2ExpectedIncome: 2000,
    defaultHorizonMonths: 48,
    monthlyReviewDay: 15,
    autoSyncBankBalanceOnCheckIn: true,
    createdAt,
    updatedAt: new Date(Date.now() - 2000),
  };

  const userProfileRef = ownerDb
    .collection("users")
    .doc(OWNER_ID)
    .collection("profiles")
    .doc("main");

  // 1. User-scoped profile create & update with valid planning defaults succeeds
  await assertSucceeds(userProfileRef.set(baseProfile));

  await assertSucceeds(
    userProfileRef.update({
      currencySymbol: "$",
      defaultHorizonMonths: 24,
      monthlyReviewDay: 28,
      autoSyncBankBalanceOnCheckIn: false,
      updatedAt: new Date(Date.now() - 1500),
    })
  );

  // 2. Household-scoped profile write with valid planning defaults succeeds
  const hhProfileRef = ownerDb
    .collection("households")
    .doc(HOUSEHOLD_ID)
    .collection("profiles")
    .doc("main");

  await assertSucceeds(
    hhProfileRef.set({
      ...baseProfile,
      defaultHorizonMonths: 36,
      monthlyReviewDay: 5,
      autoSyncBankBalanceOnCheckIn: true,
      updatedAt: new Date(Date.now() - 1400),
    })
  );

  // 3. Out-of-range horizon (< 12 or > 60), review day (< 1 or > 28), or wrong type rejected
  await assertFails(
    userProfileRef.update({
      defaultHorizonMonths: 6,
      updatedAt: new Date(Date.now() - 1300),
    })
  );
  await assertFails(
    userProfileRef.update({
      defaultHorizonMonths: 120,
      updatedAt: new Date(Date.now() - 1200),
    })
  );
  await assertFails(
    userProfileRef.update({
      monthlyReviewDay: 31,
      updatedAt: new Date(Date.now() - 1100),
    })
  );
  await assertFails(
    userProfileRef.update({
      monthlyReviewDay: 0,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    userProfileRef.update({
      autoSyncBankBalanceOnCheckIn: "yes",
      updatedAt: new Date(Date.now() - 900),
    })
  );
});

test("AccountTransactions updates, RecurringDeposits nextPayDateMillis, and CsvImports CRUD rules", async () => {
  const OWNER_ID = "owner_csv_income";
  const VIEWER_ID = "viewer_csv_income";
  const OUTSIDER_ID = "outsider_csv_income";
  const HH_ID = "hh_csv_income";

  const ownerDb = testEnv.authenticatedContext(OWNER_ID).firestore();
  const viewerDb = testEnv.authenticatedContext(VIEWER_ID).firestore();
  const outsiderDb = testEnv.authenticatedContext(OUTSIDER_ID).firestore();
  const createdAt = new Date(Date.now() - 10000);
  const updatedAt = new Date(Date.now() - 2000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("households").doc(HH_ID).set({
      id: HH_ID,
      householdId: HH_ID,
      name: "CSV & Income Test Home",
      ownerUid: OWNER_ID,
      createdByUid: OWNER_ID,
      memberUids: [OWNER_ID, VIEWER_ID],
      adminUids: [OWNER_ID],
      createdAt,
      updatedAt: createdAt,
    });
    await db
      .collection("households")
      .doc(HH_ID)
      .collection("accessMembers")
      .doc(VIEWER_ID)
      .set({
        householdId: HH_ID,
        userId: VIEWER_ID,
        memberId: VIEWER_ID,
        displayName: "Viewer Child",
        role: "VIEWER",
        canManageAccountsAndDeposits: false,
        canEditExpenses: false,
        canManageGoals: false,
        createdAt,
        updatedAt: createdAt,
      });
  });

  // 1. AccountTransaction create & edit (amount, date, note, account) succeeds for owner
  const userTxRef = ownerDb
    .collection("users")
    .doc(OWNER_ID)
    .collection("accountTransactions")
    .doc("tx_income_1");

  const baseTx = {
    userId: OWNER_ID,
    txId: "tx_income_1",
    accountId: "acc_checking_1",
    direction: "DEPOSIT",
    category: "PAYCHECK",
    amountCents: 250000,
    note: "Initial Paycheck",
    timestampMillis: Date.now() - 86400000,
    createdAt,
    updatedAt,
  };
  await assertSucceeds(userTxRef.set(baseTx));

  await assertSucceeds(
    userTxRef.update({
      amountCents: 275000,
      note: "Updated Paycheck With Bonus",
      timestampMillis: Date.now() - 172800000,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Immutable txId / createdAt cannot be modified on update
  await assertFails(
    userTxRef.update({
      txId: "tx_hijacked",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    userTxRef.update({
      createdAt: new Date(Date.now() - 100),
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Household AccountTransaction edit allowed for owner, denied for viewer & outsider
  const hhTxRef = ownerDb
    .collection("households")
    .doc(HH_ID)
    .collection("accountTransactions")
    .doc("tx_hh_income_1");
  await assertSucceeds(hhTxRef.set({ ...baseTx, txId: "tx_hh_income_1" }));
  await assertSucceeds(
    hhTxRef.update({
      amountCents: 290000,
      note: "Adjusted Date & Amount",
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    viewerDb
      .collection("households")
      .doc(HH_ID)
      .collection("accountTransactions")
      .doc("tx_hh_income_1")
      .update({
        amountCents: 100,
        updatedAt: new Date(Date.now() - 500),
      })
  );
  await assertFails(
    outsiderDb
      .collection("households")
      .doc(HH_ID)
      .collection("accountTransactions")
      .doc("tx_hh_income_1")
      .update({
        amountCents: 100,
        updatedAt: new Date(Date.now() - 500),
      })
  );

  // 2. RecurringDeposit optional nextPayDateMillis validation
  const depRef = ownerDb
    .collection("users")
    .doc(OWNER_ID)
    .collection("recurringDeposits")
    .doc("dep_dated_1");
  const baseDep = {
    userId: OWNER_ID,
    depositId: "dep_dated_1",
    title: "Biweekly Salary",
    targetAccountId: "acc_checking_1",
    amountCents: 220000,
    frequency: "BIWEEKLY",
    nextPayDayOfMonth: 15,
    nextPayDateMillis: Date.now() + 86400000 * 7,
    ownerLabel: "Owner",
    isVariable: false,
    expectedAmountCents: 220000,
    isEnabled: true,
    updatedAtMillis: Date.now(),
    createdAt,
    updatedAt,
  };
  await assertSucceeds(depRef.set(baseDep));
  await assertFails(
    depRef.update({
      nextPayDateMillis: "2026-12-01",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // 3. csvImports subcollections are removed and denied by default
  await assertFails(
    ownerDb
      .collection("users")
      .doc(OWNER_ID)
      .collection("csvImports")
      .doc("csv_imp_1")
      .set({ userId: OWNER_ID, importId: "csv_imp_1", fileName: "removed.csv" })
  );
  await assertFails(
    ownerDb
      .collection("households")
      .doc(HH_ID)
      .collection("csvImports")
      .doc("csv_imp_1")
      .set({ userId: OWNER_ID, importId: "csv_imp_1", fileName: "removed.csv" })
  );
});

test("MonthlyCheckIn spending summary fields: valid create/update and bounds enforcement", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const checkInRef = aliceDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("checkIns")
    .doc("item_spending_1");

  await assertSucceeds(
    checkInRef.set({
      userId: ALICE_UID,
      localId: 77,
      monthYearLabel: "Oct 2026",
      timestampMillis: Date.now() - 1000,
      plannedCombinedIncome: 4800.0,
      actualPartner1Income: 3000.0,
      actualPartner2Income: 1800.0,
      actualCombinedIncome: 4800.0,
      incomeWasConsistent: true,
      plannedSavingsBalance: 3500.0,
      actualVerifiedBankBalance: 3800.0,
      balanceVariance: 300.0,
      linkedTransferAmount: 600.0,
      actualRecurringSpending: 1450.5,
      actualOneTimeSpending: 412.25,
      topSpendingCategoriesSummary: "Groceries, Dining, Utilities",
      reviewNotes: "CSV monthly spending breakdown",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    checkInRef.update({
      actualRecurringSpending: 1500.0,
      actualOneTimeSpending: 380.0,
      topSpendingCategoriesSummary: "Groceries, Utilities",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Negative one-time spending rejected
  await assertFails(
    checkInRef.update({
      actualOneTimeSpending: -10.0,
      updatedAt: new Date(Date.now() - 250),
    })
  );
});

test("Database audit hardening: wishlist documentUri/documentName, scope/ownerUid, household subcollection allowlists, self-rejoin, and unlocked jar updates", async () => {
  const OWNER_ID = "audit_owner_uid";
  const PARTNER_ID = "audit_partner_uid";
  const HH_ID = "hh_audit_hardening_1";
  const ownerDb = testEnv.authenticatedContext(OWNER_ID).firestore();
  const partnerDb = testEnv.authenticatedContext(PARTNER_ID).firestore();
  const created = new Date(Date.now() - 10000);
  const updated = new Date(Date.now() - 2000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("households").doc(HH_ID).set({
      householdId: HH_ID,
      ownerUid: OWNER_ID,
      name: "Audit Household",
      memberUids: [OWNER_ID, PARTNER_ID],
      adminUids: [OWNER_ID],
      createdAt: created,
      updatedAt: created,
    });
    const baseAccess = (memberId, overrides) => ({
      householdId: HH_ID,
      memberId,
      linkedAuthUid: memberId,
      displayName: memberId,
      email: `${memberId}@example.com`,
      memberCategory: "SPOUSE",
      age: 30,
      isSignedInAccount: true,
      isHouseholdCreator: false,
      accessRole: "PARTNER",
      hasCustomOverrides: false,
      canEditHouseholdProfile: true,
      canManageAccountsAndDeposits: true,
      canEditBillsAndExpenses: true,
      canEditGoalsAndCards: true,
      canManageJarsAndAllowances: false,
      canApproveRequests: false,
      canManageMembersAndPermissions: false,
      requireApprovalForWithdrawals: false,
      autonomousSpendLimitCents: 10000,
      lockSaveAndGiveJars: false,
      hideHouseholdBankBalances: false,
      canSubmitApprovalRequests: true,
      updatedAtMillis: Date.now(),
      memberUids: [OWNER_ID, PARTNER_ID],
      createdAt: created,
      updatedAt: created,
      ...overrides,
    });
    await db.collection("households").doc(HH_ID).collection("accessMembers").doc(OWNER_ID).set(
      baseAccess(OWNER_ID, {
        isHouseholdCreator: true,
        accessRole: "ADMIN",
        canManageJarsAndAllowances: true,
        canApproveRequests: true,
        canManageMembersAndPermissions: true,
        autonomousSpendLimitCents: -1,
      })
    );
    await db.collection("households").doc(HH_ID).collection("accessMembers").doc(PARTNER_ID).set(
      baseAccess(PARTNER_ID, {})
    );
  });

  const ownerHh = ownerDb.collection("households").doc(HH_ID);
  const partnerHh = partnerDb.collection("households").doc(HH_ID);

  // 1. WishlistItem with documentUri, documentName, scope, and ownerUid succeeds
  const wishRef = ownerHh.collection("wishlistItems").doc("item_doc_attach_1");
  await assertSucceeds(
    wishRef.set({
      userId: OWNER_ID,
      localId: 501,
      title: "Passport Renewal Fund",
      price: 320.0,
      linkUrl: "",
      photoUri: "",
      priority: "HIGH",
      targetDateMillis: Date.now() + 86400000 * 30,
      category: "Travel",
      savingsGoal: true,
      purchased: false,
      notes: "Receipt PDF attached",
      createdAtMillis: Date.now() - 5000,
      startDateMillis: Date.now() - 5000,
      durationType: "FIXED_MONTHS",
      mainSavingAccount: "Vault Savings",
      priorityOrder: 1,
      monthlyCapAmount: 80.0,
      documentUri: "content://com.example.docs/passport_quote.pdf",
      documentName: "passport_quote.pdf",
      scope: "FAMILY_SHARED",
      ownerUid: OWNER_ID,
      createdByUid: OWNER_ID,
      createdByName: "Owner",
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    wishRef.update({
      documentName: "passport_quote_v2.pdf",
      updatedAt: updated,
    })
  );

  // Unknown extra field or invalid scope rejected on household subcollections
  await assertFails(
    ownerHh.collection("wishlistItems").doc("item_extra_field").set({
      userId: OWNER_ID,
      localId: 502,
      title: "Bad Extra Field",
      price: 50.0,
      linkUrl: "",
      photoUri: "",
      priority: "LOW",
      targetDateMillis: Date.now() + 86400000,
      category: "Other",
      savingsGoal: false,
      purchased: false,
      notes: "",
      createdAtMillis: Date.now(),
      unexpectedRogueKey: "nope",
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertFails(
    ownerHh.collection("expenses").doc("exp_bad_scope").set({
      userId: OWNER_ID,
      localId: 503,
      title: "Bad Scope Bill",
      amount: 45.0,
      category: "Utilities",
      dueDayOfMonth: 12,
      autoPay: false,
      paidThisMonth: false,
      scope: "PUBLIC_EVERYONE",
      createdAt: created,
      updatedAt: created,
    })
  );

  // 2. Non-admin Partner self-rejoin update succeeds when permissions are unchanged, fails on escalation
  const partnerAccessRef = partnerHh.collection("accessMembers").doc(PARTNER_ID);
  await assertSucceeds(
    partnerAccessRef.update({
      displayName: "Partner Updated Name",
      email: "partner.new@example.com",
      updatedAtMillis: Date.now(),
      updatedAt: updated,
    })
  );
  await assertFails(
    partnerAccessRef.update({
      accessRole: "ADMIN",
      canManageMembersAndPermissions: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // 3. Home Bank unlocked jar balance/hold update succeeds for unrestricted Partner; admin metadata edit fails
  const openJarRef = ownerHh.collection("homeBankAccounts").doc("jar_open_partner");
  const lockedJarRef = ownerHh.collection("homeBankAccounts").doc("jar_locked_partner");
  const jarBase = (name, locked) => ({
    householdId: HH_ID,
    ownerMemberId: PARTNER_ID,
    name,
    accountType: locked ? "SAVE_JAR" : "SPEND_JAR",
    balanceCents: 15000,
    pendingHoldCents: 0,
    interestRateMonthly: 0.0,
    isLocked: locked,
    updatedAtMillis: Date.now(),
    memberUids: [OWNER_ID, PARTNER_ID],
    scope: "FAMILY_SHARED",
    ownerUid: OWNER_ID,
    createdByUid: OWNER_ID,
    createdByName: "Owner",
    createdAt: created,
    updatedAt: created,
  });
  await assertSucceeds(openJarRef.set(jarBase("Partner Spend", false)));
  await assertSucceeds(lockedJarRef.set(jarBase("Partner Save", true)));

  await assertSucceeds(
    partnerHh.collection("homeBankAccounts").doc("jar_open_partner").update({
      balanceCents: 12000,
      pendingHoldCents: 1000,
      updatedAtMillis: Date.now(),
      updatedAt: updated,
    })
  );
  await assertFails(
    partnerHh.collection("homeBankAccounts").doc("jar_open_partner").update({
      name: "Renamed Without Admin",
      balanceCents: 11000,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    partnerHh.collection("homeBankAccounts").doc("jar_locked_partner").update({
      balanceCents: 10000,
      updatedAtMillis: Date.now(),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("Admin Governance Sync: rules (member-readable, admin-writable), security & immutable audit log (admin-only), unified accessMembers", async () => {
  const HH_ID = "hh_admin_gov_01";
  const ADMIN_ID = "admin_gov_01";
  const MEMBER_ID = "member_gov_02";
  const OUTSIDER_ID = "outsider_gov_03";
  const created = new Date(Date.now() - 6000);
  const updated = new Date(Date.now() - 2000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("households").doc(HH_ID).set({
      householdId: HH_ID,
      ownerUid: ADMIN_ID,
      createdByUid: ADMIN_ID,
      name: "Governance Family",
      memberUids: [ADMIN_ID, MEMBER_ID],
      adminUids: [ADMIN_ID],
      createdAt: created,
      updatedAt: created,
    });
    await db
      .collection("households")
      .doc(HH_ID)
      .collection("accessMembers")
      .doc(MEMBER_ID)
      .set({
        householdId: HH_ID,
        memberId: MEMBER_ID,
        linkedAuthUid: MEMBER_ID,
        displayName: "Teen Member",
        email: "teen@example.com",
        memberCategory: "TEEN",
        age: 16,
        isSignedInAccount: true,
        isHouseholdCreator: false,
        accessRole: "TEEN",
        hasCustomOverrides: false,
        canEditHouseholdProfile: false,
        canManageAccountsAndDeposits: false,
        canEditBillsAndExpenses: false,
        canEditGoalsAndCards: false,
        canManageJarsAndAllowances: false,
        canApproveRequests: false,
        canManageMembersAndPermissions: false,
        requireApprovalForWithdrawals: true,
        autonomousSpendLimitCents: 2000,
        lockSaveAndGiveJars: true,
        hideHouseholdBankBalances: true,
        canSubmitApprovalRequests: true,
        canViewAccountsHub: true,
        canViewGoalsHub: true,
        canViewPocketMoneyHub: true,
        canViewReportsHub: false,
        canEditOthersEntries: false,
        canDeleteItems: false,
        updatedAtMillis: Date.now(),
        memberUids: [ADMIN_ID, MEMBER_ID],
        createdAt: created,
        updatedAt: created,
      });
  });

  const adminDb = testEnv.authenticatedContext(ADMIN_ID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_ID).firestore();
  const outsiderDb = testEnv.authenticatedContext(OUTSIDER_ID).firestore();
  const ownerDb = testEnv
    .authenticatedContext("app_owner_uid_gov", {
      email: "emmanuelsillah19@gmail.com",
      email_verified: true,
    })
    .firestore();

  const rulesPayload = {
    householdId: HH_ID,
    reserveTargetMonths: 6,
    creditUtilizationAlertPercent: 25,
    highTransactionAlertDollars: 400.0,
    lowCheckingFloorDollars: 350.0,
    enableAutoRollover: true,
    enableDuplicateDetection: true,
    enableStrictBudgetFreezeWarnings: true,
    enableAiAdvisorFeature: true,
    enableReceiptScanFeature: true,
    categoryMonthlyCaps: { "Food & Groceries": 700.0, Subscriptions: 90.0 },
    merchantRules: [
      {
        id: "rule_1",
        keyword: "costco",
        targetBillCategory: "Food & Groceries",
        targetLedgerCategoryName: "UNPLANNED_EXPENSE",
        isEnabled: true,
      },
    ],
    updatedByUid: ADMIN_ID,
    updatedByName: "Household Admin",
    updatedAtMillis: Date.now(),
    createdAt: created,
    updatedAt: created,
  };

  // Non-admin member cannot create governance/rules
  await assertFails(
    memberDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("rules")
      .set({ ...rulesPayload, updatedByUid: MEMBER_ID })
  );

  // Admin creates & updates governance/rules
  await assertSucceeds(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("rules")
      .set(rulesPayload)
  );
  await assertSucceeds(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("rules")
      .update({
        reserveTargetMonths: 4,
        updatedByUid: ADMIN_ID,
        updatedByName: "Household Admin",
        updatedAtMillis: Date.now(),
        updatedAt: updated,
      })
  );

  // Household member can read governance/rules, outsider denied
  await assertSucceeds(
    memberDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("rules")
      .get()
  );
  await assertFails(
    outsiderDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("rules")
      .get()
  );
  // Non-admin cannot list governance collection (prevents discovering security doc)
  await assertFails(
    memberDb.collection("households").doc(HH_ID).collection("governance").get()
  );

  // Admin creates & reads governance/security; non-admin member denied read & write
  const securityPayload = {
    householdId: HH_ID,
    blockedUsers: [
      {
        id: "blk_1",
        uid: "bad_uid",
        email: "bad@example.com",
        displayName: "Blocked User",
        reason: "Revoked",
        blockedAtMillis: Date.now(),
      },
    ],
    strictDeleteConfirmations: true,
    updatedByUid: ADMIN_ID,
    updatedByName: "Household Admin",
    updatedAtMillis: Date.now(),
    createdAt: created,
    updatedAt: created,
  };
  await assertSucceeds(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("security")
      .set(securityPayload)
  );
  await assertSucceeds(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("security")
      .get()
  );
  await assertFails(
    memberDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("security")
      .get()
  );
  await assertFails(
    memberDb
      .collection("households")
      .doc(HH_ID)
      .collection("governance")
      .doc("security")
      .update({
        strictDeleteConfirmations: false,
        updatedByUid: MEMBER_ID,
        updatedByName: "Teen",
        updatedAtMillis: Date.now(),
        updatedAt: updated,
      })
  );

  // Admin creates & lists immutable adminAuditLog; updates/deletes denied to Admin, read/write denied to non-admin
  const auditEntry = {
    entryId: "audit_001",
    householdId: HH_ID,
    category: "RULES",
    title: "Updated Reserve Target",
    detail: "Changed emergency reserve target to 4 months",
    actorUid: ADMIN_ID,
    actorName: "Household Admin",
    timestampMillis: Date.now(),
    createdAt: created,
  };
  await assertSucceeds(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("adminAuditLog")
      .doc("audit_001")
      .set(auditEntry)
  );
  await assertSucceeds(
    adminDb.collection("households").doc(HH_ID).collection("adminAuditLog").get()
  );
  await assertFails(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("adminAuditLog")
      .doc("audit_001")
      .update({ title: "Tampered" })
  );
  await assertFails(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("adminAuditLog")
      .doc("audit_001")
      .delete()
  );
  await assertFails(
    memberDb.collection("households").doc(HH_ID).collection("adminAuditLog").get()
  );
  await assertFails(
    memberDb
      .collection("households")
      .doc(HH_ID)
      .collection("adminAuditLog")
      .doc("audit_002")
      .set({ ...auditEntry, entryId: "audit_002", actorUid: MEMBER_ID })
  );
  // App Owner can clean up audit entries
  await assertSucceeds(
    ownerDb
      .collection("households")
      .doc(HH_ID)
      .collection("adminAuditLog")
      .doc("audit_001")
      .delete()
  );

  // Unified accessMembers: Admin can update hub visibility & edit/delete flags; non-admin cannot escalate them
  await assertSucceeds(
    adminDb
      .collection("households")
      .doc(HH_ID)
      .collection("accessMembers")
      .doc(MEMBER_ID)
      .update({
        canViewReportsHub: true,
        canEditOthersEntries: false,
        canDeleteItems: false,
        updatedAtMillis: Date.now(),
        updatedAt: updated,
      })
  );
  await assertFails(
    memberDb
      .collection("households")
      .doc(HH_ID)
      .collection("accessMembers")
      .doc(MEMBER_ID)
      .update({
        canDeleteItems: true,
        updatedAtMillis: Date.now(),
        updatedAt: new Date(Date.now() - 1000),
      })
  );
});

