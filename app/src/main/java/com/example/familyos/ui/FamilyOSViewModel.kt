package com.example.familyos.ui

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.familyos.data.CloudHousehold
import com.example.familyos.data.SupabaseCompanionClient
import com.example.familyos.data.SupabaseSession
import com.example.familyos.model.ChoreTask
import com.example.familyos.model.FamilyOSUiState
import com.example.familyos.model.GroceryItem
import com.example.familyos.model.HouseholdNote
import com.example.familyos.model.HubDestination
import com.example.familyos.model.RecurringBill
import com.example.ui.theme.AppMoodTheme
import kotlinx.coroutines.launch

data class AndroidCloudState(
  val isConfigured: Boolean = SupabaseCompanionClient.isConfigured(),
  val session: SupabaseSession? = null,
  val household: CloudHousehold? = null,
  val busy: Boolean = false,
  val statusMessage: String? = null,
  val errorMessage: String? = null,
)

class FamilyOSViewModel : ViewModel() {
  var uiState by mutableStateOf(FamilyOSUiState())
    private set

  var activeHub by mutableStateOf(HubDestination.DASHBOARD)
    private set

  var darkTheme by mutableStateOf(false)
    private set

  var moodTheme by mutableStateOf(AppMoodTheme.ROYAL_INDIGO)
    private set

  var cloudState by mutableStateOf(AndroidCloudState())
    private set

  fun selectHub(hub: HubDestination) {
    activeHub = hub
  }

  fun toggleDarkTheme() {
    darkTheme = !darkTheme
  }

  fun cycleMoodTheme() {
    moodTheme = if (moodTheme == AppMoodTheme.ROYAL_INDIGO) {
      AppMoodTheme.BOTANICAL_SANCTUARY
    } else {
      AppMoodTheme.ROYAL_INDIGO
    }
  }

  fun selectMember(memberId: String) {
    uiState = uiState.copy(activeMemberId = memberId)
  }

  fun handleAuthCallback(uri: Uri?) {
    val parsed = SupabaseCompanionClient.parseAuthCallback(uri) ?: return
    cloudState = cloudState.copy(session = parsed, busy = true, errorMessage = null, statusMessage = "Signed in with Google")
    viewModelScope.launch {
      val email = SupabaseCompanionClient.fetchUserEmail(parsed.accessToken)
      cloudState = cloudState.copy(
        session = parsed.copy(userEmail = email),
        busy = false,
        statusMessage = "Signed in as $email",
      )
    }
  }

  fun createCloudHousehold(name: String, displayName: String) {
    val session = cloudState.session ?: return
    cloudState = cloudState.copy(busy = true, errorMessage = null)
    viewModelScope.launch {
      val res = SupabaseCompanionClient.createHousehold(session, name, displayName)
      res.onSuccess { hh ->
        cloudState = cloudState.copy(
          household = hh,
          busy = false,
          statusMessage = "Created ${hh.name} · Code ${hh.inviteCode}",
        )
        uiState = uiState.copy(householdName = hh.name)
      }.onFailure { err ->
        cloudState = cloudState.copy(busy = false, errorMessage = err.message ?: "Could not create household")
      }
    }
  }

  fun joinCloudHouseholdByCode(inviteCode: String, displayName: String) {
    val session = cloudState.session ?: return
    cloudState = cloudState.copy(busy = true, errorMessage = null)
    viewModelScope.launch {
      val res = SupabaseCompanionClient.joinHouseholdByCode(session, inviteCode, displayName)
      res.onSuccess { hh ->
        cloudState = cloudState.copy(
          household = hh,
          busy = false,
          statusMessage = "Joined ${hh.name} (${hh.inviteCode})",
        )
        uiState = uiState.copy(householdName = hh.name)
        syncNow()
      }.onFailure { err ->
        cloudState = cloudState.copy(busy = false, errorMessage = err.message ?: "Invalid invite code")
      }
    }
  }

