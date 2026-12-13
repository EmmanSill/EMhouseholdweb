const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const CREATOR_UID = "alice_creator_123";
const MEMBER_UID = "bob_member_456";
const INTRUDER_UID = "intruder_999";
const HOUSEHOLD_ID = "house_alice_123";
const FAMILY_CODE = "FAM-8K4P2W";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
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

async function seedCreatorHouseholdAndCode() {
  const created = new Date(Date.now() - 5000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.collection("households").doc(HOUSEHOLD_ID).set({
      ownerId: CREATOR_UID,
      householdName: "Alice's Household",
      inviteCode: FAMILY_CODE,
      memberUids: [CREATOR_UID],
      memberNames: ["Alice Rivera"],
      createdAt: created,
      updatedAt: created,
    });
    await db.collection("household_codes").doc(FAMILY_CODE).set({
      code: FAMILY_CODE,
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      ownerId: CREATOR_UID,
      createdAt: created,
      updatedAt: created,
    });
    await db.collection("household_memberships").doc(`${HOUSEHOLD_ID}_${CREATOR_UID}`).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      inviteCode: FAMILY_CODE,
      ownerId: CREATOR_UID,
      userId: CREATOR_UID,
      displayName: "Alice Rivera",
      email: "alice@example.com",
      role: "Creator",
      status: "approved",
      approvedAt: created,
      createdAt: created,
      updatedAt: created,
    });
  });
}

test("Unauthenticated user: denied across all collections", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("household_groceries").get());
  await assertFails(unauthDb.collection("households").get());
  await assertFails(unauthDb.collection("household_codes").doc(FAMILY_CODE).get());
  await assertFails(unauthDb.collection("household_memberships").get());
});

