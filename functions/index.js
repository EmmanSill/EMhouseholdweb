const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { logger } = require("firebase-functions");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const app = initializeApp();
const DATABASE_ID =
  process.env.FAMILYOS_FIRESTORE_DATABASE ||
  "ai-studio-android-familyos-e8c8c096-60a8-4672-8ccb-acfa8d576653";

function db() {
  return getFirestore(app, DATABASE_ID);
}

/**
 * Daily scheduled digest (08:00 UTC) checking each household's unpaid recurring expenses
 * due within 3 days and recording a structured finance digest entry in `finance_reminders`
 * so connected devices can display synchronized due-soon notifications.
 */
exports.dailyHouseholdBillDigest = onSchedule("0 8 * * *", async () => {
  const firestore = db();
  const householdsSnap = await firestore.collection("households").get();
  const today = new Date();
  const todayDom = today.getUTCDate();
  const monthKey = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`;

  for (const hhDoc of householdsSnap.docs) {
    const householdId = hhDoc.id;
    const expensesSnap = await firestore
      .collection("households")
      .doc(householdId)
      .collection("finance_recurring_expenses")
      .where("paidThisMonth", "==", false)
      .get();

    const dueSoon = [];
    for (const expDoc of expensesSnap.docs) {
      const data = expDoc.data();
      const dueDay = Number(data.dueDayOfMonth || 1);
      const delta = dueDay - todayDom;
      if (delta >= 0 && delta <= 3) {
        dueSoon.push({
          id: expDoc.id,
          name: String(data.name || "Scheduled Bill"),
          amountCents: Number(data.amountCents || 0),
          dueDayOfMonth: dueDay,
        });
      }
    }

    if (dueSoon.length === 0) continue;

    const totalDueCents = dueSoon.reduce((sum, item) => sum + item.amountCents, 0);
    const digestId = `digest_bills_${monthKey}_${todayDom}`;
    await firestore
      .collection("households")
      .doc(householdId)
      .collection("finance_reminders")
      .doc(digestId)
      .set(
        {
          id: digestId,
          scope: "FAMILY_SHARED",
          title: `${dueSoon.length} household bill(s) due within 3 days`,
          reminderType: "BILL_DUE",
          dueDateEpochMillis: Date.now(),
          repeatMonthly: false,
          amountCents: totalDueCents,
          completedThisMonth: false,
          isEnabled: true,
          updatedAtMillis: Date.now(),
          generatedByServerAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  }

  logger.info("Completed dailyHouseholdBillDigest across households", {
    householdCount: householdsSnap.size,
  });
});

/**
 * Monthly scheduled Save Jar APY interest posting (1st of each month at 09:00 UTC).
 * Evaluates active SAVE_INTEREST rules and Save Jars across households and appends
 * an idempotent monthly interest transaction in `home_bank_transactions`.
 */
exports.monthlyHomeBankSaveInterest = onSchedule("0 9 1 * *", async () => {
  const firestore = db();
  const householdsSnap = await firestore.collection("households").get();
  const now = new Date();
  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

  for (const hhDoc of householdsSnap.docs) {
    const hhRef = firestore.collection("households").doc(hhDoc.id);
    const accountsSnap = await hhRef
      .collection("home_bank_accounts")
      .where("accountType", "==", "SAVE_JAR")
      .get();

    for (const accDoc of accountsSnap.docs) {
      const acc = accDoc.data();
      const balanceCents = Number(acc.balanceCents || 0);
      const apyPercent = Number(acc.interestApyPercent || 0);
      if (balanceCents <= 0 || apyPercent <= 0) continue;

      const interestCents = Math.round((balanceCents * (apyPercent / 100)) / 12);
      if (interestCents <= 0) continue;

      const txId = `interest_${accDoc.id}_${monthKey}`;
      const txRef = hhRef.collection("home_bank_transactions").doc(txId);
      const existing = await txRef.get();
      if (existing.exists) continue;

      const nextBalance = balanceCents + interestCents;
      const batch = firestore.batch();
      batch.update(accDoc.ref, {
        balanceCents: nextBalance,
        updatedAtMillis: Date.now(),
      });
      batch.set(txRef, {
        id: txId,
        accountId: accDoc.id,
        direction: "CREDIT",
        category: "INTEREST",
        amountCents: interestCents,
        runningBalanceAfterCents: nextBalance,
        note: `Monthly Save Jar APY (${apyPercent.toFixed(2)}%) for ${monthKey}`,
        actorName: "Home Bank Automation",
        createdAtMillis: Date.now(),
      });
      await batch.commit();
    }
  }

  logger.info("Completed monthlyHomeBankSaveInterest", { monthKey });
});

/**
 * Firestore trigger stamping server audit timestamps on Home Bank transfer request
 * status transitions (`PENDING_REAL_ACTION` -> `MARKED_PAID` -> `SETTLED` / `DECLINED`).
 */
exports.onHomeBankTransferRequestWritten = onDocumentWritten(
  {
    document: "households/{householdId}/home_bank_transfer_requests/{requestId}",
    database: DATABASE_ID,
  },
  async (event) => {
    const after = event.data?.after;
    if (!after || !after.exists) return;

    const data = after.data();
    if (!data || data.serverAuditedStatus === data.status) return;

    await after.ref.set(
      {
        serverAuditedStatus: data.status || "PENDING_REAL_ACTION",
        serverAuditedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
);
