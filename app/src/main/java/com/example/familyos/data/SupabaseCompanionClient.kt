package com.example.familyos.data

import android.net.Uri
import com.example.BuildConfig
import com.example.familyos.model.ChoreTask
import com.example.familyos.model.GroceryItem
import com.example.familyos.model.HouseholdNote
import com.example.familyos.model.PlannedMeal
import com.example.familyos.model.RecurringBill
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class SupabaseSession(
  val accessToken: String,
  val userEmail: String,
)

data class CloudHousehold(
  val id: String,
  val name: String,
  val inviteCode: String,
)

data class CloudSyncBundle(
  val groceries: List<GroceryItem>,
  val chores: List<ChoreTask>,
  val meals: List<PlannedMeal>,
  val bills: List<RecurringBill>,
  val notes: List<HouseholdNote>,
)

object SupabaseCompanionClient {
  private val baseUrl: String
    get() = BuildConfig.SUPABASE_URL.trim().trimEnd('/')

  private val anonKey: String
    get() = BuildConfig.SUPABASE_ANON_KEY.trim()

  fun isConfigured(): Boolean =
    (baseUrl.startsWith("https://") || baseUrl.startsWith("http://10.0.2.2")) && anonKey.length > 20

  fun googleOAuthStartUrl(): String {
    val redirect = URLEncoder.encode("familyos://auth-callback", "UTF-8")
    return "$baseUrl/auth/v1/authorize?provider=google&redirect_to=$redirect"
  }

  fun parseAuthCallback(uri: Uri?): SupabaseSession? {
    if (uri == null || uri.scheme != "familyos") return null
    val fragment = uri.fragment.orEmpty()
    val params = fragment
      .split("&")
      .mapNotNull { part ->
        val idx = part.indexOf('=')
        if (idx <= 0) null
        else part.substring(0, idx) to Uri.decode(part.substring(idx + 1))
      }
      .toMap()
    val token = params["access_token"] ?: uri.getQueryParameter("access_token")
    if (token.isNullOrBlank()) return null
    return SupabaseSession(
      accessToken = token,
      userEmail = params["email"] ?: "Google Account",
    )
  }

  suspend fun fetchUserEmail(accessToken: String): String = withContext(Dispatchers.IO) {
    val result = request("GET", "/auth/v1/user", accessToken, null)
    val json = result.getOrNull()?.let { runCatching { JSONObject(it) }.getOrNull() }
    json?.optString("email")?.takeIf { it.isNotBlank() } ?: "Signed-In Member"
  }

  suspend fun createHousehold(
    session: SupabaseSession,
    householdName: String,
    displayName: String,
  ): Result<CloudHousehold> = withContext(Dispatchers.IO) {
    val body = JSONObject()
      .put("p_name", householdName.trim().take(80))
      .put("p_display_name", displayName.trim().take(60).ifEmpty { "Household Admin" })
    request("POST", "/rest/v1/rpc/create_household_with_owner", session.accessToken, body.toString())
      .mapCatching { raw -> parseHousehold(JSONObject(raw)) }
  }

  suspend fun joinHouseholdByCode(
    session: SupabaseSession,
    inviteCode: String,
    displayName: String,
    role: String = "Member",
  ): Result<CloudHousehold> = withContext(Dispatchers.IO) {
    val cleanCode = inviteCode.trim().uppercase().replace(Regex("[^A-Z0-9-]"), "").take(16)
    val body = JSONObject()
      .put("p_invite_code", cleanCode)
      .put("p_display_name", displayName.trim().take(60).ifEmpty { "Family Member" })
      .put("p_role", role.trim().take(40).ifEmpty { "Member" })
    request("POST", "/rest/v1/rpc/join_household_by_code", session.accessToken, body.toString())
      .mapCatching { raw -> parseHousehold(JSONObject(raw)) }
  }