test("Unique family code directory: exact get succeeds, list scraping denied, only creator manages code", async () => {
  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const now = new Date(Date.now() - 1000);

  // Creator reserves unique family code
  await assertSucceeds(
    creatorDb.collection("household_codes").doc(FAMILY_CODE).set({
      code: FAMILY_CODE,
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      ownerId: CREATOR_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Any signed-in member can look up an exact code by document ID
  await assertSucceeds(memberDb.collection("household_codes").doc(FAMILY_CODE).get());

  // Listing/scraping all codes is strictly denied
  await assertFails(memberDb.collection("household_codes").get());
  await assertFails(creatorDb.collection("household_codes").get());

  // Non-creator cannot modify or delete another household's code
  await assertFails(
    memberDb.collection("household_codes").doc(FAMILY_CODE).update({
      householdName: "Hijacked",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(memberDb.collection("household_codes").doc(FAMILY_CODE).delete());
});

test("Join request & creator approval lifecycle: pending -> approved works; self-approval & non-creator approval blocked", async () => {
  await seedCreatorHouseholdAndCode();

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const now = new Date(Date.now() - 1000);
  const membershipDocId = `${HOUSEHOLD_ID}_${MEMBER_UID}`;

  // Member CANNOT self-approve on create
  await assertFails(
    memberDb.collection("household_memberships").doc(membershipDocId).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      inviteCode: FAMILY_CODE,
      ownerId: CREATOR_UID,
      userId: MEMBER_UID,
      displayName: "Bob Rivera",
      email: "bob@example.com",
      role: "Partner",
      status: "approved",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Member CANNOT join with a bogus code
  await assertFails(
    memberDb.collection("household_memberships").doc(membershipDocId).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      inviteCode: "FAM-BOGUS9",
      ownerId: CREATOR_UID,
      userId: MEMBER_UID,
      displayName: "Bob Rivera",
      email: "bob@example.com",
      role: "Partner",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Member CANNOT self-add directly into /households/{id}
  await assertFails(
    memberDb.collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: [CREATOR_UID, MEMBER_UID],
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Member submits valid 'pending' request with real family code
  await assertSucceeds(
    memberDb.collection("household_memberships").doc(membershipDocId).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      inviteCode: FAMILY_CODE,
      ownerId: CREATOR_UID,
      userId: MEMBER_UID,
      displayName: "Bob Rivera",
      email: "bob@example.com",
      role: "Partner",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Requester can query own membership; Creator can query household requests; Intruder denied
  await assertSucceeds(
    memberDb.collection("household_memberships").where("userId", "==", MEMBER_UID).get()
  );
  await assertSucceeds(
    creatorDb.collection("household_memberships").where("ownerId", "==", CREATOR_UID).get()
  );
  await assertFails(
    intruderDb.collection("household_memberships").doc(membershipDocId).get()
  );

  // Member CANNOT self-promote pending -> approved; Intruder CANNOT approve
  await assertFails(
    memberDb.collection("household_memberships").doc(membershipDocId).update({
      status: "approved",
      approvedAt: new Date(Date.now() - 200),
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    intruderDb.collection("household_memberships").doc(membershipDocId).update({
      status: "approved",
      approvedAt: new Date(Date.now() - 200),
      updatedAt: new Date(Date.now() - 200),
    })
  );

  // Household Creator approves the pending request and adds member to household
  const approveTime = new Date(Date.now() - 200);
  await assertSucceeds(
    creatorDb.collection("household_memberships").doc(membershipDocId).update({
      status: "approved",
      approvedAt: approveTime,
      updatedAt: approveTime,
    })
  );
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: [CREATOR_UID, MEMBER_UID],
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: approveTime,
    })
  );

  // Once approved, Bob can directly read and list the shared household
  await assertSucceeds(memberDb.collection("households").doc(HOUSEHOLD_ID).get());
  await assertSucceeds(
    memberDb.collection("households").where("memberUids", "array-contains", MEMBER_UID).get()
  );
});

test("Declined requester can re-request pending status; pending requester can cancel own request", async () => {
  await seedCreatorHouseholdAndCode();
  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const membershipDocId = `${HOUSEHOLD_ID}_${MEMBER_UID}`;
  const now = new Date(Date.now() - 2000);

  await assertSucceeds(
    memberDb.collection("household_memberships").doc(membershipDocId).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Alice's Household",
      inviteCode: FAMILY_CODE,
      ownerId: CREATOR_UID,
      userId: MEMBER_UID,
      displayName: "Bob Rivera",
      email: "bob@example.com",
      role: "Partner",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Creator declines
  await assertSucceeds(
    creatorDb.collection("household_memberships").doc(membershipDocId).update({
      status: "declined",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Declined requester can re-submit back to pending (never approved)
  await assertSucceeds(
    memberDb.collection("household_memberships").doc(membershipDocId).update({
      status: "pending",
      displayName: "Bob Rivera",
      email: "bob@example.com",
      role: "Partner",
      inviteCode: FAMILY_CODE,
      householdName: "Alice's Household",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Pending requester can cancel (delete) their own pending request
  await assertSucceeds(
    memberDb.collection("household_memberships").doc(membershipDocId).delete()
  );
});

test("Authenticated co-members: can create, query, and update shared household groceries; non-members denied", async () => {
  const now = new Date(Date.now() - 2000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("household_groceries").doc("item_milk").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      name: "Organic Whole Milk",
      category: "DAIRY",
      quantity: 2.0,
      unit: "gallons",
      estimatedCostCents: 650,
      restockReason: "OUT_OF_STOCK",
      currentStockSnapshot: 0.0,
      minStockSnapshot: 1.0,
      storageLocationName: "Refrigerator • Top Shelf",
      itemPhotoUri: "",
      isPurchased: false,
      addedByMemberName: "Alice Rivera",
      assignedMemberId: MEMBER_UID,
      assignedMemberName: "Bob Rivera",
      purchasedByMemberName: "",
      createdAt: now,
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();

  await assertSucceeds(
    creatorDb.collection("household_groceries").where("memberUids", "array-contains", CREATOR_UID).get()
  );
  await assertSucceeds(
    memberDb.collection("household_groceries").where("memberUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    memberDb.collection("household_groceries").doc("item_milk").update({
      isPurchased: true,
      purchasedByMemberName: "Bob Rivera",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(intruderDb.collection("household_groceries").doc("item_milk").get());
  await assertFails(
    creatorDb.collection("household_groceries").doc("item_milk").update({
      isVerifiedAdmin: true,
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Full household instant sync subcollections: recipes, meals, inventory, movements, waste, profiles, workspace settings", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 2000);
  const memberList = [CREATOR_UID, MEMBER_UID];

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();

  const houseRefCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID);
  const houseRefMember = memberDb.collection("households").doc(HOUSEHOLD_ID);
  const houseRefIntruder = intruderDb.collection("households").doc(HOUSEHOLD_ID);

  // 1. Recipes: creator creates, approved member queries & toggles favorite, intruder denied
  await assertSucceeds(
    houseRefCreator.collection("recipes").doc("rec_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Herb Chicken",
      description: "Roasted chicken",
      category: "DINNER",
      prepTimeMinutes: 15,
      cookTimeMinutes: 25,
      servings: 4,
      difficulty: "Easy",
      estimatedCostCents: 1500,
      instructions: ["Season", "Roast"],
      ingredients: [{ name: "Chicken", amount: 1.5, unit: "lbs", notes: "" }],
      calories: 420,
      proteinGrams: 40,
      carbsGrams: 10,
      fatGrams: 18,
      fiberGrams: 3,
      sodiumMg: 450,
      tags: ["Dinner"],
      favorite: false,
      archived: false,
      notes: "Family fave",
      cardStyleSerialized: "preset=BOTANICAL_TEAL",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseRefMember.collection("recipes").where("memberUids", "array-contains", MEMBER_UID).get()
  );
  // Creator+Admin lock: non-admin co-member cannot edit Alice's recipe; Alice (creator) can
  await assertFails(
    houseRefMember.collection("recipes").doc("rec_1").update({
      favorite: true,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertSucceeds(
    houseRefCreator.collection("recipes").doc("rec_1").update({
      favorite: true,
      photoUri: "https://images.example.com/herb_chicken.jpg",
      photoFileName: "herb_chicken.jpg",
      photoSource: "PDF_CROP",
      syncedPhotoData: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    houseRefCreator.collection("recipes").doc("rec_1").update({
      photoFileName: "a".repeat(121),
      updatedAt: new Date(Date.now() - 450),
    })
  );
  await assertFails(
    houseRefMember.collection("recipes").doc("rec_1").update({
      userId: MEMBER_UID,
      updatedAt: new Date(Date.now() - 400),
    })
  );
  await assertFails(houseRefIntruder.collection("recipes").doc("rec_1").get());
  await assertFails(unauthDb.collection("households").doc(HOUSEHOLD_ID).collection("recipes").get());

  // 2. Planned Meals
  await assertSucceeds(
    houseRefCreator.collection("meals").doc("meal_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      dateString: "2026-11-24",
      mealType: "DINNER",
      recipeId: "rec_1",
      customTitle: "Herb Chicken",
      servings: 4,
      assignedMemberId: `user_${MEMBER_UID}`,
      prepStatus: "NOT_STARTED",
      servingTime: "18:30",
      notes: "",
      reminderLeadMinutes: 30,
      reminderEnabled: true,
      syncedToCalendar: false,
      cardStyleOverride: "",
      cookedByMemberName: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseRefMember.collection("meals").doc("meal_1").update({
      prepStatus: "COOKING",
      cookedByMemberName: "Bob Rivera",
      updatedAt: new Date(Date.now() - 400),
    })
  );
  await assertFails(houseRefIntruder.collection("meals").doc("meal_1").delete());

  // 3. Pantry Inventory + Movements + Waste + Member Profiles
  await assertSucceeds(
    houseRefCreator.collection("inventory").doc("inv_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      name: "Spinach",
      category: "PRODUCE",
      location: "REFRIGERATOR",
      quantity: 2.0,
      unit: "bags",
      minStockLevel: 1.0,
      purchaseDate: "2026-11-22",
      expirationDate: "2026-11-28",
      priceCents: 399,
      barcode: "",
      leftover: false,
      subLocation: "Crisper",
      itemPhotoUri: "",
      locationPhotoUri: "",
      notes: "",
      updatedByMemberName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseRefMember.collection("inventory").doc("inv_1").update({
      quantity: 1.0,
      updatedByMemberName: "Bob Rivera",
      updatedAt: new Date(Date.now() - 400),
    })
  );
  await assertSucceeds(
    houseRefMember.collection("movements").doc("mov_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      itemId: "inv_1",
      itemName: "Spinach",
      changeAmount: -1.0,
      unit: "bags",
      reason: "Used for dinner",
      timestampMillis: Date.now() - 500,
      performedByMemberName: "Bob Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseRefCreator.collection("waste").doc("waste_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      itemName: "Bread",
      quantity: 1.0,
      unit: "loaf",
      reason: "Expired",
      estimatedLossCents: 450,
      timestampMillis: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseRefCreator.collection("profiles").doc(`user_${CREATOR_UID}`).set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      name: "Alice Rivera",
      role: "Creator",
      avatarColorHex: "#10B981",
      portionMultiplier: 1.0,
      allergies: ["Shellfish"],
      dietaryRestrictions: [],
      dislikes: [],
      favoriteFoods: ["Salmon"],
      createdAt: now,
      updatedAt: now,
    })
  );

  // 4. Shared Workspace Settings (doc ID 'settings' only)
  await assertSucceeds(
    houseRefCreator.collection("workspace").doc("settings").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      measurementSystem: "METRIC",
      autoConvertUnits: true,
      currencySymbol: "$",
      defaultMinStockLevel: 1.0,
      defaultCardStyleSerialized: "preset=AUTO_CATEGORY",
      defaultInventoryPrintGroupedByLocation: false,
      defaultShoppingPrintScope: 0,
      includePricesOnPrintedPdfs: true,
      includePhotosOnPrintedPdfs: true,
      weeklyBudgetCents: 17500,
      monthlyBudgetCents: 75000,
      mealRemindersEnabled: true,
      expiryAlertsEnabled: true,
      groceryRemindersEnabled: true,
      breakfastDefaultTime: "08:00",
      lunchDefaultTime: "12:30",
      dinnerDefaultTime: "18:30",
      snackDefaultTime: "15:30",
      defaultMealLeadMinutes: 30,
      expiryWarningHours: 48,
      groceryTripDay: "Saturday",
      groceryTripTime: "10:00",
      autoSyncMealsToGoogleCalendar: false,
      defaultChoresRequireApproval: true,
      autoGenerateMealChores: true,
      choreStreakBonusEnabled: true,
      defaultMaxWearsBeforeWash: 3,
      autoCreateLaundryChoreFromWashQueue: true,
      bodyCareExpiryWarningDays: 45,
      autoSuggestBodyCareRefills: true,
      choreRemindersEnabled: true,
      choreDailyDigestTime: "19:00",
      wardrobeWashRemindersEnabled: true,
      bodyCareRemindersEnabled: true,
      bodyCareDefaultMorningTime: "07:30",
      bodyCareDefaultEveningTime: "21:15",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseRefMember.collection("workspace").doc("settings").update({
      measurementSystem: "KITCHEN_SPOONS",
      weeklyBudgetCents: 20000,
      defaultChoresRequireApproval: false,
      defaultMaxWearsBeforeWash: 4,
      bodyCareExpiryWarningDays: 60,
      choreRemindersEnabled: false,
      bodyCareDefaultMorningTime: "06:30",
      updatedAt: new Date(Date.now() - 300),
    })
  );
  // Out-of-range defaultMaxWearsBeforeWash or unallowed device-local field rejected
  await assertFails(
    houseRefCreator.collection("workspace").doc("settings").update({
      defaultMaxWearsBeforeWash: 99,
      updatedAt: new Date(Date.now() - 250),
    })
  );
  await assertFails(
    houseRefCreator.collection("workspace").doc("settings").update({
      wardrobeDefaultPrivate: true,
      updatedAt: new Date(Date.now() - 240),
    })
  );
  await assertFails(
    houseRefIntruder.collection("workspace").doc("settings").get()
  );
  // Ghost doc ID under workspace rejected
  await assertFails(
    houseRefCreator.collection("workspace").doc("other_doc").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
    })
  );
});

test("Household live activity feed: approved members create/list, immutable history enforced, intruders blocked", async () => {
  await seedCreatorHouseholdAndCode();
  const created = new Date(Date.now() - 5000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: created,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const now = new Date(Date.now() - 1000);

  const activityRefCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("activity");
  const activityRefMember = memberDb.collection("households").doc(HOUSEHOLD_ID).collection("activity");
  const activityRefIntruder = intruderDb.collection("households").doc(HOUSEHOLD_ID).collection("activity");
  const activityRefUnauth = unauthDb.collection("households").doc(HOUSEHOLD_ID).collection("activity");

  // Unauthenticated denied
  await assertFails(activityRefUnauth.get());

  // Valid create by approved member
  await assertSucceeds(
    activityRefMember.doc("act_meal_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Bob Rivera",
      entityCategory: "MEAL",
      actionType: "ADDED",
      summary: "Scheduled Salmon Dinner for tonight",
      deepLinkUri: "familyos://calendar",
      timestampMillis: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Scoped memberUids query succeeds for creator and member; unfiltered list fails
  await assertSucceeds(activityRefCreator.where("memberUids", "array-contains", CREATOR_UID).get());
  await assertSucceeds(activityRefMember.where("memberUids", "array-contains", MEMBER_UID).get());
  await assertFails(activityRefCreator.get());

  // Intruder cannot read, list, or create
  await assertFails(activityRefIntruder.doc("act_meal_1").get());
  await assertFails(activityRefIntruder.where("memberUids", "array-contains", INTRUDER_UID).get());
  await assertFails(
    activityRefIntruder.doc("act_hack_1").set({
      userId: INTRUDER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [INTRUDER_UID],
      actorName: "Intruder",
      entityCategory: "MEAL",
      actionType: "ADDED",
      summary: "Spoofed event",
      deepLinkUri: "familyos://calendar",
      timestampMillis: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Immutable content: editing summary or actorName fails, while roster memberUids update succeeds
  await assertFails(
    activityRefCreator.doc("act_meal_1").update({
      summary: "Tampered history",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertSucceeds(
    activityRefCreator.doc("act_meal_1").update({
      memberUids: [CREATOR_UID, MEMBER_UID, "carol_789"],
      updatedAt: new Date(Date.now() - 200),
    })
  );

  // Invalid enum or future timestamp fails
  await assertFails(
    activityRefCreator.doc("act_bad_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice",
      entityCategory: "INVALID_CATEGORY",
      actionType: "ADDED",
      summary: "Bad category",
      deepLinkUri: "",
      timestampMillis: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    activityRefCreator.doc("act_future_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice",
      entityCategory: "RECIPE",
      actionType: "ADDED",
      summary: "Future timestamp",
      deepLinkUri: "familyos://cookbook",
      timestampMillis: Date.now() - 500,
      createdAt: new Date(Date.now() + 60000),
      updatedAt: new Date(Date.now() + 60000),
    })
  );
});

test("Household Chores, Rewards, and Points Ledger: approved members collaborate, immutable ledger enforced, intruders blocked", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();

  const houseCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID);
  const houseMember = memberDb.collection("households").doc(HOUSEHOLD_ID);
  const houseIntruder = intruderDb.collection("households").doc(HOUSEHOLD_ID);

  // 1. Chores create (with timeBlock, checklistJson, attachmentsJson, requiredSupplyIds, photos), query, update, and intruder denial
  await assertSucceeds(
    houseCreator.collection("chores").doc("chore_dishes_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Load Dishwasher",
      description: "Rinse and run evening dishwasher",
      zone: "KITCHEN",
      recurrence: "DAILY",
      assignmentMode: "SMART_ROTATION",
      assignedMemberId: `user_${MEMBER_UID}`,
      assignedMemberName: "Bob Rivera",
      rotationMemberIds: [`user_${CREATOR_UID}`, `user_${MEMBER_UID}`],
      rotationIndex: 1,
      points: 20,
      dueDateString: "2026-11-25",
      dueTime: "20:00",
      reminderEnabled: true,
      requiresApproval: true,
      status: "PENDING",
      linkedMealId: "meal_1",
      linkedMealTitle: "Herb Chicken",
      completedByMemberId: "",
      completedByMemberName: "",
      completedAtMillis: 0,
      approvalNote: "",
      streakBonusEligible: true,
      timeBlock: "EVENING",
      estimatedDurationMinutes: 15,
      checklistJson: '[{"id":"s1","title":"Scrape plates","isCompleted":false}]',
      attachmentsJson: '[{"id":"a1","title":"Bosch Manual","category":"INSTRUCTION_MANUAL"}]',
      requiredSupplyIds: ["supply_dishwasher_pods"],
      referencePhotoUri: "file:///data/user/0/com.example/files/ref_1.jpg",
      beforePhotoUri: "",
      afterPhotoUri: "",
      requirePhotoProof: true,
      scheduledDaysOfWeek: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    houseMember.collection("chores").where("memberUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    houseMember.collection("chores").doc("chore_dishes_1").update({
      status: "AWAITING_APPROVAL",
      completedByMemberId: `user_${MEMBER_UID}`,
      completedByMemberName: "Bob Rivera",
      completedAtMillis: Date.now() - 500,
      checklistJson: '[{"id":"s1","title":"Scrape plates","isCompleted":true}]',
      beforePhotoUri: "file:///data/user/0/com.example/files/before_1.jpg",
      afterPhotoUri: "file:///data/user/0/com.example/files/after_1.jpg",
      updatedAt: new Date(Date.now() - 300),
    })
  );
  // Cannot tamper with immutable userId
  await assertFails(
    houseMember.collection("chores").doc("chore_dishes_1").update({
      userId: MEMBER_UID,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  // Intruder and unauthenticated denied
  await assertFails(houseIntruder.collection("chores").doc("chore_dishes_1").get());
  await assertFails(unauthDb.collection("households").doc(HOUSEHOLD_ID).collection("chores").get());

  // 1b. Chore Supplies subcollection create, list, update, and intruder denial
  await assertSucceeds(
    houseCreator.collection("chore_supplies").doc("supply_dishwasher_pods").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      name: "Enzyme Dishwasher Pods",
      category: "DISH_KITCHEN",
      storageLocation: "Under Kitchen Sink",
      stockLevel: "LOW",
      quantity: 6,
      unit: "pods",
      minQuantity: 10,
      estimatedCostCents: 1199,
      photoUri: "",
      notes: "1 pod per evening cycle",
      updatedByMemberName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseMember.collection("chore_supplies").where("memberUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    houseMember.collection("chore_supplies").doc("supply_dishwasher_pods").update({
      stockLevel: "FULL",
      quantity: 30,
      updatedByMemberName: "Bob Rivera",
      updatedAt: new Date(Date.now() - 250),
    })
  );
  await assertFails(houseIntruder.collection("chore_supplies").doc("supply_dishwasher_pods").get());
  await assertFails(houseIntruder.collection("chore_supplies").doc("supply_dishwasher_pods").delete());

  // 2. Chore Rewards
  await assertSucceeds(
    houseCreator.collection("chore_rewards").doc("reward_movie").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Pick Friday Movie",
      description: "Choose movie and snacks",
      pointCost: 60,
      iconKey: "movie",
      available: true,
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseMember.collection("chore_rewards").where("memberUids", "array-contains", MEMBER_UID).get()
  );
  await assertFails(houseIntruder.collection("chore_rewards").doc("reward_movie").delete());

  // 3. Chore Activity Logs (immutable points ledger except memberUids roster propagation)
  await assertSucceeds(
    houseCreator.collection("chore_logs").doc("clog_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      choreId: "chore_dishes_1",
      rewardId: "",
      memberId: `user_${MEMBER_UID}`,
      memberName: "Bob Rivera",
      entryType: "CHORE_APPROVED",
      title: "Load Dishwasher",
      pointsDelta: 20,
      dateString: "2026-11-25",
      timestampMillis: Date.now() - 400,
      approvedByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Points delta cannot be altered after creation
  await assertFails(
    houseMember.collection("chore_logs").doc("clog_1").update({
      pointsDelta: 9999,
      updatedAt: new Date(Date.now() - 100),
    })
  );
  // Roster propagation succeeds
  await assertSucceeds(
    houseCreator.collection("chore_logs").doc("clog_1").update({
      memberUids: [CREATOR_UID, MEMBER_UID, "carol_789"],
      updatedAt: new Date(Date.now() - 100),
    })
  );
  // CHORE activity event allowed
  await assertSucceeds(
    houseMember.collection("activity").doc("act_chore_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Bob Rivera",
      entityCategory: "CHORE",
      actionType: "COMPLETED",
      summary: "Finished Load Dishwasher (+20 pts)",
      deepLinkUri: "familyos://chores",
      timestampMillis: Date.now() - 300,
      createdAt: now,
      updatedAt: now,
    })
  );

  // 4. Multi-member assignment, soft-delete Trash Bin, restore, and Undo Checkoff fields + log revert
  await assertSucceeds(
    houseCreator.collection("chores").doc("chore_team_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Saturday Garage Tidy",
      description: "Team cleanup of garage shelves and bikes",
      zone: "OUTDOOR",
      recurrence: "ONCE",
      assignmentMode: "ASSIGNED_MEMBER",
      assignedMemberId: `user_${CREATOR_UID}`,
      assignedMemberName: "Alice Rivera & Bob Rivera",
      assignedMemberIds: [`user_${CREATOR_UID}`, `user_${MEMBER_UID}`],
      assignedMemberNames: ["Alice Rivera", "Bob Rivera"],
      rotationMemberIds: [],
      rotationIndex: 0,
      points: 40,
      dueDateString: "2026-11-26",
      dueTime: "10:00",
      reminderEnabled: true,
      requiresApproval: false,
      status: "COMPLETED",
      linkedMealId: "",
      linkedMealTitle: "",
      completedByMemberId: `user_${MEMBER_UID}`,
      completedByMemberName: "Bob Rivera",
      completedAtMillis: Date.now() - 250,
      approvalNote: "",
      streakBonusEligible: true,
      timeBlock: "MORNING",
      estimatedDurationMinutes: 30,
      checklistJson: '[{"id":"s1","title":"Sweep floor","isCompleted":true}]',
      attachmentsJson: "[]",
      requiredSupplyIds: [],
      referencePhotoUri: "",
      beforePhotoUri: "",
      afterPhotoUri: "",
      requirePhotoProof: false,
      scheduledDaysOfWeek: [],
      deleted: false,
      deletedAtMillis: 0,
      deletedByMemberName: "",
      lastAwardedLogIds: ["clog_1"],
      lastCompletionDueDate: "2026-11-26",
      lastCompletionAssignedMemberId: `user_${CREATOR_UID}`,
      lastCompletionAssignedMemberName: "Alice Rivera & Bob Rivera",
      lastCompletionRotationIndex: 0,
      lastCompletionChecklistJson: '[{"id":"s1","title":"Sweep floor","isCompleted":true}]',
      createdAt: now,
      updatedAt: now,
    })
  );

  // Soft-delete into Trash Bin and Restore: denied for non-admin non-creator co-member, succeeds for creator/admin
  await assertFails(
    houseMember.collection("chores").doc("chore_team_1").update({
      deleted: true,
      deletedAtMillis: Date.now() - 200,
      deletedByMemberName: "Bob Rivera",
      updatedAt: new Date(Date.now() - 180),
    })
  );
  await assertSucceeds(
    houseCreator.collection("chores").doc("chore_team_1").update({
      deleted: true,
      deletedAtMillis: Date.now() - 200,
      deletedByMemberName: "Alice Rivera",
      updatedAt: new Date(Date.now() - 180),
    })
  );
  await assertSucceeds(
    houseCreator.collection("chores").doc("chore_team_1").update({
      deleted: false,
      deletedAtMillis: 0,
      deletedByMemberName: "",
      status: "PENDING",
      lastAwardedLogIds: [],
      lastCompletionDueDate: "",
      lastCompletionAssignedMemberId: "",
      lastCompletionAssignedMemberName: "",
      lastCompletionRotationIndex: 0,
      lastCompletionChecklistJson: "",
      updatedAt: new Date(Date.now() - 150),
    })
  );

  // Deleting awarded chore_logs entry: denied for intruder & non-admin co-member, succeeds for creator/admin
  await assertFails(houseIntruder.collection("chore_logs").doc("clog_1").delete());
  await assertFails(houseMember.collection("chore_logs").doc("clog_1").delete());
  await assertSucceeds(houseCreator.collection("chore_logs").doc("clog_1").delete());

  // Out-of-bounds soft-delete timestamp or rotation index snapshot rejected
  await assertFails(
    houseMember.collection("chores").doc("chore_team_1").update({
      deletedAtMillis: -1,
      updatedAt: new Date(Date.now() - 100),
    })
  );
  await assertFails(
    houseMember.collection("chores").doc("chore_team_1").update({
      lastCompletionRotationIndex: 9999,
      updatedAt: new Date(Date.now() - 90),
    })
  );
});

test("Wardrobe & Body Care: shared items collaborate, private items strictly isolated to owner", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();

  const houseCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID);
  const houseMember = memberDb.collection("households").doc(HOUSEHOLD_ID);
  const houseIntruder = intruderDb.collection("households").doc(HOUSEHOLD_ID);

  // 1. Shared Wardrobe Item
  await assertSucceeds(
    houseCreator.collection("wardrobe_items").doc("w_shared_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      name: "Shared Linen Jacket",
      category: "OUTERWEAR",
      season: "AUTUMN",
      color: "Sage",
      size: "M",
      brand: "Atelier",
      fabricCareNotes: "Gentle cold",
      ownerMemberId: `user_${CREATOR_UID}`,
      ownerMemberName: "Alice Rivera",
      ownerUid: CREATOR_UID,
      wearCountSinceWash: 0,
      totalWearCount: 2,
      maxWearsBeforeWash: 4,
      status: "CLEAN",
      privateItem: false,
      favorite: true,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Co-member can read/list via visibleToUids and update status
  await assertSucceeds(
    houseMember.collection("wardrobe_items").where("visibleToUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    houseMember.collection("wardrobe_items").doc("w_shared_1").update({
      status: "IN_WASH",
      wearCountSinceWash: 4,
      updatedAt: new Date(Date.now() - 300),
    })
  );
  // Non-owner cannot flip shared item to private
  await assertFails(
    houseMember.collection("wardrobe_items").doc("w_shared_1").update({
      privateItem: true,
      visibleToUids: [CREATOR_UID],
      updatedAt: new Date(Date.now() - 250),
    })
  );

  // 2. Private Wardrobe Item owned by Bob (MEMBER_UID)
  await assertSucceeds(
    houseMember.collection("wardrobe_items").doc("w_priv_bob").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      name: "Personal Gift Watch",
      category: "ACCESSORIES",
      season: "ALL_SEASON",
      color: "Gold",
      size: "",
      brand: "",
      fabricCareNotes: "",
      ownerMemberId: `user_${MEMBER_UID}`,
      ownerMemberName: "Bob Rivera",
      ownerUid: MEMBER_UID,
      wearCountSinceWash: 0,
      totalWearCount: 0,
      maxWearsBeforeWash: 10,
      status: "CLEAN",
      privateItem: true,
      favorite: false,
      notes: "Surprise gift",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Creator (even household owner) CANNOT get, update, or delete Bob's private item
  await assertFails(houseCreator.collection("wardrobe_items").doc("w_priv_bob").get());
  await assertFails(
    houseCreator.collection("wardrobe_items").doc("w_priv_bob").update({
      name: "Snooped",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(houseCreator.collection("wardrobe_items").doc("w_priv_bob").delete());
  // Creator listing via visibleToUids succeeds and excludes w_priv_bob
  const creatorVisibleSnap = await houseCreator
    .collection("wardrobe_items")
    .where("visibleToUids", "array-contains", CREATOR_UID)
    .get();
  if (creatorVisibleSnap.docs.some((d) => d.id === "w_priv_bob")) {
    throw new Error("Private wardrobe item leaked to co-member query");
  }
  // Private item with visibleToUids containing another user rejected
  await assertFails(
    houseMember.collection("wardrobe_items").doc("w_priv_bad").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      name: "Bad Private Leak",
      category: "TOPS",
      season: "ALL_SEASON",
      color: "",
      size: "",
      brand: "",
      fabricCareNotes: "",
      ownerMemberId: `user_${MEMBER_UID}`,
      ownerMemberName: "Bob Rivera",
      ownerUid: MEMBER_UID,
      wearCountSinceWash: 0,
      totalWearCount: 0,
      maxWearsBeforeWash: 2,
      status: "CLEAN",
      privateItem: true,
      favorite: false,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // 3. Body Care Product (Shared vs Private) & Routine + WARDROBE/BODY_CARE activity categories
  await assertSucceeds(
    houseCreator.collection("body_products").doc("bp_shared_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      name: "Mineral SPF 50",
      brand: "Botanica",
      category: "SUN_CARE",
      stockLevel: "LOW",
      ownerMemberId: "",
      ownerMemberName: "Shared Bath",
      ownerUid: CREATOR_UID,
      openedDate: "2026-06-01",
      paoMonths: 6,
      expiryDate: "",
      routinePeriodTag: "AM",
      estimatedCostCents: 2400,
      privateItem: false,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseMember.collection("body_routines").doc("br_priv_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      title: "Private Night Serum",
      period: "EVENING",
      category: "SKINCARE",
      memberId: `user_${MEMBER_UID}`,
      memberName: "Bob Rivera",
      ownerUid: MEMBER_UID,
      daysOfWeek: [],
      steps: ["Cleanse", "Serum"],
      reminderTime: "21:30",
      reminderEnabled: true,
      streakDays: 2,
      lastCompletedDate: "2026-11-24",
      privateItem: true,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(houseCreator.collection("body_routines").doc("br_priv_1").get());
  await assertFails(houseIntruder.collection("body_products").doc("bp_shared_1").get());

  // WARDROBE & BODY_CARE activity events allowed for shared notifications
  await assertSucceeds(
    houseCreator.collection("activity").doc("act_wardrobe_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "WARDROBE",
      actionType: "ADDED",
      summary: "Sent 3 garments to Laundry Chores",
      deepLinkUri: "familyos://wardrobe",
      timestampMillis: Date.now() - 200,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseCreator.collection("activity").doc("act_body_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "BODY_CARE",
      actionType: "UPDATED",
      summary: "Added Mineral SPF 50 to Shopping List",
      deepLinkUri: "familyos://bodycare",
      timestampMillis: Date.now() - 150,
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("Space Wishlists: shared by default with private personal isolation and strict schema validation", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();

  const houseCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID);
  const houseMember = memberDb.collection("households").doc(HOUSEHOLD_ID);
  const houseIntruder = intruderDb.collection("households").doc(HOUSEHOLD_ID);

  // Unauthenticated denied
  await assertFails(
    unauthDb.collection("households").doc(HOUSEHOLD_ID).collection("wishlists").get()
  );

  // 1. Creator adds a Shared Kitchen AI Wishlist item
  await assertSucceeds(
    houseCreator.collection("wishlists").doc("wish_kitchen_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      space: "KITCHEN",
      title: "Stackable Glass Spice Jars with Bamboo Lids",
      categoryTag: "Pantry Organization",
      goalPillars: ["BEAUTY", "ORGANIZATION", "EFFICIENCY"],
      priority: "HIGH_IMPACT",
      estimatedCostCents: 3499,
      rationale: "Unifies 14 loose spice packets into clear labeled jars for faster weeknight cooking.",
      notes: "Audit signal: 14 pantry spice items",
      aiSuggested: true,
      purchased: false,
      purchasedAtMillis: 0,
      privateItem: false,
      ownerMemberId: `user_${CREATOR_UID}`,
      ownerMemberName: "Alice Rivera",
      ownerUid: CREATOR_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Co-member can list via visibleToUids, read, and check off purchased
  await assertSucceeds(
    houseMember.collection("wishlists").where("visibleToUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    houseMember.collection("wishlists").doc("wish_kitchen_shared").update({
      purchased: true,
      purchasedAtMillis: Date.now() - 200,
      updatedAt: new Date(Date.now() - 200),
    })
  );

  // Co-member CANNOT flip creator's shared item to private
  await assertFails(
    houseMember.collection("wishlists").doc("wish_kitchen_shared").update({
      privateItem: true,
      visibleToUids: [CREATOR_UID],
      updatedAt: new Date(Date.now() - 180),
    })
  );

  // Creator CAN toggle their own item from shared -> private with visibleToUids=[CREATOR_UID]
  await assertSucceeds(
    houseCreator.collection("wishlists").doc("wish_kitchen_shared").update({
      privateItem: true,
      visibleToUids: [CREATOR_UID],
      updatedAt: new Date(Date.now() - 160),
    })
  );
  // Once made private by creator, co-member can no longer read it
  await assertFails(houseMember.collection("wishlists").doc("wish_kitchen_shared").get());

  // 2. Private Personal Body Care wishlist item created by Bob (MEMBER_UID)
  await assertSucceeds(
    houseMember.collection("wishlists").doc("wish_body_priv_bob").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      space: "BODY_CARE",
      title: "Ceramic Vanity Tray & Refillable Pump Set",
      categoryTag: "Vanity Organization",
      goalPillars: ["BEAUTY", "ORGANIZATION"],
      priority: "NICE_TO_HAVE",
      estimatedCostCents: 2800,
      rationale: "Keeps evening serum and cleanser grouped cleanly away from sink splash.",
      notes: "",
      aiSuggested: true,
      purchased: false,
      purchasedAtMillis: 0,
      privateItem: true,
      ownerMemberId: `user_${MEMBER_UID}`,
      ownerMemberName: "Bob Rivera",
      ownerUid: MEMBER_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Even the household creator CANNOT read, update, or delete Bob's private wishlist item
  await assertFails(houseCreator.collection("wishlists").doc("wish_body_priv_bob").get());
  await assertFails(
    houseCreator.collection("wishlists").doc("wish_body_priv_bob").update({
      title: "Snooped Wishlist Item",
      updatedAt: new Date(Date.now() - 120),
    })
  );
  await assertFails(houseCreator.collection("wishlists").doc("wish_body_priv_bob").delete());

  // Creator's visibleToUids query succeeds and excludes Bob's private wishlist item
  const creatorWishlistSnap = await houseCreator
    .collection("wishlists")
    .where("visibleToUids", "array-contains", CREATOR_UID)
    .get();
  if (creatorWishlistSnap.docs.some((d) => d.id === "wish_body_priv_bob")) {
    throw new Error("Private wishlist item leaked into co-member query");
  }

  // Intruder cannot read or create
  await assertFails(houseIntruder.collection("wishlists").doc("wish_kitchen_shared").get());
  await assertFails(
    houseIntruder.collection("wishlists").doc("wish_intruder").set({
      userId: INTRUDER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [INTRUDER_UID],
      visibleToUids: [INTRUDER_UID],
      space: "WARDROBE",
      title: "Intruder Item",
      categoryTag: "Closet",
      goalPillars: ["BEAUTY"],
      priority: "ESSENTIAL",
      estimatedCostCents: 1000,
      rationale: "",
      notes: "",
      aiSuggested: false,
      purchased: false,
      purchasedAtMillis: 0,
      privateItem: true,
      ownerMemberId: "",
      ownerMemberName: "Intruder",
      ownerUid: INTRUDER_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Schema validation: invalid space, invalid pillar, or leaked visibleToUids rejected
  await assertFails(
    houseCreator.collection("wishlists").doc("wish_bad_space").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      space: "GARAGE",
      title: "Bad Space Item",
      categoryTag: "General",
      goalPillars: ["EFFICIENCY"],
      priority: "HIGH_IMPACT",
      estimatedCostCents: 1500,
      rationale: "",
      notes: "",
      aiSuggested: false,
      purchased: false,
      purchasedAtMillis: 0,
      privateItem: false,
      ownerMemberId: "",
      ownerMemberName: "Alice",
      ownerUid: CREATOR_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertFails(
    houseCreator.collection("wishlists").doc("wish_bad_pillar").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      space: "CHORES",
      title: "Bad Pillar Item",
      categoryTag: "Cleaning",
      goalPillars: ["INVALID_PILLAR"],
      priority: "HIGH_IMPACT",
      estimatedCostCents: 1500,
      rationale: "",
      notes: "",
      aiSuggested: false,
      purchased: false,
      purchasedAtMillis: 0,
      privateItem: false,
      ownerMemberId: "",
      ownerMemberName: "Alice",
      ownerUid: CREATOR_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertFails(
    houseMember.collection("wishlists").doc("wish_priv_leak").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      space: "WARDROBE",
      title: "Private Leak",
      categoryTag: "Closet",
      goalPillars: ["ORGANIZATION"],
      priority: "HIGH_IMPACT",
      estimatedCostCents: 1500,
      rationale: "",
      notes: "",
      aiSuggested: false,
      purchased: false,
      purchasedAtMillis: 0,
      privateItem: true,
      ownerMemberId: "",
      ownerMemberName: "Bob",
      ownerUid: MEMBER_UID,
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("Household Governance & Permissions: Co-Admins, role presets, creator ownership lock vs shared check-offs, and admin space reset", async () => {
  await seedCreatorHouseholdAndCode();
  const CAROL_UID = "carol_child_789";
  const now = new Date(Date.now() - 2000);
  const memberList = [CREATOR_UID, MEMBER_UID, CAROL_UID];

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera", "Carol Rivera"],
      adminUids: [CREATOR_UID],
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const bobDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const carolDb = testEnv.authenticatedContext(CAROL_UID).firestore();

  const houseCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID);
  const houseBob = bobDb.collection("households").doc(HOUSEHOLD_ID);
  const houseCarol = carolDb.collection("households").doc(HOUSEHOLD_ID);

  // 1. Only Founding Creator can promote Bob to Co-Admin on /households/{householdId}
  await assertFails(
    houseBob.update({
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: new Date(Date.now() - 1500),
    })
  );
  await assertSucceeds(
    houseCreator.update({
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: new Date(Date.now() - 1500),
    })
  );

  // 2. Non-admin Carol cannot write workspace/permissions
  const policyPayload = {
    userId: MEMBER_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    adminUids: [CREATOR_UID, MEMBER_UID],
    policyJson: '{"version":1}',
    memberPolicies: {
      [CAROL_UID]: {
        isCoAdmin: false,
        kitchenView: true,
        kitchenCreate: false,
        kitchenCheckOff: true,
        choresView: true,
        choresCreate: false,
        choresCheckOff: true,
        wardrobeView: true,
        wardrobeCreate: false,
        wardrobeCheckOff: true,
        bodyCareView: true,
        bodyCareCreate: false,
        bodyCareCheckOff: true,
        wishlistsView: true,
        wishlistsCreate: false,
        wishlistsCheckOff: true,
        canApproveChores: false,
        canManageSettings: false,
      },
    },
    lastResetEpochMillis: 0,
    lastResetSpaces: [],
    lastResetByName: "",
    createdAt: now,
    updatedAt: now,
  };
  await assertFails(
    houseCarol.collection("workspace").doc("permissions").set({
      ...policyPayload,
      userId: CAROL_UID,
    })
  );

  // Promoted Co-Admin Bob CAN create workspace/permissions
  await assertSucceeds(
    houseBob.collection("workspace").doc("permissions").set(policyPayload)
  );
  // Co-Admin Bob CANNOT mutate adminUids inside workspace/permissions (Creator only)
  await assertFails(
    houseBob.collection("workspace").doc("permissions").update({
      adminUids: [CREATOR_UID],
      updatedAt: new Date(Date.now() - 1200),
    })
  );

  // 3. Creator creates a shared recipe & approval-required chore
  await assertSucceeds(
    houseCreator.collection("recipes").doc("rec_gov_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Sunday Roast",
      description: "Family roast",
      category: "DINNER",
      prepTimeMinutes: 20,
      cookTimeMinutes: 60,
      servings: 6,
      difficulty: "Medium",
      estimatedCostCents: 2400,
      instructions: ["Roast"],
      ingredients: [{ name: "Beef", amount: 2.0, unit: "lbs", notes: "" }],
      calories: 550,
      proteinGrams: 42,
      carbsGrams: 12,
      fatGrams: 28,
      fiberGrams: 3,
      sodiumMg: 500,
      tags: ["Dinner"],
      favorite: false,
      archived: false,
      notes: "",
      cardStyleSerialized: "preset=BOTANICAL_TEAL",
      createdByMemberId: `user_${CREATOR_UID}`,
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    houseCreator.collection("chores").doc("chore_gov_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Clear Table",
      description: "Wipe dining table",
      zone: "DINING",
      recurrence: "DAILY",
      assignmentMode: "ASSIGNED_MEMBER",
      assignedMemberId: `user_${CAROL_UID}`,
      assignedMemberName: "Carol Rivera",
      rotationMemberIds: [],
      rotationIndex: 0,
      points: 15,
      dueDateString: "2026-11-27",
      dueTime: "19:00",
      reminderEnabled: true,
      requiresApproval: true,
      status: "PENDING",
      linkedMealId: "",
      linkedMealTitle: "",
      completedByMemberId: "",
      completedByMemberName: "",
      completedAtMillis: 0,
      approvalNote: "",
      streakBonusEligible: true,
      createdByMemberId: `user_${CREATOR_UID}`,
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );

  // 4. Child-preset Carol: denied creating recipe/chore/wishlist or editing Alice's recipe/chore
  await assertFails(
    houseCarol.collection("recipes").doc("rec_carol_1").set({
      userId: CAROL_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Carol Recipe",
      description: "",
      category: "SNACK",
      prepTimeMinutes: 5,
      cookTimeMinutes: 0,
      servings: 1,
      difficulty: "Easy",
      estimatedCostCents: 200,
      instructions: [],
      ingredients: [],
      calories: 100,
      proteinGrams: 2,
      carbsGrams: 15,
      fatGrams: 2,
      fiberGrams: 1,
      sodiumMg: 50,
      tags: [],
      favorite: false,
      archived: false,
      notes: "",
      cardStyleSerialized: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    houseCarol.collection("chores").doc("chore_gov_1").update({
      title: "Renamed by Child",
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  // Carol cannot bypass requiresApproval to jump directly to COMPLETED
  await assertFails(
    houseCarol.collection("chores").doc("chore_gov_1").update({
      status: "COMPLETED",
      completedByMemberId: `user_${CAROL_UID}`,
      completedByMemberName: "Carol Rivera",
      completedAtMillis: Date.now() - 900,
      updatedAt: new Date(Date.now() - 900),
    })
  );
  // Carol CAN check off Alice's shared chore into AWAITING_APPROVAL
  await assertSucceeds(
    houseCarol.collection("chores").doc("chore_gov_1").update({
      status: "AWAITING_APPROVAL",
      completedByMemberId: `user_${CAROL_UID}`,
      completedByMemberName: "Carol Rivera",
      completedAtMillis: Date.now() - 800,
      updatedAt: new Date(Date.now() - 800),
    })
  );

  // 5. Co-Admin Bob CAN approve Carol's chore, edit Alice's recipe, and delete Alice's shared recipe during reset
  await assertSucceeds(
    houseBob.collection("chores").doc("chore_gov_1").update({
      status: "COMPLETED",
      approvalNote: "Great job!",
      updatedAt: new Date(Date.now() - 700),
    })
  );
  await assertSucceeds(
    houseBob.collection("recipes").doc("rec_gov_1").update({
      title: "Herb Sunday Roast",
      updatedAt: new Date(Date.now() - 600),
    })
  );
  await assertSucceeds(houseBob.collection("recipes").doc("rec_gov_1").delete());

  // 6. Private wishlist item created by Carol remains strictly isolated from even Founding Creator & Co-Admin
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID)
      .collection("wishlists").doc("wish_priv_carol").set({
        userId: CAROL_UID,
        householdId: HOUSEHOLD_ID,
        memberUids: memberList,
        visibleToUids: [CAROL_UID],
        space: "WARDROBE",
        title: "Carol Secret Diary Bag",
        categoryTag: "Bags",
        goalPillars: ["BEAUTY"],
        priority: "NICE_TO_HAVE",
        estimatedCostCents: 2000,
        rationale: "",
        notes: "",
        aiSuggested: false,
        purchased: false,
        purchasedAtMillis: 0,
        privateItem: true,
        ownerMemberId: `user_${CAROL_UID}`,
        ownerMemberName: "Carol Rivera",
        ownerUid: CAROL_UID,
        createdAt: now,
        updatedAt: now,
      });
  });
  await assertFails(houseCreator.collection("wishlists").doc("wish_priv_carol").get());
  await assertFails(houseBob.collection("wishlists").doc("wish_priv_carol").delete());

  // Co-Admin Bob can broadcast a reset epoch on workspace/permissions
  await assertSucceeds(
    houseBob.collection("workspace").doc("permissions").update({
      lastResetEpochMillis: Date.now() - 100,
      lastResetSpaces: ["KITCHEN"],
      lastResetByName: "Bob Rivera",
      updatedAt: new Date(Date.now() - 100),
    })
  );

  // 7. Admin App Branding sync (in-app logo + uploaded Home screen launcher photo & adaptive frame inside policyJson)
  const brandingPolicyJson = JSON.stringify({
    appBranding: {
      appName: "Rivera Hearth",
      appTagline: "Calm Home Sanctuary",
      logoMode: "CUSTOM_PHOTO",
      logoPreset: "BOTANICAL_SPA",
      logoPhotoBase64: "A".repeat(14000),
      launcherIconPreset: "WARM_TERRACOTTA",
      launcherIconSource: "CUSTOM_LAUNCHER_PHOTO",
      launcherPhotoBase64: "B".repeat(14000),
      launcherPhotoFrameStyle: "ADAPTIVE_FRAMED_MOOD",
      launcherIconRevision: Date.now(),
      updatedByName: "Bob Rivera",
      updatedAtMillis: Date.now(),
    },
  });
  await assertSucceeds(
    houseBob.collection("workspace").doc("permissions").update({
      policyJson: brandingPolicyJson,
      updatedAt: new Date(Date.now() - 50),
    })
  );
  // Founding Creator can reset app branding back cleanly
  await assertSucceeds(
    houseCreator.collection("workspace").doc("permissions").update({
      policyJson: JSON.stringify({
        appBranding: {
          appName: "FamilyOS Meal",
          appTagline: "Household Sanctuary",
          logoMode: "PRESET_ICON",
          logoPreset: "BOTANICAL_SPA",
          logoPhotoBase64: "",
          launcherIconPreset: "DEFAULT_BOTANICAL",
          launcherIconSource: "BUILT_IN_PRESET",
          launcherPhotoBase64: "",
          launcherPhotoFrameStyle: "ADAPTIVE_FULL_BLEED",
          launcherIconRevision: 0,
        },
      }),
      updatedAt: new Date(Date.now() - 25),
    })
  );
  // Oversized policyJson (> 64000 chars) is rejected
  await assertFails(
    houseCreator.collection("workspace").doc("permissions").update({
      policyJson: "X".repeat(64050),
      updatedAt: new Date(Date.now() - 10),
    })
  );
  // Non-admin Carol cannot mutate workspace/permissions branding
  await assertFails(
    houseCarol.collection("workspace").doc("permissions").update({
      policyJson: brandingPolicyJson,
      updatedAt: new Date(),
    })
  );
});

test("Household Suite subcollections: maintenance_tasks, maintenance_service_logs, household_notes, calendar_events enforce membership & schemas", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: [CREATOR_UID, MEMBER_UID],
      memberNames: ["Alice Rivera", "Bob Rivera"],
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const memberHouse = testEnv.authenticatedContext(MEMBER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const intruderHouse = testEnv.authenticatedContext(INTRUDER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);

  await assertSucceeds(
    creatorHouse.collection("maintenance_tasks").doc("maint_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      title: "Change HVAC Filter",
      systemCategory: "HVAC",
      scheduleType: "TODAY",
      dueDateString: "2026-11-28",
      status: "DUE_SOON",
      assignedMemberId: "mem_1",
      assignedMemberName: "Alice",
      estimatedCostCents: 2800,
      notes: "20x25x1 filter",
      checklistPinned: true,
      completedAtMillis: 0,
      createdByMemberId: "mem_1",
      createdByName: "Alice",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(memberHouse.collection("maintenance_tasks").where("memberUids", "array-contains", MEMBER_UID).get());
  await assertFails(intruderHouse.collection("maintenance_tasks").doc("maint_1").get());
  await assertFails(memberHouse.collection("maintenance_tasks").doc("maint_1").delete());

  await assertSucceeds(
    creatorHouse.collection("maintenance_service_logs").doc("mlog_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      taskId: "maint_1",
      systemCategory: "HVAC",
      title: "Seasonal HVAC Tune-Up",
      serviceDateString: "2026-11-01",
      itemCount: 12,
      costCents: 13000,
      providerOrNotes: "Apex Comfort",
      healthStatus: "GOOD",
      performedByMemberName: "Alice",
      isExternalWorkerVisit: true,
      workerName: "Carlos Mendez",
      companyName: "Apex Comfort HVAC",
      visitType: "REPAIR_CHECK",
      problemReported: "Upstairs airflow weak in evening",
      isProblemSolved: false,
      promisedCallbackDateString: "2026-11-08",
      createdByMemberId: "mem_1",
      createdByName: "Alice",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("maintenance_service_logs").doc("mlog_repair_label").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      taskId: "maint_1",
      systemCategory: "HVAC",
      title: "Duct Seal Repair",
      serviceDateString: "2026-11-03",
      itemCount: 1,
      costCents: 4500,
      providerOrNotes: "Apex Comfort",
      healthStatus: "GOOD",
      performedByMemberName: "Alice",
      isExternalWorkerVisit: true,
      workerName: "Carlos Mendez",
      companyName: "Apex Comfort HVAC",
      visitType: "Repair",
      problemReported: "Loose duct seam",
      isProblemSolved: true,
      promisedCallbackDateString: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("maintenance_service_logs").doc("mlog_routine_label").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      taskId: "maint_1",
      systemCategory: "HVAC",
      title: "Routine Filter Inspection",
      serviceDateString: "2026-11-04",
      itemCount: 1,
      costCents: 0,
      providerOrNotes: "Self check",
      healthStatus: "GOOD",
      performedByMemberName: "Alice",
      isExternalWorkerVisit: false,
      workerName: "",
      companyName: "",
      visitType: "Routine Check",
      problemReported: "",
      isProblemSolved: true,
      promisedCallbackDateString: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Invalid visitType or oversized workerName on maintenance_service_logs is rejected
  await assertFails(
    creatorHouse.collection("maintenance_service_logs").doc("mlog_bad_visit").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      taskId: "maint_1",
      systemCategory: "HVAC",
      title: "Bad Visit Type",
      serviceDateString: "2026-11-02",
      itemCount: 1,
      costCents: 0,
      providerOrNotes: "",
      healthStatus: "GOOD",
      performedByMemberName: "Alice",
      isExternalWorkerVisit: true,
      workerName: "Tech",
      companyName: "ACME",
      visitType: "UNKNOWN_TYPE",
      problemReported: "Test",
      isProblemSolved: false,
      promisedCallbackDateString: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(intruderHouse.collection("maintenance_service_logs").doc("mlog_1").get());

  await assertSucceeds(
    memberHouse.collection("household_notes").doc("hnote_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      title: "Pick up extra salt bags",
      body: "Water softener is low",
      dueLabel: "Friday",
      pinned: true,
      completed: false,
      authorMemberName: "Bob",
      timestampMillis: Date.now(),
      createdByMemberId: "mem_2",
      createdByName: "Bob",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(creatorHouse.collection("household_notes").doc("hnote_1").delete());

  await assertSucceeds(
    creatorHouse.collection("calendar_events").doc("cal_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      title: "Family Dinner",
      dateString: "2026-11-28",
      startTime: "18:30",
      endTime: "19:30",
      allDay: false,
      eventCategory: "FAMILY",
      memberIds: ["mem_1", "mem_2"],
      memberNames: ["Alice", "Bob"],
      locationOrNote: "Dining room",
      weatherTag: "Sunny 72",
      colorKey: "emerald",
      createdByMemberId: "mem_1",
      createdByName: "Alice",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(intruderHouse.collection("calendar_events").doc("cal_1").get());
});

test("App Branding Sync: Household Admins can publish custom name & logo while non-admin members can read but cannot overwrite", async () => {
  await seedCreatorHouseholdAndCode();
  const CAROL_UID = "carol_member_789";
  const memberList = [CREATOR_UID, MEMBER_UID, CAROL_UID];
  const now = new Date(Date.now() - 1000);

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera", "Carol Rivera"],
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: now,
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const coAdminHouse = testEnv.authenticatedContext(MEMBER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const memberCarolHouse = testEnv.authenticatedContext(CAROL_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const intruderHouse = testEnv.authenticatedContext(INTRUDER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);

  const initialBrandingJson = JSON.stringify({
    appBranding: {
      appName: "Rivera Hearth",
      appTagline: "Calm Home Sanctuary",
      logoMode: "CUSTOM_PHOTO",
      logoPreset: "BOTANICAL_SPA",
      logoPhotoBase64: "C".repeat(12000),
      launcherIconPreset: "WARM_TERRACOTTA",
      launcherIconSource: "CUSTOM_LAUNCHER_PHOTO",
      launcherPhotoBase64: "D".repeat(12000),
      launcherPhotoFrameStyle: "ADAPTIVE_FRAMED_MOOD",
      launcherIconRevision: 101,
      updatedByName: "Alice Rivera",
      updatedAtMillis: Date.now(),
    },
  });

  // 1. Founding Creator/Admin publishes initial custom branding to workspace/permissions
  await assertSucceeds(
    creatorHouse.collection("workspace").doc("permissions").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      adminUids: [CREATOR_UID, MEMBER_UID],
      policyJson: initialBrandingJson,
      memberPolicies: {},
      lastResetEpochMillis: 0,
      lastResetSpaces: [],
      lastResetByName: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // 2. Non-admin household member (Carol) CAN read workspace/permissions (direct get + member query)
  const carolSnap = await assertSucceeds(
    memberCarolHouse.collection("workspace").doc("permissions").get()
  );
  const parsedBranding = JSON.parse(carolSnap.data().policyJson).appBranding;
  if (parsedBranding.appName !== "Rivera Hearth" || parsedBranding.logoPhotoBase64.length !== 12000) {
    throw new Error("Non-admin member did not receive synced custom branding fields");
  }
  await assertSucceeds(
    memberCarolHouse.collection("workspace").where("memberUids", "array-contains", CAROL_UID).get()
  );

  // 3. Non-admin member (Carol) is STRICTLY DENIED from overwriting or deleting custom branding
  const hijackedBrandingJson = JSON.stringify({
    appBranding: {
      appName: "Hijacked Home",
      logoMode: "MONOGRAM_BADGE",
      logoPhotoBase64: "",
    },
  });
  await assertFails(
    memberCarolHouse.collection("workspace").doc("permissions").update({
      policyJson: hijackedBrandingJson,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    memberCarolHouse.collection("workspace").doc("permissions").set({
      userId: CAROL_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      adminUids: [CREATOR_UID, MEMBER_UID],
      policyJson: hijackedBrandingJson,
      memberPolicies: {},
      lastResetEpochMillis: 0,
      lastResetSpaces: [],
      lastResetByName: "",
      createdAt: now,
      updatedAt: new Date(Date.now() - 400),
    })
  );
  await assertFails(
    memberCarolHouse.collection("workspace").doc("permissions").delete()
  );

  // 4. Co-Admin (Bob) CAN update custom branding, and non-admin member (Carol) observes updated branding
  const updatedBrandingJson = JSON.stringify({
    appBranding: {
      appName: "Casa Rivera",
      logoMode: "CUSTOM_PHOTO",
      logoPhotoBase64: "E".repeat(9000),
      launcherIconRevision: 202,
      updatedByName: "Bob Rivera",
    },
  });
  await assertSucceeds(
    coAdminHouse.collection("workspace").doc("permissions").update({
      policyJson: updatedBrandingJson,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  const carolUpdatedSnap = await assertSucceeds(
    memberCarolHouse.collection("workspace").doc("permissions").get()
  );
  const updatedParsed = JSON.parse(carolUpdatedSnap.data().policyJson).appBranding;
  if (updatedParsed.appName !== "Casa Rivera" || updatedParsed.logoPhotoBase64.length !== 9000) {
    throw new Error("Updated Admin branding did not propagate to member read");
  }

  // 5. Non-member intruder is denied both read and write on workspace/permissions
  await assertFails(intruderHouse.collection("workspace").doc("permissions").get());
  await assertFails(
    intruderHouse.collection("workspace").doc("permissions").update({
      policyJson: hijackedBrandingJson,
      updatedAt: new Date(),
    })
  );
});

test("Relationship System subcollections: strict household isolation, schema validation, and CRUD across all 5 collections", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 2000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: now,
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const memberHouse = testEnv.authenticatedContext(MEMBER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const intruderHouse = testEnv.authenticatedContext(INTRUDER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const unauthHouse = testEnv.unauthenticatedContext().firestore().collection("households").doc(HOUSEHOLD_ID);

  // 1. relationship_people: create, filtered list, partial update, intruder/unauth denial, schema & immutability enforcement
  const validPerson = {
    userId: CREATOR_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    linkedFamilyMemberId: "mem_1",
    fullName: "Elena Rivera",
    nickname: "Mom",
    roleOrTitle: "Mother",
    category: "EXTENDED_FAMILY",
    generationOffset: -1,
    birthDateString: "1964-06-18",
    anniversaryDateString: "1989-09-12",
    loveLanguage: "QUALITY_TIME",
    preferencesNotes: "Loves jasmine tea and Sunday morning walks",
    sharedNotes: "Lives 20 minutes away",
    privateNotes: "",
    isPrivate: false,
    avatarColorHex: "#7C3AED",
    phone: "555-0192",
    email: "elena@example.com",
    address: "42 Oak Lane",
    tags: ["Elder", "Family"],
    checkInFrequency: "WEEKLY",
    lastContactedAt: Date.now() - 86400000,
    healthScore: 5,
    clientUpdatedAt: Date.now() - 1500,
    isDeleted: false,
    createdByMemberId: "mem_1",
    createdByName: "Alice Rivera",
    createdAt: now,
    updatedAt: now,
  };
  await assertSucceeds(creatorHouse.collection("relationship_people").doc("rper_elena").set(validPerson));
  await assertSucceeds(memberHouse.collection("relationship_people").doc("rper_elena").get());
  await assertSucceeds(
    memberHouse.collection("relationship_people").where("visibleToUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    memberHouse.collection("relationship_people").doc("rper_elena").update({
      healthScore: 4,
      lastContactedAt: Date.now() - 1000,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  // Member cannot flip creator's shared person doc to private
  await assertFails(
    memberHouse.collection("relationship_people").doc("rper_elena").update({
      isPrivate: true,
      visibleToUids: [CREATOR_UID],
      updatedAt: new Date(Date.now() - 900),
    })
  );
  // Intruder & unauthenticated denied on get, list, create, update, delete
  await assertFails(intruderHouse.collection("relationship_people").doc("rper_elena").get());
  await assertFails(
    intruderHouse.collection("relationship_people").where("visibleToUids", "array-contains", INTRUDER_UID).set
      ? Promise.reject(new Error("unexpected"))
      : intruderHouse.collection("relationship_people").get()
  );
  await assertFails(
    intruderHouse.collection("relationship_people").doc("rper_intruder").set({
      ...validPerson,
      userId: INTRUDER_UID,
      memberUids: [INTRUDER_UID],
      visibleToUids: [INTRUDER_UID],
    })
  );
  await assertFails(unauthHouse.collection("relationship_people").doc("rper_elena").get());
  // Non-owner non-admin cannot delete creator's person doc; creator CAN delete
  await assertFails(memberHouse.collection("relationship_people").doc("rper_elena").delete());
  // Negative validation: extra ghost field, invalid healthScore (9), future timestamp, or mutating createdAt rejected
  await assertFails(
    creatorHouse.collection("relationship_people").doc("rper_bad_ghost").set({
      ...validPerson,
      ghostField: "should_fail",
    })
  );
  await assertFails(
    creatorHouse.collection("relationship_people").doc("rper_bad_score").set({
      ...validPerson,
      healthScore: 9,
    })
  );
  await assertFails(
    creatorHouse.collection("relationship_people").doc("rper_future").set({
      ...validPerson,
      createdAt: new Date(Date.now() + 600000),
    })
  );
  await assertFails(
    memberHouse.collection("relationship_people").doc("rper_elena").update({
      createdAt: new Date(Date.now() - 500),
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // 2. relationship_links
  await assertSucceeds(
    creatorHouse.collection("relationship_links").doc("rlink_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      sourceId: "rper_elena",
      targetId: "rper_alice",
      relationType: "PARENT",
      customLabel: "Mother",
      notes: "Maternal side",
      clientUpdatedAt: Date.now() - 1000,
      isDeleted: false,
      createdByMemberId: "mem_1",
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    memberHouse.collection("relationship_links").where("memberUids", "array-contains", MEMBER_UID).get()
  );
  await assertFails(intruderHouse.collection("relationship_links").doc("rlink_1").get());
  await assertFails(
    creatorHouse.collection("relationship_links").doc("rlink_bad_enum").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      sourceId: "rper_elena",
      targetId: "rper_alice",
      relationType: "INVALID_LINK",
      customLabel: "",
      notes: "",
      clientUpdatedAt: Date.now() - 1000,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })
  );

  // 3. relationship_interactions
  await assertSucceeds(
    memberHouse.collection("relationship_interactions").doc("rint_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      personId: "rper_elena",
      externalContactId: "",
      personName: "Elena Rivera",
      channel: "VIDEO_CALL",
      summary: "Sunday catch-up call with kids",
      notes: "Planned Thanksgiving dessert menu",
      moodRating: 5,
      interactionTimestamp: Date.now() - 900,
      followUpDateString: "2026-12-08",
      isPrivate: false,
      clientUpdatedAt: Date.now() - 900,
      isDeleted: false,
      createdByMemberId: "mem_2",
      createdByName: "Bob Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("relationship_interactions").where("visibleToUids", "array-contains", CREATOR_UID).get()
  );
  await assertFails(intruderHouse.collection("relationship_interactions").doc("rint_1").get());
  await assertSucceeds(creatorHouse.collection("relationship_interactions").doc("rint_1").delete());

  // 4. relationship_milestones
  await assertSucceeds(
    creatorHouse.collection("relationship_milestones").doc("rmil_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      personId: "rper_elena",
      personName: "Elena Rivera",
      title: "Elena's 65th Birthday Dinner",
      milestoneType: "BIRTHDAY",
      dateString: "2026-06-18",
      isRecurringYearly: true,
      reminderDaysBefore: 7,
      notes: "Book garden patio table",
      isPrivate: false,
      clientUpdatedAt: Date.now() - 800,
      isDeleted: false,
      createdByMemberId: "mem_1",
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    memberHouse.collection("relationship_milestones").where("visibleToUids", "array-contains", MEMBER_UID).get()
  );
  await assertFails(intruderHouse.collection("relationship_milestones").doc("rmil_1").get());

  // 5. external_contacts
  await assertSucceeds(
    creatorHouse.collection("external_contacts").doc("ext_pediatrician").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      fullName: "Dr. Maya Patel",
      organization: "BrightSteps Pediatrics",
      roleOrSpecialty: "Pediatrician",
      category: "PROFESSIONAL",
      phone: "555-0144",
      email: "office@brightsteps.example",
      address: "100 Medical Plaza",
      isEmergencyContact: true,
      tags: ["Doctor", "Emergency", "Kids"],
      checkInFrequency: "QUARTERLY",
      lastContactedAt: Date.now() - 500000,
      nextFollowUpDateString: "2027-02-01",
      notes: "Annual wellness visit scheduled",
      isPrivate: false,
      clientUpdatedAt: Date.now() - 700,
      isDeleted: false,
      createdByMemberId: "mem_1",
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    memberHouse.collection("external_contacts").where("visibleToUids", "array-contains", MEMBER_UID).get()
  );
  await assertSucceeds(
    memberHouse.collection("external_contacts").doc("ext_pediatrician").update({
      nextFollowUpDateString: "2027-03-15",
      updatedAt: new Date(Date.now() - 300),
    })
  );
  await assertFails(intruderHouse.collection("external_contacts").doc("ext_pediatrician").get());
  await assertFails(unauthHouse.collection("external_contacts").doc("ext_pediatrician").get());
  await assertSucceeds(creatorHouse.collection("external_contacts").doc("ext_pediatrician").delete());

  // 6. Server-side privacy isolation (isPrivate: true, visibleToUids: [owner]) across all 4 privacy-scoped collections
  // Reject malformed private doc whose visibleToUids leaks another household member
  await assertFails(
    creatorHouse.collection("relationship_people").doc("rper_bad_priv").set({
      ...validPerson,
      isPrivate: true,
      visibleToUids: memberList,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("relationship_people").doc("rper_private").set({
      ...validPerson,
      fullName: "Private Mentor",
      privateNotes: "Confidential career advice",
      isPrivate: true,
      visibleToUids: [CREATOR_UID],
    })
  );
  await assertSucceeds(creatorHouse.collection("relationship_people").doc("rper_private").get());
  await assertFails(memberHouse.collection("relationship_people").doc("rper_private").get());
  await assertFails(
    memberHouse.collection("relationship_people").doc("rper_private").update({
      healthScore: 2,
      updatedAt: new Date(Date.now() - 100),
    })
  );
  await assertFails(memberHouse.collection("relationship_people").doc("rper_private").delete());

  await assertSucceeds(
    memberHouse.collection("relationship_interactions").doc("rint_private").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      personId: "rper_elena",
      externalContactId: "",
      personName: "Elena Rivera",
      channel: "IN_PERSON",
      summary: "Private gift brainstorming",
      notes: "Surprise party planning",
      moodRating: 5,
      interactionTimestamp: Date.now() - 500,
      followUpDateString: "",
      isPrivate: true,
      clientUpdatedAt: Date.now() - 500,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })
  );
  // Even household owner/admin cannot read or delete another member's private interaction
  await assertFails(creatorHouse.collection("relationship_interactions").doc("rint_private").get());
  await assertFails(creatorHouse.collection("relationship_interactions").doc("rint_private").delete());
  await assertSucceeds(memberHouse.collection("relationship_interactions").doc("rint_private").get());

  await assertSucceeds(
    memberHouse.collection("relationship_milestones").doc("rmil_private").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      personId: "rper_elena",
      personName: "Elena Rivera",
      title: "Secret Surprise Party",
      milestoneType: "OTHER",
      dateString: "2026-07-10",
      isRecurringYearly: false,
      reminderDaysBefore: 7,
      notes: "Do not spoil",
      isPrivate: true,
      clientUpdatedAt: Date.now() - 400,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(creatorHouse.collection("relationship_milestones").doc("rmil_private").get());
  await assertSucceeds(memberHouse.collection("relationship_milestones").doc("rmil_private").delete());

  await assertSucceeds(
    memberHouse.collection("external_contacts").doc("ext_private").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      fullName: "Personal Therapist",
      organization: "Wellness Clinic",
      roleOrSpecialty: "Counselor",
      category: "PROFESSIONAL",
      phone: "555-0199",
      email: "",
      address: "",
      isEmergencyContact: false,
      tags: ["Health"],
      checkInFrequency: "MONTHLY",
      lastContactedAt: Date.now() - 300000,
      nextFollowUpDateString: "2027-01-15",
      notes: "Private",
      isPrivate: true,
      clientUpdatedAt: Date.now() - 300,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(creatorHouse.collection("external_contacts").doc("ext_private").get());
  await assertFails(creatorHouse.collection("external_contacts").doc("ext_private").delete());
  await assertSucceeds(memberHouse.collection("external_contacts").doc("ext_private").get());

  // 7. RELATIONSHIPS activity event allowed
  await assertSucceeds(
    creatorHouse.collection("activity").doc("act_rel_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "RELATIONSHIPS",
      actionType: "ADDED",
      summary: "Logged check-in with Elena Rivera",
      deepLinkUri: "familyos://relationships",
      timestampMillis: Date.now() - 200,
      createdAt: now,
      updatedAt: now,
    })
  );

  // 8. Care outreach & annual gift budget fields on relationship_people, relationship_milestones, external_contacts, and workspace settings
  await assertSucceeds(
    creatorHouse.collection("relationship_people").doc("rper_gift_care").set({
      ...validPerson,
      whatsappNumber: "+15550109988",
      instagramHandle: "elena.rivera",
      preferredCareChannel: "WHATSAPP",
      giftEligible: true,
      giftAllocationPercent: 25.0,
      giftsPerYearOverride: 2,
      giftIdeas: "Cashmere wrap & herbal tea box",
      giftStatus: "PLANNED",
    })
  );
  await assertSucceeds(
    memberHouse.collection("relationship_people").doc("rper_gift_care").update({
      giftAllocationPercent: 30.5,
      giftStatus: "PURCHASED",
      updatedAt: new Date(Date.now() - 100),
    })
  );
  // Reject out-of-range giftAllocationPercent (>100 or <0) or invalid care channel / gift status
  await assertFails(
    creatorHouse.collection("relationship_people").doc("rper_gift_care").update({
      giftAllocationPercent: 105.0,
      updatedAt: new Date(Date.now() - 50),
    })
  );
  await assertFails(
    creatorHouse.collection("relationship_people").doc("rper_gift_care").update({
      preferredCareChannel: "TELEGRAM",
      updatedAt: new Date(Date.now() - 50),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("relationship_milestones").doc("rmil_care").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      personId: "rper_gift_care",
      personName: "Elena Rivera",
      title: "Mother's Day Brunch",
      milestoneType: "FAMILY_TRADITION",
      dateString: "2026-05-10",
      isRecurringYearly: true,
      reminderDaysBefore: 7,
      notes: "Send brunch invite & gift",
      isPrivate: false,
      careActionType: "GIFT_AND_MESSAGE",
      includeGift: true,
      giftStatus: "PLANNED",
      clientUpdatedAt: Date.now() - 200,
      isDeleted: false,
      createdByMemberId: "mem_1",
      createdByName: "Alice Rivera",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    creatorHouse.collection("relationship_milestones").doc("rmil_care").update({
      giftStatus: "WRAPPED_INVALID",
      updatedAt: new Date(Date.now() - 50),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("external_contacts").doc("ext_gift_care").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      fullName: "Neighbor Tom",
      organization: "Next Door",
      roleOrSpecialty: "Friend & Neighbor",
      category: "COMMUNITY",
      phone: "555-0177",
      email: "tom@example.com",
      address: "102 Maple St",
      isEmergencyContact: false,
      tags: ["Neighbor", "Birthday"],
      checkInFrequency: "MONTHLY",
      lastContactedAt: Date.now() - 400000,
      nextFollowUpDateString: "2027-01-10",
      notes: "Watches plants when we travel",
      isPrivate: false,
      whatsappNumber: "+15550107777",
      instagramHandle: "neighbor.tom",
      preferredCareChannel: "INSTAGRAM",
      giftEligible: true,
      giftAllocationPercent: 5.0,
      giftsPerYearOverride: 1,
      giftIdeas: "Local coffee beans",
      giftStatus: "NONE",
      clientUpdatedAt: Date.now() - 200,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    creatorHouse.collection("external_contacts").doc("ext_gift_care").update({
      giftAllocationPercent: -2.0,
      updatedAt: new Date(Date.now() - 50),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("workspace").doc("settings").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      measurementSystem: "IMPERIAL",
      autoConvertUnits: true,
      currencySymbol: "$",
      defaultMinStockLevel: 1.0,
      defaultCardStyleSerialized: "",
      defaultInventoryPrintGroupedByLocation: false,
      defaultShoppingPrintScope: 0,
      includePricesOnPrintedPdfs: true,
      includePhotosOnPrintedPdfs: true,
      weeklyBudgetCents: 17500,
      monthlyBudgetCents: 75000,
      mealRemindersEnabled: true,
      expiryAlertsEnabled: true,
      groceryRemindersEnabled: true,
      breakfastDefaultTime: "08:00",
      lunchDefaultTime: "12:30",
      dinnerDefaultTime: "18:30",
      snackDefaultTime: "15:30",
      defaultMealLeadMinutes: 30,
      expiryWarningHours: 48,
      groceryTripDay: "Saturday",
      groceryTripTime: "10:00",
      autoSyncMealsToGoogleCalendar: false,
      annualGiftBudgetCents: 120000,
      relationshipRemindersEnabled: true,
      relationshipLeadDays: 7,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("workspace").doc("settings").update({
      annualGiftBudgetCents: 150000,
      relationshipRemindersEnabled: true,
      relationshipLeadDays: 14,
      updatedAt: new Date(Date.now() - 50),
    })
  );
  await assertFails(
    creatorHouse.collection("workspace").doc("settings").update({
      relationshipLeadDays: 120,
      updatedAt: new Date(Date.now() - 20),
    })
  );
});

test("Database parity audit: profile avatarPhotoUri and workspace settings reminder/budget fields", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: [CREATOR_UID, MEMBER_UID],
      memberNames: ["Alice Rivera", "Bob Rivera"],
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: now,
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);

  await assertSucceeds(
    creatorHouse.collection("profiles").doc("mem_alice").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      name: "Alice Rivera",
      role: "Parent",
      avatarColorHex: "#10B981",
      portionMultiplier: 1.0,
      allergies: [],
      dietaryRestrictions: [],
      dislikes: [],
      favoriteFoods: ["Salmon"],
      linkedUid: CREATOR_UID,
      avatarPhotoUri: "content://media/external/images/42",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("profiles").doc("mem_alice").update({
      avatarPhotoUri: "file:///data/user/0/com.example/files/avatar.jpg",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    creatorHouse.collection("profiles").doc("mem_alice").update({
      avatarPhotoUri: "x".repeat(805),
      updatedAt: new Date(Date.now() - 400),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("workspace").doc("settings").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      measurementSystem: "IMPERIAL",
      autoConvertUnits: true,
      currencySymbol: "$",
      defaultMinStockLevel: 1.0,
      defaultCardStyleSerialized: "",
      defaultInventoryPrintGroupedByLocation: false,
      defaultShoppingPrintScope: 0,
      includePricesOnPrintedPdfs: true,
      includePhotosOnPrintedPdfs: true,
      weeklyBudgetCents: 17500,
      monthlyBudgetCents: 75000,
      mealRemindersEnabled: true,
      expiryAlertsEnabled: true,
      groceryRemindersEnabled: true,
      breakfastDefaultTime: "08:00",
      lunchDefaultTime: "12:30",
      dinnerDefaultTime: "18:30",
      snackDefaultTime: "15:30",
      defaultMealLeadMinutes: 30,
      expiryWarningHours: 48,
      groceryTripDay: "Saturday",
      groceryTripTime: "10:00",
      autoSyncMealsToGoogleCalendar: false,
      calendarEventRemindersEnabled: true,
      calendarEventLeadMinutes: 45,
      maintenanceRemindersEnabled: true,
      budgetAlertsEnabled: true,
      budgetAlertThresholdPercent: 85,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("workspace").doc("settings").update({
      calendarEventRemindersEnabled: false,
      calendarEventLeadMinutes: 15,
      maintenanceRemindersEnabled: false,
      budgetAlertsEnabled: true,
      budgetAlertThresholdPercent: 90,
      updatedAt: new Date(Date.now() - 250),
    })
  );
  await assertFails(
    creatorHouse.collection("workspace").doc("settings").update({
      budgetAlertThresholdPercent: 5,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    creatorHouse.collection("workspace").doc("settings").update({
      calendarEventLeadMinutes: 2000,
      updatedAt: new Date(Date.now() - 100),
    })
  );
});

test("Co-Admin ownerUid preservation & hardened Suite subcollection schemas", async () => {
  await seedCreatorHouseholdAndCode();
  const CAROL_UID = "carol_member_789";
  const memberList = [CREATOR_UID, MEMBER_UID, CAROL_UID];
  const now = new Date(Date.now() - 1000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera", "Carol Rivera"],
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: now,
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const coAdminHouse = testEnv.authenticatedContext(MEMBER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const memberCarolHouse = testEnv.authenticatedContext(CAROL_UID).firestore().collection("households").doc(HOUSEHOLD_ID);

  // Co-Admin can update Alice's shared wardrobe item when preserving ownerUid, but cannot hijack ownerUid
  await assertSucceeds(
    creatorHouse.collection("wardrobe_items").doc("witem_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      name: "Linen Blazer",
      category: "OUTERWEAR",
      season: "SPRING",
      color: "Sand",
      size: "M",
      brand: "Studio",
      fabricCareNotes: "Dry clean",
      ownerMemberId: "mem_1",
      ownerMemberName: "Alice Rivera",
      ownerUid: CREATOR_UID,
      wearCountSinceWash: 1,
      totalWearCount: 3,
      maxWearsBeforeWash: 3,
      status: "CLEAN",
      privateItem: false,
      favorite: true,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    coAdminHouse.collection("wardrobe_items").doc("witem_shared").update({
      ownerUid: CREATOR_UID,
      status: "WORN",
      wearCountSinceWash: 2,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    coAdminHouse.collection("wardrobe_items").doc("witem_shared").update({
      ownerUid: MEMBER_UID,
      status: "WORN",
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Suite subcollection: reject unwhitelisted fields on create
  await assertFails(
    creatorHouse.collection("maintenance_tasks").doc("maint_extra_key").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Clean Dryer Vent",
      systemCategory: "SAFETY",
      scheduleType: "SEASONAL",
      dueDateString: "2026-12-10",
      status: "SCHEDULED",
      assignedMemberId: "mem_1",
      assignedMemberName: "Alice Rivera",
      estimatedCostCents: 0,
      notes: "",
      checklistPinned: false,
      completedAtMillis: 0,
      unexpectedInjectedKey: "evil",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    creatorHouse.collection("maintenance_tasks").doc("maint_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Test Smoke Alarms",
      systemCategory: "SAFETY",
      scheduleType: "WEEKLY",
      dueDateString: "2026-12-12",
      status: "SCHEDULED",
      assignedMemberId: "mem_3",
      assignedMemberName: "Carol Rivera",
      estimatedCostCents: 0,
      notes: "Press test button",
      checklistPinned: true,
      completedAtMillis: 0,
      createdAt: now,
      updatedAt: now,
    })
  );
  // Non-admin member Carol can check off completion fields, but cannot overwrite task title or cost
  await assertSucceeds(
    memberCarolHouse.collection("maintenance_tasks").doc("maint_shared").update({
      status: "COMPLETED",
      completedAtMillis: Date.now() - 200,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    memberCarolHouse.collection("maintenance_tasks").doc("maint_shared").update({
      title: "Hijacked Task",
      estimatedCostCents: 99999,
      updatedAt: new Date(Date.now() - 100),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("calendar_events").doc("cal_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Dentist Visit",
      dateString: "2026-12-20",
      startTime: "10:00",
      endTime: "11:00",
      allDay: false,
      eventCategory: "APPOINTMENT",
      memberIds: ["mem_1"],
      memberNames: ["Alice Rivera"],
      locationOrNote: "Suite 200",
      weatherTag: "",
      colorKey: "indigo",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Co-Admin can edit shared calendar event; non-owner non-admin member Carol cannot
  await assertSucceeds(
    coAdminHouse.collection("calendar_events").doc("cal_shared").update({
      locationOrNote: "Suite 204",
      updatedAt: new Date(Date.now() - 50),
    })
  );
  await assertFails(
    memberCarolHouse.collection("calendar_events").doc("cal_shared").update({
      title: "Canceled",
      updatedAt: new Date(Date.now() - 25),
    })
  );
});


test("Database parity audit: profile avatarPhotoUri and workspace settings reminder/budget fields", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: [CREATOR_UID, MEMBER_UID],
      memberNames: ["Alice Rivera", "Bob Rivera"],
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: now,
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);

  await assertSucceeds(
    creatorHouse.collection("profiles").doc("mem_alice").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      name: "Alice Rivera",
      role: "Parent",
      avatarColorHex: "#10B981",
      portionMultiplier: 1.0,
      allergies: [],
      dietaryRestrictions: [],
      dislikes: [],
      favoriteFoods: ["Salmon"],
      linkedUid: CREATOR_UID,
      avatarPhotoUri: "content://media/external/images/42",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("profiles").doc("mem_alice").update({
      avatarPhotoUri: "file:///data/user/0/com.example/files/avatar.jpg",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    creatorHouse.collection("profiles").doc("mem_alice").update({
      avatarPhotoUri: "x".repeat(805),
      updatedAt: new Date(Date.now() - 400),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("workspace").doc("settings").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: [CREATOR_UID, MEMBER_UID],
      measurementSystem: "IMPERIAL",
      autoConvertUnits: true,
      currencySymbol: "$",
      defaultMinStockLevel: 1.0,
      defaultCardStyleSerialized: "",
      defaultInventoryPrintGroupedByLocation: false,
      defaultShoppingPrintScope: 0,
      includePricesOnPrintedPdfs: true,
      includePhotosOnPrintedPdfs: true,
      weeklyBudgetCents: 17500,
      monthlyBudgetCents: 75000,
      mealRemindersEnabled: true,
      expiryAlertsEnabled: true,
      groceryRemindersEnabled: true,
      breakfastDefaultTime: "08:00",
      lunchDefaultTime: "12:30",
      dinnerDefaultTime: "18:30",
      snackDefaultTime: "15:30",
      defaultMealLeadMinutes: 30,
      expiryWarningHours: 48,
      groceryTripDay: "Saturday",
      groceryTripTime: "10:00",
      autoSyncMealsToGoogleCalendar: false,
      calendarEventRemindersEnabled: true,
      calendarEventLeadMinutes: 45,
      maintenanceRemindersEnabled: true,
      budgetAlertsEnabled: true,
      budgetAlertThresholdPercent: 85,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    creatorHouse.collection("workspace").doc("settings").update({
      calendarEventRemindersEnabled: false,
      calendarEventLeadMinutes: 15,
      maintenanceRemindersEnabled: false,
      budgetAlertsEnabled: true,
      budgetAlertThresholdPercent: 90,
      updatedAt: new Date(Date.now() - 250),
    })
  );
  await assertFails(
    creatorHouse.collection("workspace").doc("settings").update({
      budgetAlertThresholdPercent: 5,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    creatorHouse.collection("workspace").doc("settings").update({
      calendarEventLeadMinutes: 2000,
      updatedAt: new Date(Date.now() - 100),
    })
  );
});

test("Co-Admin ownerUid preservation & hardened Suite subcollection schemas", async () => {
  await seedCreatorHouseholdAndCode();
  const CAROL_UID = "carol_member_789";
  const memberList = [CREATOR_UID, MEMBER_UID, CAROL_UID];
  const now = new Date(Date.now() - 1000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera", "Carol Rivera"],
      adminUids: [CREATOR_UID, MEMBER_UID],
      updatedAt: now,
    });
  });

  const creatorHouse = testEnv.authenticatedContext(CREATOR_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const coAdminHouse = testEnv.authenticatedContext(MEMBER_UID).firestore().collection("households").doc(HOUSEHOLD_ID);
  const memberCarolHouse = testEnv.authenticatedContext(CAROL_UID).firestore().collection("households").doc(HOUSEHOLD_ID);

  // Co-Admin can update Alice's shared wardrobe item when preserving ownerUid, but cannot hijack ownerUid
  await assertSucceeds(
    creatorHouse.collection("wardrobe_items").doc("witem_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      name: "Linen Blazer",
      category: "OUTERWEAR",
      season: "SPRING",
      color: "Sand",
      size: "M",
      brand: "Studio",
      fabricCareNotes: "Dry clean",
      ownerMemberId: "mem_1",
      ownerMemberName: "Alice Rivera",
      ownerUid: CREATOR_UID,
      wearCountSinceWash: 1,
      totalWearCount: 3,
      maxWearsBeforeWash: 3,
      status: "CLEAN",
      privateItem: false,
      favorite: true,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    coAdminHouse.collection("wardrobe_items").doc("witem_shared").update({
      ownerUid: CREATOR_UID,
      status: "WORN",
      wearCountSinceWash: 2,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    coAdminHouse.collection("wardrobe_items").doc("witem_shared").update({
      ownerUid: MEMBER_UID,
      status: "WORN",
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Suite subcollection: reject unwhitelisted fields on create
  await assertFails(
    creatorHouse.collection("maintenance_tasks").doc("maint_extra_key").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Clean Dryer Vent",
      systemCategory: "SAFETY",
      scheduleType: "SEASONAL",
      dueDateString: "2026-12-10",
      status: "SCHEDULED",
      assignedMemberId: "mem_1",
      assignedMemberName: "Alice Rivera",
      estimatedCostCents: 0,
      notes: "",
      checklistPinned: false,
      completedAtMillis: 0,
      unexpectedInjectedKey: "evil",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    creatorHouse.collection("maintenance_tasks").doc("maint_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Test Smoke Alarms",
      systemCategory: "SAFETY",
      scheduleType: "WEEKLY",
      dueDateString: "2026-12-12",
      status: "SCHEDULED",
      assignedMemberId: "mem_3",
      assignedMemberName: "Carol Rivera",
      estimatedCostCents: 0,
      notes: "Press test button",
      checklistPinned: true,
      completedAtMillis: 0,
      createdAt: now,
      updatedAt: now,
    })
  );
  // Non-admin member Carol can check off completion fields, but cannot overwrite task title or cost
  await assertSucceeds(
    memberCarolHouse.collection("maintenance_tasks").doc("maint_shared").update({
      status: "COMPLETED",
      completedAtMillis: Date.now() - 200,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    memberCarolHouse.collection("maintenance_tasks").doc("maint_shared").update({
      title: "Hijacked Task",
      estimatedCostCents: 99999,
      updatedAt: new Date(Date.now() - 100),
    })
  );

  await assertSucceeds(
    creatorHouse.collection("calendar_events").doc("cal_shared").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      title: "Dentist Visit",
      dateString: "2026-12-20",
      startTime: "10:00",
      endTime: "11:00",
      allDay: false,
      eventCategory: "APPOINTMENT",
      memberIds: ["mem_1"],
      memberNames: ["Alice Rivera"],
      locationOrNote: "Suite 200",
      weatherTag: "",
      colorKey: "indigo",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Co-Admin can edit shared calendar event; non-owner non-admin member Carol cannot
  await assertSucceeds(
    coAdminHouse.collection("calendar_events").doc("cal_shared").update({
      locationOrNote: "Suite 204",
      updatedAt: new Date(Date.now() - 50),
    })
  );
  await assertFails(
    memberCarolHouse.collection("calendar_events").doc("cal_shared").update({
      title: "Canceled",
      updatedAt: new Date(Date.now() - 25),
    })
  );
});

test("Home Library, Study Areas & Personal Growth: shared catalog & study areas vs private growth goals and notes", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();

  const houseCreator = creatorDb.collection("households").doc(HOUSEHOLD_ID);
  const houseMember = memberDb.collection("households").doc(HOUSEHOLD_ID);
  const houseIntruder = intruderDb.collection("households").doc(HOUSEHOLD_ID);

  // 1. Shared Home Library book can be created by creator and read/updated by household member
  await assertSucceeds(
    houseCreator.collection("library_books").doc("book_atomic_habits").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      title: "Atomic Habits",
      author: "James Clear",
      isbn: "978-0735211292",
      categoryName: "PERSONAL_GROWTH",
      formatName: "HARDCOVER",
      shelfLocation: "Living Room Bookcase • Shelf B",
      studyAreaId: "area_quiet_study",
      totalPages: 320,
      currentPage: 120,
      readingStatus: "READING",
      ownerMemberId: "all",
      currentReaderMemberId: "mem_1",
      borrowerName: "",
      borrowedDateEpochDay: 0,
      dueDateEpochDay: 0,
      rating: 5,
      keyTakeaway: "1% daily improvements compound.",
      tags: ["Habits", "Focus"],
      isFavorite: true,
      isPrivate: false,
      clientUpdatedAt: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(houseMember.collection("library_books").doc("book_atomic_habits").get());
  await assertFails(houseIntruder.collection("library_books").doc("book_atomic_habits").get());

  // 2. Shared Study Area creation and member read
  await assertSucceeds(
    houseCreator.collection("study_areas").doc("area_quiet_study").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      name: "Sanctuary Deep Focus Desk",
      roomLocation: "Home Office",
      environmentTypeName: "DEEP_FOCUS_DESK",
      status: "AVAILABLE",
      capacity: 1,
      noiseLevelLabel: "Silent Zone",
      lightingProfile: "Warm Desk Lamp",
      equipmentChecklistJson: "[]",
      assignedMemberId: "mem_1",
      currentSessionTopic: "Architecture Study",
      quietHoursSchedule: "Weekdays 19:00 - 21:30",
      nextScheduledBlockEpochMillis: 0,
      readinessScore: 95,
      notes: "Phone-free desk",
      clientUpdatedAt: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(houseMember.collection("study_areas").doc("area_quiet_study").get());

  // 3. Private personal growth goal created by member is readable by owner, blocked for other household members
  await assertSucceeds(
    houseMember.collection("growth_goals").doc("goal_private_member").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      memberId: "mem_2",
      title: "Private Journaling & Mindfulness Mastery",
      pillarName: "MINDFULNESS_SPIRITUAL",
      status: "ACTIVE",
      targetSkillOrOutcome: "20 minutes daily reflection",
      linkedBookId: "book_atomic_habits",
      preferredStudyAreaId: "area_quiet_study",
      habitPrompt: "Evening reflection",
      habitCadenceName: "DAILY",
      targetMinutesPerWeek: 140,
      loggedMinutesThisWeek: 40,
      totalLoggedMinutes: 200,
      streakDays: 5,
      lastCompletedEpochDay: 20400,
      targetDateEpochDay: 20500,
      rewardPointsOnCompletion: 35,
      milestonesJson: "[]",
      reflectionSummary: "Feeling centered",
      isPrivate: true,
      clientUpdatedAt: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(houseMember.collection("growth_goals").doc("goal_private_member").get());
  await assertFails(houseCreator.collection("growth_goals").doc("goal_private_member").get());

  // 4. Private study reflection note created by member is isolated to owner
  await assertSucceeds(
    houseMember.collection("study_notes").doc("note_private_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: [MEMBER_UID],
      memberId: "mem_2",
      bookId: "book_atomic_habits",
      growthGoalId: "goal_private_member",
      noteTypeName: "PERSONAL_REFLECTION",
      title: "Private Study Reflection",
      quoteOrHighlight: "You do not rise to the level of your goals.",
      pageReference: "p. 27",
      reflectionBody: "Focus on evening cue design.",
      actionItem: "Prepare desk at 18:45",
      tags: ["Reflection"],
      isPinned: true,
      isPrivate: true,
      createdAtEpochDay: 20400,
      clientUpdatedAt: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(houseMember.collection("study_notes").doc("note_private_1").get());
  await assertFails(houseCreator.collection("study_notes").doc("note_private_1").get());
});

test("Admin & Household Governance: invitesLocked, ownership transfer, 6-space library permissions, and immutable audit_logs", async () => {
  const CREATOR_UID = "admin_creator_1";
  const COADMIN_UID = "admin_coadmin_2";
  const MEMBER_UID = "admin_member_3";
  const OUTSIDER_UID = "admin_outsider_4";
  const HOUSEHOLD_ID = "house_admin_suite";
  const CODE = "FAM-9X7K2M";
  const now = new Date(Date.now() - 5000);
  const memberList = [CREATOR_UID, COADMIN_UID, MEMBER_UID];

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.collection("households").doc(HOUSEHOLD_ID).set({
      ownerId: CREATOR_UID,
      householdName: "Rivera Sanctuary",
      inviteCode: CODE,
      memberUids: memberList,
      memberNames: ["Alice", "Bob", "Carol"],
      adminUids: [CREATOR_UID, COADMIN_UID],
      invitesLocked: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("household_codes").doc(CODE).set({
      code: CODE,
      householdId: HOUSEHOLD_ID,
      householdName: "Rivera Sanctuary",
      ownerId: CREATOR_UID,
      invitesLocked: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("household_memberships").doc(`${HOUSEHOLD_ID}_${CREATOR_UID}`).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Rivera Sanctuary",
      inviteCode: CODE,
      ownerId: CREATOR_UID,
      userId: CREATOR_UID,
      displayName: "Alice",
      email: "alice@example.com",
      role: "Creator",
      status: "approved",
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("household_memberships").doc(`${HOUSEHOLD_ID}_${COADMIN_UID}`).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Rivera Sanctuary",
      inviteCode: CODE,
      ownerId: CREATOR_UID,
      userId: COADMIN_UID,
      displayName: "Bob",
      email: "bob@example.com",
      role: "Co-Admin",
      status: "approved",
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("households").doc(HOUSEHOLD_ID)
      .collection("workspace").doc("permissions").set({
        userId: CREATOR_UID,
        householdId: HOUSEHOLD_ID,
        memberUids: memberList,
        adminUids: [CREATOR_UID, COADMIN_UID],
        policyJson: "{}",
        memberPolicies: {
          [MEMBER_UID]: {
            isCoAdmin: false,
            libraryGrowthView: true,
            libraryGrowthCreate: false,
            libraryGrowthCheckOff: true,
          },
        },
        lastResetEpochMillis: 0,
        lastResetSpaces: [],
        lastResetByName: "",
        createdAt: now,
        updatedAt: now,
      });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const coadminDb = testEnv.authenticatedContext(COADMIN_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const outsiderDb = testEnv.authenticatedContext(OUTSIDER_UID).firestore();

  // 1. 6-space permission enforcement: MEMBER with libraryGrowthCreate=false is blocked from creating library_books
  await assertFails(
    memberDb.collection("households").doc(HOUSEHOLD_ID)
      .collection("library_books").doc("book_denied_1").set({
        userId: MEMBER_UID,
        householdId: HOUSEHOLD_ID,
        memberUids: memberList,
        visibleToUids: memberList,
        title: "Restricted Book",
        author: "Author",
        isbn: "",
        categoryName: "NON_FICTION",
        formatName: "HARDCOVER",
        shelfLocation: "Shelf A",
        studyAreaId: "",
        totalPages: 120,
        currentPage: 0,
        readingStatus: "TO_READ",
        ownerMemberId: "mem_3",
        currentReaderMemberId: "",
        borrowerName: "",
        borrowedDateEpochDay: 0,
        dueDateEpochDay: 0,
        rating: 0,
        keyTakeaway: "",
        tags: [],
        isFavorite: false,
        isPrivate: false,
        clientUpdatedAt: Date.now() - 500,
        createdAt: now,
        updatedAt: now,
      })
  );

  // 2. Invite lock enforcement: Creator locks invites, outsider join request is blocked server-side
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      invitesLocked: true,
      updatedAt: new Date(Date.now() - 2000),
    })
  );
  await assertSucceeds(
    creatorDb.collection("household_codes").doc(CODE).update({
      invitesLocked: true,
      updatedAt: new Date(Date.now() - 2000),
    })
  );
  await assertFails(
    outsiderDb.collection("household_memberships").doc(`${HOUSEHOLD_ID}_${OUTSIDER_UID}`).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Rivera Sanctuary",
      inviteCode: CODE,
      ownerId: CREATOR_UID,
      userId: OUTSIDER_UID,
      displayName: "Dana",
      email: "dana@example.com",
      role: "Family Member",
      status: "pending",
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Unlocking invites allows outsider join request
  await assertSucceeds(
    creatorDb.collection("household_codes").doc(CODE).update({
      invitesLocked: false,
      updatedAt: new Date(Date.now() - 1500),
    })
  );
  await assertSucceeds(
    outsiderDb.collection("household_memberships").doc(`${HOUSEHOLD_ID}_${OUTSIDER_UID}`).set({
      householdId: HOUSEHOLD_ID,
      householdName: "Rivera Sanctuary",
      inviteCode: CODE,
      ownerId: CREATOR_UID,
      userId: OUTSIDER_UID,
      displayName: "Dana",
      email: "dana@example.com",
      role: "Family Member",
      status: "pending",
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // 3. Immutable Admin Audit Logs: Co-Admin can append, Member cannot append, nobody can tamper summary, only Creator can delete
  const auditDocRef = (db) =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("audit_logs").doc("audit_1");

  await assertFails(
    memberDb.collection("households").doc(HOUSEHOLD_ID).collection("audit_logs").doc("audit_bad").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actionName: "HOUSE_RULES_UPDATED",
      categoryName: "RULES_SPACES",
      actorName: "Carol",
      actorRoleBadge: "TEEN",
      targetLabel: "House Rules",
      summary: "Unauthorized audit entry",
      timestampMillis: Date.now() - 1000,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    auditDocRef(coadminDb).set({
      userId: COADMIN_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actionName: "QUIET_HOURS_UPDATED",
      categoryName: "RULES_SPACES",
      actorName: "Bob",
      actorRoleBadge: "CO-ADMIN",
      targetLabel: "Quiet Hours",
      summary: "Enabled quiet hours 22:00 - 07:00",
      timestampMillis: Date.now() - 1000,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Members can read audit logs via memberUids query
  await assertSucceeds(
    memberDb.collection("households").doc(HOUSEHOLD_ID)
      .collection("audit_logs").where("memberUids", "array-contains", MEMBER_UID).get()
  );

  // Tampering summary is denied even for Admins
  await assertFails(
    auditDocRef(creatorDb).update({
      summary: "Tampered history",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Co-Admin cannot delete audit log; Founding Creator CAN delete
  await assertFails(auditDocRef(coadminDb).delete());
  await assertSucceeds(auditDocRef(creatorDb).delete());

  // 4. Safeguarded Ownership Transfer:
  // Co-Admin cannot transfer ownership; Creator cannot transfer to non-member OUTSIDER_UID
  await assertFails(
    coadminDb.collection("households").doc(HOUSEHOLD_ID).update({
      ownerId: COADMIN_UID,
      adminUids: [COADMIN_UID, CREATOR_UID],
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      ownerId: OUTSIDER_UID,
      adminUids: [OUTSIDER_UID, CREATOR_UID],
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Founding Creator transfers ownership cleanly to approved member COADMIN_UID
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).update({
      ownerId: COADMIN_UID,
      adminUids: [COADMIN_UID, CREATOR_UID],
      updatedAt: new Date(Date.now() - 400),
    })
  );
  await assertSucceeds(
    creatorDb.collection("household_codes").doc(CODE).update({
      ownerId: COADMIN_UID,
      updatedAt: new Date(Date.now() - 350),
    })
  );
  await assertSucceeds(
    creatorDb.collection("household_memberships").doc(`${HOUSEHOLD_ID}_${CREATOR_UID}`).update({
      ownerId: COADMIN_UID,
      role: "Co-Admin",
      updatedAt: new Date(Date.now() - 300),
    })
  );
});

test("Household checklists & checklist_runs: shared member CRUD, private list isolation, schema checks, intruders blocked", async () => {
  await seedCreatorHouseholdAndCode();
  const created = new Date(Date.now() - 5000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: created,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const now = new Date(Date.now() - 1000);

  const sharedChecklist = {
    userId: CREATOR_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    privateItem: false,
    ownerUid: CREATOR_UID,
    title: "Weekend Beach Trip Packing",
    description: "Everything for Saturday at the coast",
    category: "TRAVEL_PACKING",
    linkedSpace: "WARDROBE",
    recurrence: "ONE_TIME",
    resetDaysCsv: "",
    resetTime: "06:00",
    lastResetCycleKey: "2026-12-05",
    templateBlueprint: false,
    pinned: true,
    archived: false,
    ownerMemberId: "mem_1",
    ownerMemberName: "Alice Rivera",
    createdByMemberId: "mem_1",
    createdByName: "Alice Rivera",
    gamificationEnabled: false,
    pointsReward: 25,
    requiresApproval: false,
    approvalStatus: "NONE",
    approvedByName: "",
    approvalNote: "",
    streakCount: 0,
    bestStreakCount: 0,
    lastCompletedDateString: "",
    sectionsJson: "[]",
    itemsJson: "[]",
    clientUpdatedAt: Date.now() - 1000,
    createdAt: now,
    updatedAt: now,
  };

  const sharedRef = (db) =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("checklists").doc("chk_shared_1");

  // Unauthenticated and intruder denied
  await assertFails(sharedRef(unauthDb).set(sharedChecklist));
  await assertFails(sharedRef(intruderDb).set({ ...sharedChecklist, userId: INTRUDER_UID, ownerUid: INTRUDER_UID }));

  // Creator creates shared checklist; approved co-member reads & updates it
  await assertSucceeds(sharedRef(creatorDb).set(sharedChecklist));
  await assertSucceeds(sharedRef(memberDb).get());
  await assertSucceeds(
    sharedRef(memberDb).update({
      title: "Weekend Beach Trip Packing (Updated)",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(sharedRef(intruderDb).get());

  // Invalid blank title rejected
  await assertFails(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("checklists").doc("chk_bad").set({
      ...sharedChecklist,
      title: "",
    })
  );

  // Private checklist owned by CREATOR_UID is strictly isolated from MEMBER_UID
  const privateChecklist = {
    ...sharedChecklist,
    title: "My Secret Surprise Birthday List",
    privateItem: true,
    ownerUid: CREATOR_UID,
    visibleToUids: [CREATOR_UID],
  };
  const privRef = (db) =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("checklists").doc("chk_priv_1");

  await assertSucceeds(privRef(creatorDb).set(privateChecklist));
  await assertSucceeds(privRef(creatorDb).get());
  await assertFails(privRef(memberDb).get());
  await assertFails(
    privRef(memberDb).update({
      title: "Snooped",
      updatedAt: new Date(Date.now() - 400),
    })
  );
  await assertFails(privRef(memberDb).delete());

  // Checklist run log (shared + private)
  const sharedRunRef = (db) =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("checklist_runs").doc("run_1");
  const sharedRun = {
    userId: MEMBER_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    privateItem: false,
    ownerUid: MEMBER_UID,
    checklistId: "chk_shared_1",
    checklistTitle: "Weekend Beach Trip Packing",
    category: "TRAVEL_PACKING",
    cycleKey: "2026-12-05",
    completedItemCount: 8,
    totalItemCount: 8,
    completionPercent: 100,
    completedByMemberId: "mem_2",
    completedByMemberName: "Bob Rivera",
    pointsAwarded: 25,
    approvalStatus: "APPROVED",
    approvedByName: "Alice Rivera",
    notes: "Packed and ready!",
    timestampMillis: Date.now() - 300,
    createdAt: now,
    updatedAt: now,
  };
  await assertSucceeds(sharedRunRef(memberDb).set(sharedRun));
  await assertSucceeds(sharedRunRef(creatorDb).get());
  await assertFails(sharedRunRef(intruderDb).get());

  // Membership fan-out update on shared checklist_runs succeeds for household admin,
  // while mutating run content (pointsAwarded / notes / privateItem) remains strictly denied
  await assertSucceeds(
    sharedRunRef(creatorDb).update({
      memberUids: memberList,
      visibleToUids: memberList,
      updatedAt: new Date(Date.now() - 250),
    })
  );
  await assertFails(
    sharedRunRef(creatorDb).update({
      pointsAwarded: 999,
      updatedAt: new Date(Date.now() - 220),
    })
  );
  await assertFails(
    sharedRunRef(memberDb).update({
      notes: "Tampered history",
      updatedAt: new Date(Date.now() - 210),
    })
  );

  // Private run log isolated to owner
  const privRunRef = (db) =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("checklist_runs").doc("run_priv_1");
  await assertSucceeds(
    privRunRef(creatorDb).set({
      ...sharedRun,
      userId: CREATOR_UID,
      ownerUid: CREATOR_UID,
      privateItem: true,
      visibleToUids: [CREATOR_UID],
    })
  );
  await assertFails(privRunRef(memberDb).get());
  await assertFails(
    privRunRef(memberDb).update({
      memberUids: memberList,
      visibleToUids: memberList,
      updatedAt: new Date(Date.now() - 205),
    })
  );

  // Activity feed supports CHECKLIST category
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("activity").doc("act_chk_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "CHECKLIST",
      actionType: "COMPLETED",
      summary: "Completed Weekend Beach Trip Packing",
      deepLinkUri: "familyos://checklists",
      timestampMillis: Date.now() - 200,
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("22. Goals, goal_projects, and project_tasks enforce shared collaboration, strict private visibleToUids isolation, schema validation, and GOALS_PROJECTS checklist linkage", async () => {
  await seedCreatorHouseholdAndCode();
  const created = new Date(Date.now() - 5000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: created,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const now = new Date(Date.now() - 1500);

  // 1. Shared Goal CRUD + intruder denial + invalid title rejection
  const sharedGoal = {
    userId: CREATOR_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    ownerUid: CREATOR_UID,
    privateItem: false,
    title: "Summer Backyard Oasis",
    description: "Build seating, lights, and herb garden.",
    category: "FAMILY_HOME",
    status: "ACTIVE",
    targetDateEpochDay: 21000,
    ownerMemberId: "mem_1",
    ownerMemberName: "Alice Rivera",
    pinned: true,
    archived: false,
    milestonesJson: "[]",
    linkedChecklistIdsJson: "[\"chk_goal_1\"]",
    linkedGrowthGoalId: "",
    clientUpdatedAt: Date.now() - 1000,
    createdAt: now,
    updatedAt: now,
  };

  const goalRef = (db, id = "goal_shared_1") =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("goals").doc(id);

  await assertFails(goalRef(unauthDb).set(sharedGoal));
  await assertFails(goalRef(intruderDb).set({ ...sharedGoal, userId: INTRUDER_UID, ownerUid: INTRUDER_UID }));

  await assertSucceeds(goalRef(creatorDb).set(sharedGoal));
  await assertSucceeds(goalRef(memberDb).get());
  await assertSucceeds(
    goalRef(memberDb).update({
      status: "ON_TRACK",
      updatedAt: new Date(Date.now() - 800),
    })
  );
  await assertFails(goalRef(intruderDb).get());
  await assertFails(goalRef(creatorDb, "goal_bad").set({ ...sharedGoal, title: "" }));

  // Private Goal isolated strictly to ownerUid
  const privateGoal = {
    ...sharedGoal,
    title: "Secret Anniversary Surprise",
    privateItem: true,
    ownerUid: CREATOR_UID,
    visibleToUids: [CREATOR_UID],
  };
  await assertSucceeds(goalRef(creatorDb, "goal_priv_1").set(privateGoal));
  await assertSucceeds(goalRef(creatorDb, "goal_priv_1").get());
  await assertFails(goalRef(memberDb, "goal_priv_1").get());
  await assertFails(goalRef(memberDb, "goal_priv_1").update({ title: "Snooped", updatedAt: new Date(Date.now() - 700) }));
  await assertFails(goalRef(memberDb, "goal_priv_1").delete());

  // 2. Shared & Private GoalProject
  const sharedProject = {
    userId: CREATOR_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    ownerUid: CREATOR_UID,
    privateItem: false,
    goalId: "goal_shared_1",
    linkedGrowthGoalId: "",
    title: "Patio Lighting & Seating",
    description: "String lights and cedar bench.",
    status: "ACTIVE",
    priority: "HIGH",
    startDateEpochDay: 20900,
    targetDateEpochDay: 20950,
    leadMemberId: "mem_2",
    leadMemberName: "Bob Rivera",
    budgetAllocatedCents: 45000,
    expensesJson: "[]",
    linkedChecklistIdsJson: "[\"chk_goal_1\"]",
    clientUpdatedAt: Date.now() - 1000,
    createdAt: now,
    updatedAt: now,
  };
  const projectRef = (db, id = "proj_shared_1") =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("goal_projects").doc(id);

  await assertSucceeds(projectRef(creatorDb).set(sharedProject));
  await assertSucceeds(projectRef(memberDb).get());
  await assertSucceeds(projectRef(memberDb).update({ budgetAllocatedCents: 50000, updatedAt: new Date(Date.now() - 600) }));
  await assertFails(projectRef(intruderDb).get());
  await assertFails(projectRef(creatorDb, "proj_bad_budget").set({ ...sharedProject, budgetAllocatedCents: -100 }));

  const privateProject = {
    ...sharedProject,
    goalId: "goal_priv_1",
    title: "Private Gift Ordering",
    privateItem: true,
    visibleToUids: [CREATOR_UID],
  };
  await assertSucceeds(projectRef(creatorDb, "proj_priv_1").set(privateProject));
  await assertFails(projectRef(memberDb, "proj_priv_1").get());

  // 3. Shared & Private ProjectTask
  const sharedTask = {
    userId: MEMBER_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    ownerUid: MEMBER_UID,
    privateItem: false,
    projectId: "proj_shared_1",
    goalId: "goal_shared_1",
    milestoneId: "",
    title: "Hang weatherproof string lights",
    notes: "Use stainless hooks",
    status: "IN_PROGRESS",
    priority: "HIGH",
    assignedMemberId: "mem_2",
    assignedMemberName: "Bob Rivera",
    dueDateEpochDay: 20920,
    estimatedMinutes: 60,
    dependsOnTaskIdsJson: "[]",
    subTasksJson: "[]",
    linkedChecklistIdsJson: "[]",
    sortOrder: 0,
    completedAtMillis: 0,
    clientUpdatedAt: Date.now() - 900,
    createdAt: now,
    updatedAt: now,
  };
  const taskRef = (db, id = "ptask_shared_1") =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("project_tasks").doc(id);

  await assertSucceeds(taskRef(memberDb).set(sharedTask));
  await assertSucceeds(taskRef(creatorDb).get());
  await assertSucceeds(taskRef(creatorDb).update({ status: "DONE", completedAtMillis: Date.now() - 500, updatedAt: new Date(Date.now() - 500) }));
  await assertFails(taskRef(intruderDb).get());

  const privateTask = {
    ...sharedTask,
    userId: CREATOR_UID,
    ownerUid: CREATOR_UID,
    projectId: "proj_priv_1",
    goalId: "goal_priv_1",
    privateItem: true,
    visibleToUids: [CREATOR_UID],
  };
  await assertSucceeds(taskRef(creatorDb, "ptask_priv_1").set(privateTask));
  await assertFails(taskRef(memberDb, "ptask_priv_1").get());

  // 4. Checklist with linkedSpace == GOALS_PROJECTS and Activity with entityCategory == GOALS
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("checklists").doc("chk_goal_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      privateItem: false,
      ownerUid: CREATOR_UID,
      title: "Patio Hardware Supply Run",
      description: "Linked to Backyard Oasis project",
      category: "HOME_OPS",
      linkedSpace: "GOALS_PROJECTS",
      recurrence: "ONE_TIME",
      resetDaysCsv: "",
      resetTime: "06:00",
      lastResetCycleKey: "2026-12-05",
      templateBlueprint: false,
      pinned: false,
      archived: false,
      ownerMemberId: "mem_1",
      ownerMemberName: "Alice Rivera",
      createdByMemberId: "mem_1",
      createdByName: "Alice Rivera",
      gamificationEnabled: false,
      pointsReward: 15,
      requiresApproval: false,
      approvalStatus: "NONE",
      approvedByName: "",
      approvalNote: "",
      streakCount: 0,
      bestStreakCount: 0,
      lastCompletedDateString: "",
      sectionsJson: "[]",
      itemsJson: "[]",
      clientUpdatedAt: Date.now() - 400,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("activity").doc("act_goal_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "GOALS",
      actionType: "ADDED",
      summary: "Created goal Summer Backyard Oasis",
      deepLinkUri: "familyos://goals",
      timestampMillis: Date.now() - 300,
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("Cross-System Routines Hub: shared read/write, private isolation, and immutable run logs", async () => {
  await seedCreatorHouseholdAndCode();
  const created = new Date(Date.now() - 5000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      memberNames: ["Alice Rivera", "Bob Rivera"],
      updatedAt: created,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();
  const now = new Date(Date.now() - 1000);

  const routineRef = (db, id = "rtn_shared_1") =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("routines").doc(id);

  // 1. Shared Routine
  const sharedRoutine = {
    userId: CREATOR_UID,
    householdId: HOUSEHOLD_ID,
    memberUids: memberList,
    visibleToUids: memberList,
    ownerUid: CREATOR_UID,
    privateItem: false,
    title: "Morning Family Launch",
    description: "Kitchen + Chores + Body Care",
    timeBlock: "MORNING",
    scheduledTime: "07:00",
    recurrence: "DAILY",
    daysOfWeekCsv: "",
    lastResetCycleKey: "2026-12-05",
    assignedMemberIdsJson: "[\"mem_1\",\"mem_2\"]",
    assignedMemberNamesJson: "[\"Alice Rivera\",\"Bob Rivera\"]",
    stepsJson: "[{\"id\":\"s1\",\"title\":\"Prep breakfast\",\"estimatedSeconds\":300,\"targetSpace\":\"KITCHEN_MEAL_PREP\"}]",
    gamificationEnabled: true,
    pointsReward: 25,
    requiresApproval: false,
    approvalStatus: "NONE",
    approvedByName: "",
    approvalNote: "",
    streakCount: 3,
    bestStreakCount: 5,
    lastCompletedDateString: "2026-12-04",
    pinned: true,
    templateBlueprint: false,
    archived: false,
    ownerMemberId: "mem_1",
    ownerMemberName: "Alice Rivera",
    createdByMemberId: "mem_1",
    createdByName: "Alice Rivera",
    clientUpdatedAt: Date.now() - 1000,
    createdAt: now,
    updatedAt: now,
  };

  await assertSucceeds(routineRef(creatorDb).set(sharedRoutine));
  await assertSucceeds(routineRef(memberDb).get());
  await assertSucceeds(
    routineRef(memberDb).update({
      streakCount: 4,
      bestStreakCount: 5,
      lastCompletedDateString: "2026-12-05",
      updatedAt: new Date(Date.now() - 600),
    })
  );
  await assertFails(routineRef(intruderDb).get());
  await assertFails(
    routineRef(creatorDb, "rtn_bad_points").set({ ...sharedRoutine, pointsReward: 99999 })
  );

  // 2. Private Routine isolation
  const privateRoutine = {
    ...sharedRoutine,
    title: "Private Evening Wind-Down",
    timeBlock: "EVENING",
    privateItem: true,
    visibleToUids: [CREATOR_UID],
  };
  await assertSucceeds(routineRef(creatorDb, "rtn_priv_1").set(privateRoutine));
  await assertFails(routineRef(memberDb, "rtn_priv_1").get());
  await assertFails(
    routineRef(memberDb, "rtn_priv_1").update({ title: "Hijacked", updatedAt: new Date(Date.now() - 500) })
  );
  await assertFails(routineRef(memberDb, "rtn_priv_1").delete());

  // 3. RoutineRunLog (create + visibility + immutability)
  const runRef = (db, id = "rrun_1") =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("routine_runs").doc(id);

  await assertSucceeds(
    runRef(memberDb, "rrun_1").set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      visibleToUids: memberList,
      ownerUid: MEMBER_UID,
      privateItem: false,
      routineId: "rtn_shared_1",
      routineTitle: "Morning Family Launch",
      timeBlock: "MORNING",
      cycleKey: "2026-12-05",
      completedStepCount: 1,
      totalStepCount: 1,
      completionPercent: 100,
      durationSecondsSpent: 290,
      completedByMemberId: "mem_2",
      completedByMemberName: "Bob Rivera",
      pointsAwarded: 25,
      approvalStatus: "APPROVED",
      approvedByName: "Alice Rivera",
      notes: "Completed cleanly",
      timestampMillis: Date.now() - 400,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(runRef(creatorDb, "rrun_1").get());
  await assertFails(
    runRef(creatorDb, "rrun_1").update({ pointsAwarded: 999, updatedAt: new Date(Date.now() - 300) })
  );

  // 4. Activity Feed with entityCategory == ROUTINES
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("activity").doc("act_rtn_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "ROUTINES",
      actionType: "COMPLETED",
      summary: "Completed routine 'Morning Family Launch'",
      deepLinkUri: "familyos://routines",
      timestampMillis: Date.now() - 250,
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("EM Finance dual-scope isolation: private /users vault vs shared /households finance", async () => {
  await seedCreatorHouseholdAndCode();
  const now = new Date(Date.now() - 1000);
  const memberList = [CREATOR_UID, MEMBER_UID];
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();
  const intruderDb = testEnv.authenticatedContext(INTRUDER_UID).firestore();

  // 1. Private /users/{uid} vault strictly isolated to owner
  const privLocRef = (db) => db.collection("users").doc(CREATOR_UID).collection("moneyLocations").doc("ml_priv_1");
  await assertSucceeds(
    privLocRef(creatorDb).set({
      userId: CREATOR_UID,
      ownerUid: CREATOR_UID,
      scope: "PERSONAL_PRIVATE",
      name: "Alice Personal Checking",
      type: "BANK_CHECKING",
      balanceCents: 245000,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(privLocRef(creatorDb).get());
  await assertFails(privLocRef(memberDb).get());
  await assertFails(privLocRef(intruderDb).get());
  await assertFails(
    privLocRef(memberDb).set({
      userId: CREATOR_UID,
      ownerUid: CREATOR_UID,
      scope: "PERSONAL_PRIVATE",
      name: "Tampered",
      type: "BANK_CHECKING",
      balanceCents: 1,
      createdAt: now,
      updatedAt: now,
    })
  );

  // 2. Shared household moneyLocations, expenses, and creditCards
  const sharedLocRef = (db) => db.collection("households").doc(HOUSEHOLD_ID).collection("moneyLocations").doc("ml_shared_1");
  await assertSucceeds(
    sharedLocRef(creatorDb).set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      scope: "FAMILY_SHARED",
      ownerUid: CREATOR_UID,
      createdByUid: CREATOR_UID,
      createdByName: "Alice Rivera",
      name: "Family Treasury Checking",
      type: "BANK_CHECKING",
      institutionName: "Ally Bank",
      last4Digits: "4421",
      balanceCents: 850000,
      linkedAccountId: "",
      annualYieldPercent: 0.5,
      storageLocationNote: "Primary bills checking",
      ownerMemberId: "mem_1",
      ownerLabel: "Household",
      countsTowardHomeBankBacking: true,
      lastVerifiedAtMillis: Date.now() - 1000,
      updatedAtMillis: Date.now() - 1000,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(sharedLocRef(memberDb).get());
  await assertFails(sharedLocRef(intruderDb).get());

  // Partner / member without restrictive financeAccess can add shared bill
  const expenseRef = (db) => db.collection("households").doc(HOUSEHOLD_ID).collection("expenses").doc("exp_1");
  await assertSucceeds(
    expenseRef(memberDb).set({
      userId: MEMBER_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      scope: "FAMILY_SHARED",
      ownerUid: MEMBER_UID,
      createdByUid: MEMBER_UID,
      createdByName: "Bob Rivera",
      name: "Fiber Internet",
      category: "UTILITIES",
      ownershipScope: "HOUSEHOLD",
      amountCents: 7900,
      dueDayOfMonth: 12,
      isAutoPay: true,
      isSubscription: false,
      paidThisMonth: false,
      lastPaidDateIso: "",
      notes: "Autopay checking",
      updatedAtMillis: Date.now() - 900,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(expenseRef(creatorDb).get());

  // 3. Activity Feed with entityCategory == FINANCE
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("activity").doc("act_fin_1").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      actorName: "Alice Rivera",
      entityCategory: "FINANCE",
      actionType: "ADDED",
      summary: "Added Home Bank Treasury Checking account",
      deepLinkUri: "familyos://finance",
      timestampMillis: Date.now() - 500,
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("EM Family Home Bank: two-phase approvals, Junior lock/cap, immutable ledger, governance blocklist", async () => {
  await seedCreatorHouseholdAndCode();
  const JUNIOR_UID = "junior_sam_777";
  const now = new Date(Date.now() - 1000);
  const memberList = [CREATOR_UID, MEMBER_UID, JUNIOR_UID];
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("households").doc(HOUSEHOLD_ID).update({
      memberUids: memberList,
      updatedAt: now,
    });
  });

  const creatorDb = testEnv.authenticatedContext(CREATOR_UID).firestore();
  const juniorDb = testEnv.authenticatedContext(JUNIOR_UID).firestore();
  const memberDb = testEnv.authenticatedContext(MEMBER_UID).firestore();

  // Admin creates FinanceAccess role for Junior (max 2500 cents, locked Save/Give jars)
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("financeAccess").doc(JUNIOR_UID).set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      memberUid: JUNIOR_UID,
      familyMemberId: "mem_junior",
      displayName: "Sam Rivera",
      email: "sam@example.com",
      role: "JUNIOR",
      categoryLabel: "Child",
      status: "ACTIVE",
      householdCreator: false,
      customOverrides: false,
      canViewHouseholdOverview: true,
      canViewBudgetAndBills: false,
      canEditBudgetAndBills: false,
      canViewMilestonesAndWishlist: true,
      canEditMilestonesAndWishlist: false,
      canViewAccountsAndCashFlow: false,
      canEditAccountsAndCashFlow: false,
      canManageHomeBank: false,
      canApproveTransfers: false,
      canManageFamilyAndRoles: false,
      canUseAiAdvisor: true,
      hideHouseholdBankBalances: true,
      lockSaveAndGiveJars: true,
      maxTransferRequestCents: 2500,
      allowancePaused: false,
      updatedAtMillis: Date.now() - 900,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Junior cannot escalate their own role
  await assertFails(
    juniorDb.collection("households").doc(HOUSEHOLD_ID).collection("financeAccess").doc(JUNIOR_UID).update({
      role: "ADMIN",
      canApproveTransfers: true,
      updatedAt: new Date(Date.now() - 800),
    })
  );

  // Admin creates Spend Jar + Save Jar for Junior
  const spendRef = (db) => db.collection("households").doc(HOUSEHOLD_ID).collection("homeBankAccounts").doc("hb_spend_sam");
  const saveRef = (db) => db.collection("households").doc(HOUSEHOLD_ID).collection("homeBankAccounts").doc("hb_save_sam");
  await assertSucceeds(
    spendRef(creatorDb).set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      ownerMemberId: "mem_junior",
      ownerUid: JUNIOR_UID,
      ownerName: "Sam Rivera",
      accountType: "SPEND_JAR",
      title: "Sam Spend Jar",
      balanceCents: 4000,
      pendingHoldCents: 0,
      interestApyPercent: 0.0,
      locked: false,
      colorHex: "#4F46E5",
      notes: "",
      updatedAtMillis: Date.now() - 850,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    saveRef(creatorDb).set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      ownerMemberId: "mem_junior",
      ownerUid: JUNIOR_UID,
      ownerName: "Sam Rivera",
      accountType: "SAVE_JAR",
      title: "Sam Save Jar",
      balanceCents: 10000,
      pendingHoldCents: 0,
      interestApyPercent: 3.0,
      locked: true,
      colorHex: "#0EA5E9",
      notes: "",
      updatedAtMillis: Date.now() - 850,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Junior cannot directly credit their own jar balance
  await assertFails(
    spendRef(juniorDb).update({
      balanceCents: 999999,
      updatedAt: new Date(Date.now() - 800),
    })
  );

  // Junior cannot request above maxTransferRequestCents (2500)
  const reqRef = (db, id = "hbreq_1") =>
    db.collection("households").doc(HOUSEHOLD_ID).collection("homeBankTransferRequests").doc(id);

  await assertFails(
    reqRef(juniorDb, "hbreq_over_cap").set({
      userId: JUNIOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      requesterMemberId: "mem_junior",
      requesterUid: JUNIOR_UID,
      requesterName: "Sam Rivera",
      sourceAccountId: "hb_spend_sam",
      requestType: "SPEND_WITHDRAWAL",
      amountCents: 3000,
      title: "Video Game",
      note: "Too expensive",
      status: "PENDING_REAL_ACTION",
      payoutMethod: "CASH_HANDOFF",
      updatedAtMillis: Date.now() - 750,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Junior cannot withdraw from locked Save Jar
  await assertFails(
    reqRef(juniorDb, "hbreq_locked_save").set({
      userId: JUNIOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      requesterMemberId: "mem_junior",
      requesterUid: JUNIOR_UID,
      requesterName: "Sam Rivera",
      sourceAccountId: "hb_save_sam",
      requestType: "SPEND_WITHDRAWAL",
      amountCents: 1000,
      title: "Break piggy bank",
      note: "",
      status: "PENDING_REAL_ACTION",
      payoutMethod: "CASH_HANDOFF",
      updatedAtMillis: Date.now() - 750,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Valid two-phase transfer request within cap from Spend Jar
  await assertSucceeds(
    reqRef(juniorDb, "hbreq_1").set({
      userId: JUNIOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      requesterMemberId: "mem_junior",
      requesterUid: JUNIOR_UID,
      requesterName: "Sam Rivera",
      sourceAccountId: "hb_spend_sam",
      requestType: "SPEND_WITHDRAWAL",
      amountCents: 1500,
      title: "LEGO Polybag",
      note: "Earned allowance",
      status: "PENDING_REAL_ACTION",
      payoutMethod: "CASH_HANDOFF",
      updatedAtMillis: Date.now() - 700,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Junior cannot self-approve to MARKED_PAID
  await assertFails(
    reqRef(juniorDb, "hbreq_1").update({
      status: "MARKED_PAID",
      updatedAt: new Date(Date.now() - 650),
    })
  );

  // Parent/Admin marks paid, then settles
  await assertSucceeds(
    reqRef(creatorDb, "hbreq_1").update({
      status: "MARKED_PAID",
      reviewedByUid: CREATOR_UID,
      reviewedByName: "Alice Rivera",
      reviewedAtMillis: Date.now() - 600,
      updatedAtMillis: Date.now() - 600,
      updatedAt: new Date(Date.now() - 600),
    })
  );
  await assertSucceeds(
    reqRef(juniorDb, "hbreq_1").update({
      status: "SETTLED",
      settledAtMillis: Date.now() - 550,
      updatedAtMillis: Date.now() - 550,
      updatedAt: new Date(Date.now() - 550),
    })
  );
  // Terminal SETTLED request cannot be re-opened
  await assertFails(
    reqRef(creatorDb, "hbreq_1").update({
      status: "DECLINED",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Immutable Home Bank double-entry transaction ledger
  const hbTxRef = (db) => db.collection("households").doc(HOUSEHOLD_ID).collection("homeBankTransactions").doc("hbtx_1");
  await assertSucceeds(
    hbTxRef(creatorDb).set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      accountId: "hb_spend_sam",
      memberUid: JUNIOR_UID,
      memberName: "Sam Rivera",
      direction: "DEBIT",
      category: "SPEND_PAYOUT",
      amountCents: 1500,
      runningBalanceCents: 2500,
      relatedTransferRequestId: "hbreq_1",
      note: "Settled cash payout for LEGO Polybag",
      createdByUid: CREATOR_UID,
      createdByName: "Alice Rivera",
      createdAtMillis: Date.now() - 520,
      createdAt: now,
    })
  );
  // Updating any Home Bank ledger entry is strictly forbidden
  await assertFails(
    hbTxRef(creatorDb).update({
      amountCents: 100,
    })
  );

  // Governance blocklist denies blocked member reads
  await assertSucceeds(
    creatorDb.collection("households").doc(HOUSEHOLD_ID).collection("financeGovernance").doc("security").set({
      userId: CREATOR_UID,
      householdId: HOUSEHOLD_ID,
      memberUids: memberList,
      blockedMemberUids: [MEMBER_UID],
      requireAdminConfirmationForLargeTransfer: true,
      auditExportEnabled: true,
      updatedAtMillis: Date.now() - 400,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(spendRef(memberDb).get());
});