  fun syncNow() {
    val session = cloudState.session ?: return
    val household = cloudState.household ?: return
    cloudState = cloudState.copy(busy = true, errorMessage = null)
    viewModelScope.launch {
      val res = SupabaseCompanionClient.fetchSyncBundle(session, household.id)
      res.onSuccess { bundle ->
        uiState = uiState.copy(
          householdName = household.name,
          groceries = if (bundle.groceries.isNotEmpty()) bundle.groceries else uiState.groceries,
          chores = if (bundle.chores.isNotEmpty()) bundle.chores else uiState.chores,
          plannedMeals = if (bundle.meals.isNotEmpty()) bundle.meals else uiState.plannedMeals,
          bills = if (bundle.bills.isNotEmpty()) bundle.bills else uiState.bills,
          notes = if (bundle.notes.isNotEmpty()) bundle.notes else uiState.notes,
        )
        cloudState = cloudState.copy(busy = false, statusMessage = "Synced with web command center")
      }.onFailure { err ->
        cloudState = cloudState.copy(busy = false, errorMessage = err.message ?: "Sync failed")
      }
    }
  }

  fun signOutCloud() {
    cloudState = AndroidCloudState()
  }

  private fun pushToCloud(block: suspend (SupabaseSession, String) -> Unit) {
    val session = cloudState.session ?: return
    val householdId = cloudState.household?.id ?: return
    viewModelScope.launch {
      runCatching { block(session, householdId) }
    }
  }

  fun cycleMealStatus(id: String) {
    val order = listOf("Not Started", "Preparing", "Ready", "Served")
    var updatedMeal = uiState.plannedMeals.find { it.id == id }
    uiState = uiState.copy(
      plannedMeals = uiState.plannedMeals.map { meal ->
        if (meal.id != id) meal
        else {
          val next = meal.copy(status = order[(order.indexOf(meal.status).coerceAtLeast(0) + 1) % order.size])
          updatedMeal = next
          next
        }
      },
    )
    updatedMeal?.let { meal -> pushToCloud { s, hid -> SupabaseCompanionClient.upsertMeal(s, hid, meal) } }
  }

  fun toggleRecipeFavorite(id: String) {
    uiState = uiState.copy(
      recipes = uiState.recipes.map { if (it.id == id) it.copy(isFavorite = !it.isFavorite) else it },
    )
  }

  fun toggleGrocery(id: String) {
    var updated: GroceryItem? = null
    uiState = uiState.copy(
      groceries = uiState.groceries.map {
        if (it.id == id) {
          val next = it.copy(isPurchased = !it.isPurchased)
          updated = next
          next
        } else it
      },
    )
    updated?.let { item -> pushToCloud { s, hid -> SupabaseCompanionClient.upsertGrocery(s, hid, item) } }
  }

  fun addGrocery(name: String, quantity: String) {
    val clean = name.trim()
    if (clean.isEmpty()) return
    val activeMember = uiState.members.find { it.id == uiState.activeMemberId }?.name ?: "Sarah"
    val item = GroceryItem(
      id = "g_${System.currentTimeMillis()}",
      name = clean,
      category = "Household",
      quantity = quantity.trim().ifEmpty { "1 pcs" },
      estimatedCostCents = 450,
      assignedTo = activeMember,
      reason = "Manual",
    )
    uiState = uiState.copy(groceries = listOf(item) + uiState.groceries)
    pushToCloud { s, hid -> SupabaseCompanionClient.upsertGrocery(s, hid, item) }
  }

  fun adjustInventory(id: String, delta: Double) {
    uiState = uiState.copy(
      inventory = uiState.inventory.map { item ->
        if (item.id == id) item.copy(quantity = (item.quantity + delta).coerceAtLeast(0.0)) else item
      },
    )
  }

  fun toggleChore(id: String) {
    val target = uiState.chores.find { it.id == id } ?: return
    val nowDone = !target.completed
    val updated = target.copy(completed = nowDone)
    uiState = uiState.copy(
      chores = uiState.chores.map { if (it.id == id) updated else it },
      members = uiState.members.map { m ->
        if (m.name == target.assignedTo) {
          m.copy(points = (m.points + if (nowDone) target.points else -target.points).coerceAtLeast(0))
        } else {
          m
        }
      },
    )
    pushToCloud { s, hid -> SupabaseCompanionClient.upsertChore(s, hid, updated) }
  }

  fun addChore(title: String, assignedTo: String, points: Int) {
    val clean = title.trim()
    if (clean.isEmpty()) return
    val task = ChoreTask(
      id = "ch_${System.currentTimeMillis()}",
      title = clean,
      zone = "Home",
      assignedTo = assignedTo,
      dueLabel = "Today",
      points = points.coerceAtLeast(5),
    )
    uiState = uiState.copy(chores = listOf(task) + uiState.chores)
    pushToCloud { s, hid -> SupabaseCompanionClient.upsertChore(s, hid, task) }
  }

