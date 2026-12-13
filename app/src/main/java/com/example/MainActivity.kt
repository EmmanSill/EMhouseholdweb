package com.example

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudSync
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.familyos.data.SupabaseCompanionClient
import com.example.familyos.model.FamilyOSUiState
import com.example.familyos.model.HubDestination
import com.example.familyos.ui.CalendarMaintenanceScreen
import com.example.familyos.ui.ChoresScreen
import com.example.familyos.ui.DashboardScreen
import com.example.familyos.ui.FamilyOSViewModel
import com.example.familyos.ui.FinanceScreen
import com.example.familyos.ui.HealthScreen
import com.example.familyos.ui.KitchenScreen
import com.example.familyos.ui.LibraryScreen
import com.example.familyos.ui.RelationshipsScreen
import com.example.familyos.ui.RolesScreen
import com.example.familyos.ui.hubIcon
import com.example.ui.theme.FamilyOSTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
  private val vm: FamilyOSViewModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    vm.handleAuthCallback(intent?.data)
    enableEdgeToEdge()
    setContent {
      FamilyOSRootApp(vm = vm)
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    vm.handleAuthCallback(intent.data)
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FamilyOSRootApp(
  vm: FamilyOSViewModel,
) {
  val state = vm.uiState
  val cloud = vm.cloudState
  val context = LocalContext.current
  val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
  val scope = rememberCoroutineScope()
  var showCloudDialog by remember { mutableStateOf(false) }

  val primaryBottomHubs = listOf(
    HubDestination.DASHBOARD,
    HubDestination.KITCHEN,
    HubDestination.CHORES,
    HubDestination.FINANCE,
    HubDestination.HEALTH,
  )

  FamilyOSTheme(
    darkTheme = vm.darkTheme,
    moodTheme = vm.moodTheme,
  ) {
    ModalNavigationDrawer(
      drawerState = drawerState,
      drawerContent = {
        ModalDrawerSheet {
          Column(
            modifier = Modifier
              .fillMaxSize()
              .verticalScroll(rememberScrollState())
              .padding(vertical = 16.dp),
          ) {
            Column(
              modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp),
              verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
              Text(
                text = "FamilyOS",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary,
              )
              Text(
                text = if (cloud.household != null) {
                  "${state.householdName} · Code ${cloud.household.inviteCode}"
                } else {
                  state.householdName
                },
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Text(
              text = "Active Member",
              style = MaterialTheme.typography.labelMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
              modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp),
            )
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
              horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
              state.members.forEach { member ->
                FilterChip(
                  selected = member.id == state.activeMemberId,
                  onClick = { vm.selectMember(member.id) },
                  label = { Text(member.name) },
                )
              }
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp))

            HubDestination.entries.forEach { hub ->
              val badgeCount = hubBadgeCount(state, hub)
              NavigationDrawerItem(
                label = { Text(hub.title) },
                selected = vm.activeHub == hub,
                onClick = {
                  vm.selectHub(hub)
                  scope.launch { drawerState.close() }
                },
                icon = {
                  Icon(imageVector = hubIcon(hub), contentDescription = null)
                },
                badge = if (badgeCount > 0) {
                  { Text(badgeCount.toString(), style = MaterialTheme.typography.labelMedium) }
                } else {
                  null
                },
                modifier = Modifier.padding(NavigationDrawerItemDefaults.ItemPadding),
              )
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp))

            NavigationDrawerItem(
              label = {
                Text(
                  if (cloud.household != null) {
                    "Web Sync · ${cloud.household.inviteCode}"
                  } else {
                    "Connect Website & Cloud"
                  },
                )
              },
              selected = false,
              onClick = {
                scope.launch { drawerState.close() }
                showCloudDialog = true
              },
              icon = { Icon(Icons.Rounded.CloudSync, contentDescription = null) },
              modifier = Modifier.padding(NavigationDrawerItemDefaults.ItemPadding),
            )

            Spacer(modifier = Modifier.height(8.dp))

            Row(
              modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              FilterChip(
                selected = false,
                onClick = { vm.cycleMoodTheme() },
                leadingIcon = { Icon(Icons.Rounded.Palette, contentDescription = null) },
                label = { Text(vm.moodTheme.label) },
              )
              FilterChip(
                selected = vm.darkTheme,
                onClick = { vm.toggleDarkTheme() },
                leadingIcon = {
                  Icon(
                    imageVector = if (vm.darkTheme) Icons.Rounded.DarkMode else Icons.Rounded.LightMode,
                    contentDescription = null,
                  )
                },
                label = { Text(if (vm.darkTheme) "Dark" else "Light") },
              )
            }
          }
        }
      },
    ) {
      Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
          TopAppBar(
            title = {
              Column {
                Text(
                  text = vm.activeHub.title,
                  style = MaterialTheme.typography.titleMedium,
                  fontWeight = FontWeight.Bold,
                )
                Text(
                  text = if (cloud.household != null) {
                    "${state.householdName} · Code ${cloud.household.inviteCode}"
                  } else {
                    state.householdName
                  },
                  style = MaterialTheme.typography.labelSmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
            },
            navigationIcon = {
              IconButton(onClick = { scope.launch { drawerState.open() } }) {
                Icon(Icons.Rounded.Menu, contentDescription = "Open navigation menu")
              }
            },
            actions = {
              IconButton(onClick = { showCloudDialog = true }) {
                Icon(Icons.Rounded.CloudSync, contentDescription = "Website & Cloud Sync")
              }
              IconButton(onClick = { vm.cycleMoodTheme() }) {
                Icon(Icons.Rounded.Palette, contentDescription = "Switch mood theme")
              }
              IconButton(onClick = { vm.toggleDarkTheme() }) {
                Icon(
                  imageVector = if (vm.darkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                  contentDescription = "Toggle dark theme",
                )
              }
            },
            colors = TopAppBarDefaults.topAppBarColors(
              containerColor = MaterialTheme.colorScheme.surface,
            ),
          )
        },
        bottomBar = {
          NavigationBar {
            primaryBottomHubs.forEach { hub ->
              NavigationBarItem(
                selected = vm.activeHub == hub,
                onClick = { vm.selectHub(hub) },
                icon = { Icon(imageVector = hubIcon(hub), contentDescription = hub.shortLabel) },
                label = { Text(hub.shortLabel) },
              )
            }
          }
        },
      ) { innerPadding ->
        Box(
          modifier = Modifier
            .fillMaxSize()
            .padding(innerPadding),
        ) {
          when (vm.activeHub) {
            HubDestination.DASHBOARD -> DashboardScreen(state = state, vm = vm)
            HubDestination.KITCHEN -> KitchenScreen(state = state, vm = vm)
            HubDestination.CHORES -> ChoresScreen(state = state, vm = vm)
            HubDestination.FINANCE -> FinanceScreen(state = state, vm = vm)
            HubDestination.HEALTH -> HealthScreen(state = state, vm = vm)
            HubDestination.CALENDAR -> CalendarMaintenanceScreen(state = state, vm = vm)
            HubDestination.LIBRARY -> LibraryScreen(state = state, vm = vm)
            HubDestination.RELATIONSHIPS -> RelationshipsScreen(state = state, vm = vm)
            HubDestination.ROLES -> RolesScreen(state = state, vm = vm)
          }
        }
      }
    }

    if (showCloudDialog) {
      var inviteCodeInput by remember { mutableStateOf("") }
      var householdNameInput by remember { mutableStateOf(state.householdName) }
      var displayNameInput by remember {
        mutableStateOf(state.members.find { it.id == state.activeMemberId }?.name ?: "Sarah")
      }

      AlertDialog(
        onDismissRequest = { showCloudDialog = false },
        title = { Text("Website & Cloud Sync", fontWeight = FontWeight.Bold) },
        text = {
          Column(
            modifier = Modifier.verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            if (!cloud.isConfigured) {
              Text(
                text = "Set SUPABASE_URL and SUPABASE_ANON_KEY in your build environment to pair this Android app with the FamilyOS website.",
                style = MaterialTheme.typography.bodySmall,
              )
            } else if (cloud.session == null) {
              Text(
                text = "Sign in with Google to connect with your FamilyOS web command center using your family invite code.",
                style = MaterialTheme.typography.bodySmall,
              )
              Button(
                onClick = {
                  val url = SupabaseCompanionClient.googleOAuthStartUrl()
                  context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                },
                modifier = Modifier.fillMaxWidth(),
              ) {
                Text("Sign in with Google")
              }
            } else {
              Text(
                text = "Signed in: ${cloud.session.userEmail}",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary,
              )
              cloud.household?.let { hh ->
                Text(
                  text = "Paired Household: ${hh.name}\nInvite Code: ${hh.inviteCode}",
                  style = MaterialTheme.typography.bodyMedium,
                  fontWeight = FontWeight.SemiBold,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  FilledTonalButton(
                    onClick = { vm.syncNow() },
                    enabled = !cloud.busy,
                  ) {
                    Text("Sync Now")
                  }
                  OutlinedButton(onClick = { vm.signOutCloud() }) {
                    Text("Sign Out")
                  }
                }
              }

              HorizontalDivider()

              OutlinedTextField(
                value = displayNameInput,
                onValueChange = { displayNameInput = it },
                label = { Text("Your Name") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
              )
              OutlinedTextField(
                value = inviteCodeInput,
                onValueChange = { inviteCodeInput = it.uppercase() },
                label = { Text("Join with Website Invite Code") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
              )
              Button(
                onClick = { vm.joinCloudHouseholdByCode(inviteCodeInput, displayNameInput) },
                enabled = !cloud.busy && inviteCodeInput.trim().length >= 4,
                modifier = Modifier.fillMaxWidth(),
              ) {
                Text("Join Household")
              }

              OutlinedTextField(
                value = householdNameInput,
                onValueChange = { householdNameInput = it },
                label = { Text("Or Create New Household") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
              )
              FilledTonalButton(
                onClick = { vm.createCloudHousehold(householdNameInput, displayNameInput) },
                enabled = !cloud.busy && householdNameInput.isNotBlank(),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Text("Create & Generate Invite Code")
              }
            }

            cloud.statusMessage?.let { msg ->
              Text(
                text = msg,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.secondary,
              )
            }
            cloud.errorMessage?.let { err ->
              Text(
                text = err,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.error,
              )
            }
          }
        },
        confirmButton = {
          TextButton(onClick = { showCloudDialog = false }) {
            Text("Close")
          }
        },
      )
    }
  }
}

private fun hubBadgeCount(state: FamilyOSUiState, hub: HubDestination): Int = when (hub) {
  HubDestination.DASHBOARD -> 0
  HubDestination.KITCHEN -> state.groceries.count { !it.isPurchased }
  HubDestination.CHORES -> state.chores.count { !it.completed }
  HubDestination.FINANCE -> state.bills.count { !it.paidThisMonth }
  HubDestination.HEALTH -> state.healthSchedules.count { it.todayStatus == "Pending" }
  HubDestination.CALENDAR -> state.maintenanceTasks.count { it.status == "Overdue" || it.status == "Due Soon" }
  HubDestination.LIBRARY -> 0
  HubDestination.RELATIONSHIPS -> state.relationships.count { it.overdueCheckIn }
  HubDestination.ROLES -> state.preBirthChecklist.count { !it.completed }
}