  suspend fun fetchSyncBundle(
    session: SupabaseSession,
    householdId: String,
  ): Result<CloudSyncBundle> = withContext(Dispatchers.IO) {
    runCatching {
      val q = "household_id=eq.${URLEncoder.encode(householdId, "UTF-8")}&limit=100"
      val grocArr = JSONArray(request("GET", "/rest/v1/groceries?$q", session.accessToken, null).getOrThrow())
      val choreArr = JSONArray(request("GET", "/rest/v1/chores?$q&is_deleted=eq.false", session.accessToken, null).getOrThrow())
      val mealArr = JSONArray(request("GET", "/rest/v1/planned_meals?$q", session.accessToken, null).getOrThrow())
      val billArr = JSONArray(request("GET", "/rest/v1/finance_recurring_bills?$q", session.accessToken, null).getOrThrow())
      val noteArr = JSONArray(request("GET", "/rest/v1/household_notes?$q", session.accessToken, null).getOrThrow())

      val groceries = List(grocArr.length()) { i ->
        val o = grocArr.getJSONObject(i)
        val qty = o.optDouble("quantity", 1.0)
        val unit = o.optString("unit", "pcs")
        GroceryItem(
          id = o.optString("id"),
          name = o.optString("name"),
          category = o.optString("category", "Pantry"),
          quantity = "$qty $unit",
          estimatedCostCents = 450,
          assignedTo = "Family",
          reason = o.optString("restock_reason", "Manual"),
          isPurchased = o.optBoolean("is_purchased", false),
        )
      }

      val chores = List(choreArr.length()) { i ->
        val o = choreArr.getJSONObject(i)
        ChoreTask(
          id = o.optString("id"),
          title = o.optString("title"),
          zone = o.optString("zone", "Home"),
          assignedTo = o.optString("assigned_member_name", "Family").ifBlank { "Family" },
          dueLabel = o.optString("due_date", "Today").ifBlank { "Today" },
          points = o.optInt("points", 15),
          completed = o.optString("status", "PENDING").equals("COMPLETED", ignoreCase = true),
        )
      }

      val meals = List(mealArr.length()) { i ->
        val o = mealArr.getJSONObject(i)
        PlannedMeal(
          id = o.optString("id"),
          dateLabel = o.optString("date_iso", "Today").ifBlank { "Today" },
          slot = o.optString("meal_slot", "Dinner").lowercase().replaceFirstChar { it.uppercase() },
          title = o.optString("recipe_title"),
          cookName = o.optString("assigned_member_name", "Family").ifBlank { "Family" },
          servingTime = "18:30",
          servings = 4,
          status = when (o.optString("prep_status", "NOT_STARTED").uppercase()) {
            "SERVED" -> "Served"
            "READY" -> "Ready"
            "PREPARING", "COOKING" -> "Preparing"
            else -> "Not Started"
          },
        )
      }

      val bills = List(billArr.length()) { i ->
        val o = billArr.getJSONObject(i)
        RecurringBill(
          id = o.optString("id"),
          name = o.optString("name"),
          category = o.optString("category", "Utilities"),
          amountCents = o.optLong("amount_cents", 0L),
          dueDay = o.optInt("due_day_of_month", 1),
          autoPay = o.optBoolean("is_auto_pay", false),
          paidThisMonth = o.optBoolean("paid_this_month", false),
        )
      }

      val notes = List(noteArr.length()) { i ->
        val o = noteArr.getJSONObject(i)
        HouseholdNote(
          id = o.optString("id"),
          title = o.optString("title"),
          dueLabel = "Synced",
          author = "Family",
          completed = o.optBoolean("is_completed", false),
        )
      }

      CloudSyncBundle(groceries, chores, meals, bills, notes)
    }
  }

  suspend fun upsertGrocery(session: SupabaseSession, householdId: String, item: GroceryItem) {
    val body = JSONObject()
      .put("id", item.id)
      .put("household_id", householdId)
      .put("name", item.name.take(120))
      .put("category", item.category.take(60))
      .put("quantity", 1)
      .put("unit", item.quantity.take(24))
      .put("is_purchased", item.isPurchased)
      .put("restock_reason", item.reason.take(40))
    request("POST", "/rest/v1/groceries?on_conflict=household_id,id", session.accessToken, body.toString(), upsert = true)
  }