  fun toggleBillPaid(id: String) {
    var updated: RecurringBill? = null
    uiState = uiState.copy(
      bills = uiState.bills.map {
        if (it.id == id) {
          val next = it.copy(paidThisMonth = !it.paidThisMonth)
          updated = next
          next
        } else it
      },
    )
    updated?.let { bill -> pushToCloud { s, hid -> SupabaseCompanionClient.upsertBill(s, hid, bill) } }
  }

  fun addBill(name: String, dollars: Double, dueDay: Int) {
    val clean = name.trim()
    if (clean.isEmpty() || dollars <= 0.0) return
    val bill = RecurringBill(
      id = "b_${System.currentTimeMillis()}",
      name = clean,
      category = "Household",
      amountCents = (dollars * 100).toLong(),
      dueDay = dueDay.coerceIn(1, 31),
      autoPay = false,
      paidThisMonth = false,
    )
    uiState = uiState.copy(bills = listOf(bill) + uiState.bills)
    pushToCloud { s, hid -> SupabaseCompanionClient.upsertBill(s, hid, bill) }
  }

  fun adjustHomeBankJar(id: String, deltaCents: Long) {
    uiState = uiState.copy(
      homeBankJars = uiState.homeBankJars.map { jar ->
        if (jar.id == id) jar.copy(balanceCents = (jar.balanceCents + deltaCents).coerceAtLeast(0L)) else jar
      },
    )
  }

  fun logHealthDose(id: String, status: String) {
    uiState = uiState.copy(
      healthSchedules = uiState.healthSchedules.map {
        if (it.id == id) it.copy(todayStatus = status) else it
      },
    )
  }

  fun adjustMedicineCabinet(id: String, delta: Int) {
    uiState = uiState.copy(
      medicineCabinet = uiState.medicineCabinet.map {
        if (it.id == id) it.copy(quantity = (it.quantity + delta).coerceAtLeast(0)) else it
      },
    )
  }

  fun toggleMaintenanceComplete(id: String) {
    uiState = uiState.copy(
      maintenanceTasks = uiState.maintenanceTasks.map { task ->
        if (task.id == id) {
          task.copy(status = if (task.status == "Completed") "Scheduled" else "Completed")
        } else {
          task
        }
      },
    )
  }

  fun toggleNote(id: String) {
    var updated: HouseholdNote? = null
    uiState = uiState.copy(
      notes = uiState.notes.map {
        if (it.id == id) {
          val next = it.copy(completed = !it.completed)
          updated = next
          next
        } else it
      },
    )
    updated?.let { note -> pushToCloud { s, hid -> SupabaseCompanionClient.upsertNote(s, hid, note) } }
  }

  fun addNote(title: String) {
    val clean = title.trim()
    if (clean.isEmpty()) return
    val activeMember = uiState.members.find { it.id == uiState.activeMemberId }?.name ?: "Sarah"
    val note = HouseholdNote(
      id = "n_${System.currentTimeMillis()}",
      title = clean,
      dueLabel = "Today",
      author = activeMember,
    )
    uiState = uiState.copy(notes = listOf(note) + uiState.notes)
    pushToCloud { s, hid -> SupabaseCompanionClient.upsertNote(s, hid, note) }
  }

  fun advanceBookPages(id: String, delta: Int) {
    uiState = uiState.copy(
      books = uiState.books.map { book ->
        if (book.id == id) book.copy(currentPage = (book.currentPage + delta).coerceIn(0, book.totalPages)) else book
      },
    )
  }

  fun logGrowthMinutes(id: String, minutes: Int) {
    uiState = uiState.copy(
      growthGoals = uiState.growthGoals.map { goal ->
        if (goal.id == id) {
          goal.copy(loggedMinutes = goal.loggedMinutes + minutes, streakDays = goal.streakDays + 1)
        } else {
          goal
        }
      },
    )
  }

  fun logRelationshipCheckIn(id: String) {
    uiState = uiState.copy(
      relationships = uiState.relationships.map {
        if (it.id == id) it.copy(daysSinceContact = 0, overdueCheckIn = false) else it
      },
    )
  }

  fun togglePreBirthItem(id: String) {
    uiState = uiState.copy(
      preBirthChecklist = uiState.preBirthChecklist.map {
        if (it.id == id) it.copy(completed = !it.completed) else it
      },
    )
  }
}