  suspend fun upsertChore(session: SupabaseSession, householdId: String, chore: ChoreTask) {
    val body = JSONObject()
      .put("id", chore.id)
      .put("household_id", householdId)
      .put("title", chore.title.take(160))
      .put("zone", chore.zone.take(40))
      .put("assigned_member_name", chore.assignedTo.take(60))
      .put("due_date", chore.dueLabel.take(40))
      .put("points", chore.points)
      .put("status", if (chore.completed) "COMPLETED" else "PENDING")
      .put("is_deleted", false)
    request("POST", "/rest/v1/chores?on_conflict=household_id,id", session.accessToken, body.toString(), upsert = true)
  }

  suspend fun upsertMeal(session: SupabaseSession, householdId: String, meal: PlannedMeal) {
    val body = JSONObject()
      .put("id", meal.id)
      .put("household_id", householdId)
      .put("date_iso", meal.dateLabel.take(40))
      .put("meal_slot", meal.slot.uppercase())
      .put("recipe_title", meal.title.take(160))
      .put("prep_status", meal.status.uppercase().replace(" ", "_"))
      .put("assigned_member_name", meal.cookName.take(60))
    request("POST", "/rest/v1/planned_meals?on_conflict=household_id,id", session.accessToken, body.toString(), upsert = true)
  }

  suspend fun upsertBill(session: SupabaseSession, householdId: String, bill: RecurringBill) {
    val body = JSONObject()
      .put("id", bill.id)
      .put("household_id", householdId)
      .put("name", bill.name.take(120))
      .put("category", bill.category.take(60))
      .put("amount_cents", bill.amountCents)
      .put("due_day_of_month", bill.dueDay)
      .put("is_auto_pay", bill.autoPay)
      .put("paid_this_month", bill.paidThisMonth)
    request("POST", "/rest/v1/finance_recurring_bills?on_conflict=household_id,id", session.accessToken, body.toString(), upsert = true)
  }

  suspend fun upsertNote(session: SupabaseSession, householdId: String, note: HouseholdNote) {
    val body = JSONObject()
      .put("id", note.id)
      .put("household_id", householdId)
      .put("title", note.title.take(160))
      .put("body", note.dueLabel.take(200))
      .put("is_completed", note.completed)
    request("POST", "/rest/v1/household_notes?on_conflict=household_id,id", session.accessToken, body.toString(), upsert = true)
  }

  private fun parseHousehold(json: JSONObject): CloudHousehold = CloudHousehold(
    id = json.getString("id"),
    name = json.optString("name", "FamilyOS Home"),
    inviteCode = json.optString("invite_code", ""),
  )

  private fun request(
    method: String,
    path: String,
    accessToken: String,
    jsonBody: String?,
    upsert: Boolean = false,
  ): Result<String> = runCatching {
    if (!isConfigured()) error("Supabase URL and anon key are not configured in BuildConfig.")
    val conn = (URL("$baseUrl$path").openConnection() as HttpURLConnection).apply {
      requestMethod = method
      connectTimeout = 12_000
      readTimeout = 15_000
      setRequestProperty("apikey", anonKey)
      setRequestProperty("Authorization", "Bearer $accessToken")
      setRequestProperty("Accept", "application/json")
      if (upsert) {
        setRequestProperty("Prefer", "resolution=merge-duplicates,return=minimal")
      }
      if (jsonBody != null) {
        doOutput = true
        setRequestProperty("Content-Type", "application/json")
        outputStream.use { it.write(jsonBody.toByteArray(Charsets.UTF_8)) }
      }
    }
    try {
      val code = conn.responseCode
      val stream = if (code in 200..299) conn.inputStream else conn.errorStream
      val text = stream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
      if (code !in 200..299) {
        error("Supabase error ($code): ${text.take(200)}")
      }
      text
    } finally {
      conn.disconnect()
    }
  }
}
