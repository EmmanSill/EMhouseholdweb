package com.example.familyos.ui

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.HomeRepairService
import androidx.compose.material.icons.rounded.Medication
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.familyos.model.FamilyOSUiState
import com.example.familyos.model.HubDestination
import com.example.familyos.model.Recipe
import com.example.familyos.model.formatCurrency

@Composable
private fun HeroBanner(
  @DrawableRes imageRes: Int,
  eyebrow: String,
  title: String,
  subtitle: String,
) {
  Card(
    modifier = Modifier
      .fillMaxWidth()
      .height(176.dp),
    shape = RoundedCornerShape(20.dp),
    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
  ) {
    Box(modifier = Modifier.fillMaxSize()) {
      Image(
        painter = painterResource(id = imageRes),
        contentDescription = title,
        contentScale = ContentScale.Crop,
        modifier = Modifier.fillMaxSize(),
      )
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(
            Brush.verticalGradient(
              colors = listOf(
                Color.Black.copy(alpha = 0.18f),
                Color.Black.copy(alpha = 0.72f),
              ),
            ),
          ),
      )
      Column(
        modifier = Modifier
          .align(Alignment.BottomStart)
          .padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        Text(
          text = eyebrow.uppercase(),
          style = MaterialTheme.typography.labelSmall,
          color = Color.White.copy(alpha = 0.85f),
          fontWeight = FontWeight.SemiBold,
        )
        Text(
          text = title,
          style = MaterialTheme.typography.headlineSmall,
          color = Color.White,
          fontWeight = FontWeight.Bold,
          maxLines = 2,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = subtitle,
          style = MaterialTheme.typography.bodySmall,
          color = Color.White.copy(alpha = 0.9f),
          maxLines = 2,
          overflow = TextOverflow.Ellipsis,
        )
      }
    }
  }
}

@Composable
private fun SectionHeader(
  title: String,
  actionLabel: String? = null,
  onAction: (() -> Unit)? = null,
) {
  Row(
    modifier = Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(
      text = title,
      style = MaterialTheme.typography.titleMedium,
      fontWeight = FontWeight.Bold,
      color = MaterialTheme.colorScheme.onBackground,
    )
    if (actionLabel != null && onAction != null) {
      TextButton(onClick = onAction) {
        Text(text = actionLabel)
      }
    }
  }
}

@Composable
private fun MetricTile(
  label: String,
  value: String,
  detail: String,
  icon: ImageVector,
  accent: Color,
  modifier: Modifier = Modifier,
  onClick: () -> Unit = {},
) {
  OutlinedCard(
    modifier = modifier.clickable(onClick = onClick),
    shape = RoundedCornerShape(16.dp),
    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.75f)),
    colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
  ) {
    Column(
      modifier = Modifier.padding(14.dp),
      verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(
          text = label,
          style = MaterialTheme.typography.labelMedium,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Icon(
          imageVector = icon,
          contentDescription = null,
          tint = accent,
          modifier = Modifier.size(18.dp),
        )
      }
      Text(
        text = value,
        style = MaterialTheme.typography.headlineSmall,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurface,
      )
      Text(
        text = detail,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
fun DashboardScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  val activeMember = state.members.find { it.id == state.activeMemberId } ?: state.members.first()
  val unpurchasedCount = state.groceries.count { !it.isPurchased }
  val openChoresCount = state.chores.count { !it.completed }
  val unpaidBillsCents = state.bills.filter { !it.paidThisMonth }.sumOf { it.amountCents }
  val urgentMaintenanceCount = state.maintenanceTasks.count { it.status == "Overdue" || it.status == "Due Soon" }
  var newNoteText by remember { mutableStateOf("") }

  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    item {
      HeroBanner(
        imageRes = R.drawable.img_peaceful_home,
        eyebrow = state.householdName,
        title = "Welcome home, ${activeMember.name}",
        subtitle = "${activeMember.role} · ${activeMember.points} household points",
      )
    }

    item {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          MetricTile(
            label = "Shopping Needed",
            value = "$unpurchasedCount items",
            detail = "Tap to open Kitchen",
            icon = Icons.Rounded.ShoppingCart,
            accent = MaterialTheme.colorScheme.primary,
            modifier = Modifier.weight(1f),
            onClick = { vm.selectHub(HubDestination.KITCHEN) },
          )
          MetricTile(
            label = "Open Chores",
            value = "$openChoresCount tasks",
            detail = "${state.chores.count { it.completed }} done today",
            icon = Icons.Rounded.TaskAlt,
            accent = MaterialTheme.colorScheme.secondary,
            modifier = Modifier.weight(1f),
            onClick = { vm.selectHub(HubDestination.CHORES) },
          )
        }
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          MetricTile(
            label = "Bills Remaining",
            value = formatCurrency(unpaidBillsCents),
            detail = "${state.bills.count { !it.paidThisMonth }} due this cycle",
            icon = Icons.Rounded.Savings,
            accent = MaterialTheme.colorScheme.tertiary,
            modifier = Modifier.weight(1f),
            onClick = { vm.selectHub(HubDestination.FINANCE) },
          )
          MetricTile(
            label = "Home Maintenance",
            value = "$urgentMaintenanceCount due",
            detail = "Check systems & safety",
            icon = Icons.Rounded.HomeRepairService,
            accent = MaterialTheme.colorScheme.error,
            modifier = Modifier.weight(1f),
            onClick = { vm.selectHub(HubDestination.CALENDAR) },
          )
        }
      }
    }

    item {
      SectionHeader(
        title = "Today's Meal Board",
        actionLabel = "Kitchen",
        onAction = { vm.selectHub(HubDestination.KITCHEN) },
      )
    }

    items(state.plannedMeals.filter { it.dateLabel == "Today" }, key = { it.id }) { meal ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
              text = "${meal.slot} · ${meal.servingTime} · Chef ${meal.cookName}",
              style = MaterialTheme.typography.labelMedium,
              color = MaterialTheme.colorScheme.primary,
              fontWeight = FontWeight.SemiBold,
            )
            Text(
              text = meal.title,
              style = MaterialTheme.typography.titleSmall,
              fontWeight = FontWeight.SemiBold,
            )
          }
          Spacer(modifier = Modifier.width(8.dp))
          FilledTonalButton(
            onClick = { vm.cycleMealStatus(meal.id) },
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
          ) {
            Text(text = meal.status, style = MaterialTheme.typography.labelMedium)
          }
        }
      }
    }

    item {
      SectionHeader(
        title = "Priority Shopping Queue",
        actionLabel = "View all",
        onAction = { vm.selectHub(HubDestination.KITCHEN) },
      )
    }

    item {
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(modifier = Modifier.padding(vertical = 4.dp)) {
          val previewItems = state.groceries.take(4)
          previewItems.forEachIndexed { index, item ->
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .clickable { vm.toggleGrocery(item.id) }
                .padding(horizontal = 12.dp, vertical = 8.dp),
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Checkbox(
                checked = item.isPurchased,
                onCheckedChange = { vm.toggleGrocery(item.id) },
              )
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = item.name,
                  style = MaterialTheme.typography.bodyMedium,
                  fontWeight = FontWeight.Medium,
                  textDecoration = if (item.isPurchased) TextDecoration.LineThrough else TextDecoration.None,
                  color = if (item.isPurchased) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = "${item.quantity} · ${item.reason} · ${item.assignedTo}",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
              Text(
                text = formatCurrency(item.estimatedCostCents.toLong()),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }
            if (index < previewItems.lastIndex) {
              HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
            }
          }
        }
      }
    }

    item {
      SectionHeader(
        title = "Today's Health Routines",
        actionLabel = "Health",
        onAction = { vm.selectHub(HubDestination.HEALTH) },
      )
    }

    items(state.healthSchedules.take(3), key = { it.id }) { schedule ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
              text = "${schedule.memberName} · ${schedule.reminderTime}",
              style = MaterialTheme.typography.labelMedium,
              color = MaterialTheme.colorScheme.secondary,
              fontWeight = FontWeight.SemiBold,
            )
            Text(
              text = schedule.name,
              style = MaterialTheme.typography.titleSmall,
              fontWeight = FontWeight.SemiBold,
            )
            Text(
              text = "${schedule.dosage} · Status: ${schedule.todayStatus}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
          Spacer(modifier = Modifier.width(8.dp))
          FilledTonalButton(
            onClick = {
              val next = if (schedule.todayStatus == "Taken") "Pending" else "Taken"
              vm.logHealthDose(schedule.id, next)
            },
          ) {
            Text(if (schedule.todayStatus == "Taken") "Taken" else "Mark Taken")
          }
        }
      }
    }

    item {
      SectionHeader(title = "Quick Household Notes")
    }

    item {
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
          ) {
            OutlinedTextField(
              value = newNoteText,
              onValueChange = { newNoteText = it },
              placeholder = { Text("Add a reminder for the family...") },
              singleLine = true,
              modifier = Modifier.weight(1f),
            )
            Button(
              onClick = {
                vm.addNote(newNoteText)
                newNoteText = ""
              },
              enabled = newNoteText.isNotBlank(),
            ) {
              Icon(Icons.Rounded.Add, contentDescription = "Add note")
            }
          }
          state.notes.forEachIndexed { index, note ->
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .clickable { vm.toggleNote(note.id) }
                .padding(vertical = 4.dp),
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Checkbox(
                checked = note.completed,
                onCheckedChange = { vm.toggleNote(note.id) },
              )
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = note.title,
                  style = MaterialTheme.typography.bodyMedium,
                  textDecoration = if (note.completed) TextDecoration.LineThrough else TextDecoration.None,
                  color = if (note.completed) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = "${note.dueLabel} · ${note.author}",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
            }
            if (index < state.notes.lastIndex) {
              HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
            }
          }
        }
      }
    }
  }
}

@Composable
fun KitchenScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  var selectedTab by remember { mutableIntStateOf(0) }
  val tabs = listOf("Meals", "Recipes", "Shopping", "Pantry")
  var selectedRecipe by remember { mutableStateOf<Recipe?>(null) }
  var groceryName by remember { mutableStateOf("") }
  var groceryQty by remember { mutableStateOf("") }

  Column(modifier = Modifier.fillMaxSize()) {
    TabRow(selectedTabIndex = selectedTab) {
      tabs.forEachIndexed { index, label ->
        Tab(
          selected = selectedTab == index,
          onClick = { selectedTab = index },
          text = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
        )
      }
    }

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      when (selectedTab) {
        0 -> {
          item {
            SectionHeader(title = "Weekly Meal Schedule")
          }
          items(state.plannedMeals, key = { it.id }) { meal ->
            OutlinedCard(
              modifier = Modifier.fillMaxWidth(),
              shape = RoundedCornerShape(16.dp),
              colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
              Row(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                  Text(
                    text = "${meal.dateLabel} · ${meal.slot} · ${meal.servingTime}",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.SemiBold,
                  )
                  Text(
                    text = meal.title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                  )
                  Text(
                    text = "Chef ${meal.cookName} · Serves ${meal.servings}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
                Spacer(modifier = Modifier.width(8.dp))
                FilledTonalButton(onClick = { vm.cycleMealStatus(meal.id) }) {
                  Text(meal.status)
                }
              }
            }
          }
        }

        1 -> {
          item {
            SectionHeader(title = "Family Recipe Collection")
          }
          items(state.recipes, key = { it.id }) { recipe ->
            Card(
              modifier = Modifier
                .fillMaxWidth()
                .clickable { selectedRecipe = recipe },
              shape = RoundedCornerShape(18.dp),
              colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
              elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
            ) {
              Column {
                if (recipe.imageRes != null) {
                  Box(
                    modifier = Modifier
                      .fillMaxWidth()
                      .height(160.dp),
                  ) {
                    Image(
                      painter = painterResource(id = recipe.imageRes),
                      contentDescription = recipe.title,
                      contentScale = ContentScale.Crop,
                      modifier = Modifier.fillMaxSize(),
                    )
                    IconButton(
                      onClick = { vm.toggleRecipeFavorite(recipe.id) },
                      modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.Black.copy(alpha = 0.45f)),
                    ) {
                      Icon(
                        imageVector = if (recipe.isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                        contentDescription = "Favorite",
                        tint = if (recipe.isFavorite) Color(0xFFFF6B81) else Color.White,
                      )
                    }
                  }
                }
                Column(
                  modifier = Modifier.padding(14.dp),
                  verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                  Text(
                    text = "${recipe.category} · ${recipe.prepMinutes + recipe.cookMinutes} min · ${recipe.servings} servings",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.SemiBold,
                  )
                  Text(
                    text = recipe.title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                  )
                  Text(
                    text = recipe.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                  )
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Text(
                      text = "${recipe.calories} kcal · ${recipe.proteinGrams}g protein · Est. ${formatCurrency(recipe.estimatedCostCents.toLong())}",
                      style = MaterialTheme.typography.labelSmall,
                      color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    TextButton(onClick = { selectedRecipe = recipe }) {
                      Text("View Recipe")
                    }
                  }
                }
              }
            }
          }
        }

        2 -> {
          item {
            OutlinedCard(
              modifier = Modifier.fillMaxWidth(),
              shape = RoundedCornerShape(16.dp),
              colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
              Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                Text(
                  text = "Add to Shopping List",
                  style = MaterialTheme.typography.titleSmall,
                  fontWeight = FontWeight.Bold,
                )
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                  OutlinedTextField(
                    value = groceryName,
                    onValueChange = { groceryName = it },
                    label = { Text("Item") },
                    singleLine = true,
                    modifier = Modifier.weight(1.4f),
                  )
                  OutlinedTextField(
                    value = groceryQty,
                    onValueChange = { groceryQty = it },
                    label = { Text("Qty") },
                    singleLine = true,
                    modifier = Modifier.weight(0.8f),
                  )
                }
                Button(
                  onClick = {
                    vm.addGrocery(groceryName, groceryQty)
                    groceryName = ""
                    groceryQty = ""
                  },
                  enabled = groceryName.isNotBlank(),
                  modifier = Modifier.align(Alignment.End),
                ) {
                  Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("Add Item")
                }
              }
            }
          }

          item {
            val remainingTotal = state.groceries.filter { !it.isPurchased }.sumOf { it.estimatedCostCents.toLong() }
            SectionHeader(title = "Shopping Queue · Est. ${formatCurrency(remainingTotal)}")
          }

          items(state.groceries, key = { it.id }) { item ->
            OutlinedCard(
              modifier = Modifier
                .fillMaxWidth()
                .clickable { vm.toggleGrocery(item.id) },
              shape = RoundedCornerShape(14.dp),
              colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
              Row(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Checkbox(
                  checked = item.isPurchased,
                  onCheckedChange = { vm.toggleGrocery(item.id) },
                )
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = item.name,
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.Medium,
                    textDecoration = if (item.isPurchased) TextDecoration.LineThrough else TextDecoration.None,
                  )
                  Text(
                    text = "${item.quantity} · ${item.category} · ${item.reason} · ${item.assignedTo}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
                Text(
                  text = formatCurrency(item.estimatedCostCents.toLong()),
                  style = MaterialTheme.typography.labelLarge,
                  fontWeight = FontWeight.SemiBold,
                )
              }
            }
          }
        }

        else -> {
          item {
            SectionHeader(title = "Fridge, Pantry & Freezer Stock")
          }
          items(state.inventory, key = { it.id }) { inv ->
            val lowStock = inv.quantity <= inv.minStock
            val expiringSoon = inv.daysUntilExpiry <= 3
            OutlinedCard(
              modifier = Modifier.fillMaxWidth(),
              shape = RoundedCornerShape(14.dp),
              colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
              Row(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                  Text(
                    text = inv.name,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                  )
                  Text(
                    text = "${inv.location} · ${inv.subLocation}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                  val alertText = when {
                    expiringSoon -> "Use within ${inv.daysUntilExpiry}d · Min ${inv.minStock} ${inv.unit}"
                    lowStock -> "Low stock · Min ${inv.minStock} ${inv.unit}"
                    else -> "Fresh (${inv.daysUntilExpiry}d) · Min ${inv.minStock} ${inv.unit}"
                  }
                  Text(
                    text = alertText,
                    style = MaterialTheme.typography.labelSmall,
                    color = if (expiringSoon || lowStock) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.secondary,
                    fontWeight = FontWeight.Medium,
                  )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                  IconButton(onClick = { vm.adjustInventory(inv.id, -0.5) }) {
                    Icon(Icons.Rounded.Remove, contentDescription = "Decrease stock")
                  }
                  Text(
                    text = "${inv.quantity} ${inv.unit}",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                  )
                  IconButton(onClick = { vm.adjustInventory(inv.id, 0.5) }) {
                    Icon(Icons.Rounded.Add, contentDescription = "Increase stock")
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  selectedRecipe?.let { recipe ->
    AlertDialog(
      onDismissRequest = { selectedRecipe = null },
      title = { Text(recipe.title, fontWeight = FontWeight.Bold) },
      text = {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          item {
            Text(
              text = "${recipe.category} · Prep ${recipe.prepMinutes}m · Cook ${recipe.cookMinutes}m · Serves ${recipe.servings}",
              style = MaterialTheme.typography.labelMedium,
              color = MaterialTheme.colorScheme.primary,
            )
          }
          item {
            Text(text = "Ingredients", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
          }
          items(recipe.ingredients) { ingredient ->
            Text(text = "• $ingredient", style = MaterialTheme.typography.bodySmall)
          }
          item {
            Spacer(modifier = Modifier.height(4.dp))
            Text(text = "Instructions", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
          }
          items(recipe.instructions.indices.toList()) { idx ->
            Text(
              text = "${idx + 1}. ${recipe.instructions[idx]}",
              style = MaterialTheme.typography.bodySmall,
            )
          }
        }
      },
      confirmButton = {
        TextButton(onClick = { selectedRecipe = null }) {
          Text("Close")
        }
      },
    )
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChoresScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  var title by remember { mutableStateOf("") }
  var assignedTo by remember { mutableStateOf(state.members.first().name) }
  var pointsText by remember { mutableStateOf("15") }

  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item {
      SectionHeader(title = "Family Points Standings")
    }

    item {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        state.members.sortedByDescending { it.points }.forEach { member ->
          OutlinedCard(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
          ) {
            Column(
              modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
              verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
              Text(member.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
              Text(
                text = "${member.points} pts",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.ExtraBold,
              )
              Text(
                text = member.role,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }
          }
        }
      }
    }

    item {
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          Text("Add Household Chore", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
              value = title,
              onValueChange = { title = it },
              label = { Text("Chore title") },
              singleLine = true,
              modifier = Modifier.weight(1.5f),
            )
            OutlinedTextField(
              value = pointsText,
              onValueChange = { pointsText = it.filter { ch -> ch.isDigit() } },
              label = { Text("Pts") },
              singleLine = true,
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              modifier = Modifier.weight(0.6f),
            )
          }
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            state.members.forEach { member ->
              FilterChip(
                selected = assignedTo == member.name,
                onClick = { assignedTo = member.name },
                label = { Text(member.name) },
              )
            }
          }
          Button(
            onClick = {
              vm.addChore(title, assignedTo, pointsText.toIntOrNull() ?: 15)
              title = ""
            },
            enabled = title.isNotBlank(),
            modifier = Modifier.align(Alignment.End),
          ) {
            Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Assign Chore")
          }
        }
      }
    }

    item {
      SectionHeader(title = "Active Chores (${state.chores.count { !it.completed }} remaining)")
    }

    items(state.chores, key = { it.id }) { chore ->
      OutlinedCard(
        modifier = Modifier
          .fillMaxWidth()
          .clickable { vm.toggleChore(chore.id) },
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 10.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Checkbox(
            checked = chore.completed,
            onCheckedChange = { vm.toggleChore(chore.id) },
          )
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = chore.title,
              style = MaterialTheme.typography.bodyLarge,
              fontWeight = FontWeight.Medium,
              textDecoration = if (chore.completed) TextDecoration.LineThrough else TextDecoration.None,
            )
            Text(
              text = "${chore.assignedTo} · ${chore.zone} · ${chore.dueLabel}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
          Surface(
            shape = RoundedCornerShape(10.dp),
            color = MaterialTheme.colorScheme.primaryContainer,
          ) {
            Text(
              text = "+${chore.points} pts",
              style = MaterialTheme.typography.labelMedium,
              color = MaterialTheme.colorScheme.onPrimaryContainer,
              fontWeight = FontWeight.SemiBold,
              modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            )
          }
        }
      }
    }
  }
}

@Composable
fun FinanceScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  var billName by remember { mutableStateOf("") }
  var billAmount by remember { mutableStateOf("") }
  var billDueDay by remember { mutableStateOf("25") }

  val liquidCash = state.accounts.filter { it.type != "Credit Card" }.sumOf { it.balanceCents }
  val cardBalance = state.accounts.filter { it.type == "Credit Card" }.sumOf { it.balanceCents }
  val remainingBills = state.bills.filter { !it.paidThisMonth }.sumOf { it.amountCents }

  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        MetricTile(
          label = "Liquid Cash",
          value = formatCurrency(liquidCash),
          detail = "Card balance ${formatCurrency(cardBalance)}",
          icon = Icons.Rounded.Savings,
          accent = MaterialTheme.colorScheme.secondary,
          modifier = Modifier.weight(1f),
        )
        MetricTile(
          label = "Bills Remaining",
          value = formatCurrency(remainingBills),
          detail = "${state.bills.count { !it.paidThisMonth }} unpaid",
          icon = Icons.Rounded.CalendarMonth,
          accent = MaterialTheme.colorScheme.primary,
          modifier = Modifier.weight(1f),
        )
      }
    }

    item { SectionHeader(title = "Accounts & Cards") }

    items(state.accounts, key = { it.id }) { acct ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(acct.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Text(
              text = "${acct.institution} · ${acct.type}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
              text = acct.detailNote,
              style = MaterialTheme.typography.labelSmall,
              color = MaterialTheme.colorScheme.primary,
            )
          }
          Text(
            text = formatCurrency(acct.balanceCents),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = if (acct.type == "Credit Card") MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
          )
        }
      }
    }

    item { SectionHeader(title = "Recurring Bills") }

    item {
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          Text("Add Recurring Bill", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
          OutlinedTextField(
            value = billName,
            onValueChange = { billName = it },
            label = { Text("Bill name") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
          )
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
              value = billAmount,
              onValueChange = { billAmount = it },
              label = { Text("Amount ($)") },
              singleLine = true,
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
              modifier = Modifier.weight(1f),
            )
            OutlinedTextField(
              value = billDueDay,
              onValueChange = { billDueDay = it.filter { ch -> ch.isDigit() } },
              label = { Text("Due day") },
              singleLine = true,
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              modifier = Modifier.weight(0.7f),
            )
          }
          Button(
            onClick = {
              val amount = billAmount.toDoubleOrNull() ?: 0.0
              vm.addBill(billName, amount, billDueDay.toIntOrNull() ?: 15)
              billName = ""
              billAmount = ""
            },
            enabled = billName.isNotBlank() && (billAmount.toDoubleOrNull() ?: 0.0) > 0.0,
            modifier = Modifier.align(Alignment.End),
          ) {
            Text("Add Bill")
          }
        }
      }
    }

    items(state.bills, key = { it.id }) { bill ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text(bill.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            Text(
              text = "${bill.category} · Due day ${bill.dueDay}" + if (bill.autoPay) " · Auto-pay" else "",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
              text = formatCurrency(bill.amountCents),
              style = MaterialTheme.typography.titleSmall,
              fontWeight = FontWeight.Bold,
              color = MaterialTheme.colorScheme.primary,
            )
          }
          FilledTonalButton(onClick = { vm.toggleBillPaid(bill.id) }) {
            Text(if (bill.paidThisMonth) "Paid" else "Mark Paid")
          }
        }
      }
    }

    item { SectionHeader(title = "Kids Home Bank Jars") }

    items(state.homeBankJars, key = { it.id }) { jar ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = "${jar.memberName} · ${jar.jarType} Jar",
              style = MaterialTheme.typography.titleSmall,
              fontWeight = FontWeight.SemiBold,
            )
            Text(
              text = formatCurrency(jar.balanceCents),
              style = MaterialTheme.typography.titleMedium,
              fontWeight = FontWeight.Bold,
              color = MaterialTheme.colorScheme.secondary,
            )
          }
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
              onClick = { vm.adjustHomeBankJar(jar.id, -500L) },
              contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            ) {
              Text("-$5")
            }
            FilledTonalButton(
              onClick = { vm.adjustHomeBankJar(jar.id, 500L) },
              contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            ) {
              Text("+$5")
            }
          }
        }
      }
    }
  }
}

@Composable
fun HealthScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item {
      HeroBanner(
        imageRes = R.drawable.img_health_hero,
        eyebrow = "Family Wellness",
        title = "Health & Medicine Cabinet",
        subtitle = "Daily supplements, allergy protocols, and safe medicine stock levels.",
      )
    }

    item { SectionHeader(title = "Daily Schedules") }

    items(state.healthSchedules, key = { it.id }) { item ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Text(
              text = "${item.memberName} · ${item.kind}",
              style = MaterialTheme.typography.labelMedium,
              color = MaterialTheme.colorScheme.primary,
              fontWeight = FontWeight.SemiBold,
            )
            Text(
              text = "${item.reminderTime} · ${item.todayStatus}",
              style = MaterialTheme.typography.labelMedium,
              color = if (item.todayStatus == "Taken") MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant,
              fontWeight = FontWeight.SemiBold,
            )
          }
          Text(item.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
          Text(item.dosage, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilledTonalButton(onClick = { vm.logHealthDose(item.id, "Taken") }) {
              Text("Taken")
            }
            OutlinedButton(onClick = { vm.logHealthDose(item.id, "Skipped") }) {
              Text("Skip")
            }
          }
        }
      }
    }

    item { SectionHeader(title = "Medicine Cabinet Stock") }

    items(state.medicineCabinet, key = { it.id }) { med ->
      val low = med.quantity <= med.lowStockThreshold
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(med.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Text(
              text = "${med.storageLocation} · Exp ${med.expiryDate}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
              text = med.safetyNote,
              style = MaterialTheme.typography.labelSmall,
              color = if (low) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.secondary,
            )
          }
          Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = { vm.adjustMedicineCabinet(med.id, -1) }) {
              Icon(Icons.Rounded.Remove, contentDescription = "Decrease quantity")
            }
            Text(
              text = "${med.quantity} ${med.unitLabel}",
              style = MaterialTheme.typography.labelLarge,
              fontWeight = FontWeight.Bold,
            )
            IconButton(onClick = { vm.adjustMedicineCabinet(med.id, 1) }) {
              Icon(Icons.Rounded.Add, contentDescription = "Increase quantity")
            }
          }
        }
      }
    }
  }
}

@Composable
fun CalendarMaintenanceScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item { SectionHeader(title = "Shared Family Calendar") }

    items(state.calendarEvents, key = { it.id }) { event ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          Text(
            text = "${event.dateLabel} · ${event.timeRange} · ${event.category}",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.SemiBold,
          )
          Text(event.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
          Text(
            text = "${event.location} · ${event.membersSummary}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
    }

    item { SectionHeader(title = "Home Maintenance & Safety") }

    items(state.maintenanceTasks, key = { it.id }) { task ->
      val done = task.status == "Completed"
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(
              text = "${task.system} · ${task.dueLabel} · ${task.status}",
              style = MaterialTheme.typography.labelMedium,
              color = when (task.status) {
                "Overdue" -> MaterialTheme.colorScheme.error
                "Completed" -> MaterialTheme.colorScheme.secondary
                else -> MaterialTheme.colorScheme.primary
              },
              fontWeight = FontWeight.SemiBold,
            )
            Text(
              text = task.title,
              style = MaterialTheme.typography.titleSmall,
              fontWeight = FontWeight.Bold,
              textDecoration = if (done) TextDecoration.LineThrough else TextDecoration.None,
            )
            Text(
              text = "${task.assignedTo}: ${task.notes}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
          Spacer(modifier = Modifier.width(8.dp))
          FilledTonalButton(onClick = { vm.toggleMaintenanceComplete(task.id) }) {
            Text(if (done) "Reopen" else "Done")
          }
        }
      }
    }
  }
}

@Composable
fun LibraryScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item {
      HeroBanner(
        imageRes = R.drawable.img_library_hero,
        eyebrow = "Study & Reading",
        title = "Library & Personal Growth",
        subtitle = "Track family bookshelves, reading progress, and weekly focus blocks.",
      )
    }

    item { SectionHeader(title = "Family Bookshelf") }

    items(state.books, key = { it.id }) { book ->
      val progress = if (book.totalPages > 0) (book.currentPage.toFloat() / book.totalPages.toFloat()).coerceIn(0f, 1f) else 0f
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(book.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
              Text(
                text = "${book.author} · ${book.readerName} · ${book.shelfLocation}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }
            FilledTonalButton(
              onClick = { vm.advanceBookPages(book.id, 15) },
              enabled = book.currentPage < book.totalPages,
            ) {
              Text("+15p")
            }
          }
          LinearProgressIndicator(
            progress = { progress },
            modifier = Modifier
              .fillMaxWidth()
              .height(6.dp)
              .clip(RoundedCornerShape(4.dp)),
          )
          Text(
            text = "Page ${book.currentPage} of ${book.totalPages} — ${book.takeaway}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
    }

    item { SectionHeader(title = "Weekly Focus Goals") }

    items(state.growthGoals, key = { it.id }) { goal ->
      val progress = if (goal.targetMinutes > 0) (goal.loggedMinutes.toFloat() / goal.targetMinutes.toFloat()).coerceIn(0f, 1f) else 0f
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(
                text = "${goal.memberName} · ${goal.pillar} · ${goal.streakDays}d streak",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.secondary,
                fontWeight = FontWeight.SemiBold,
              )
              Text(goal.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            }
            FilledTonalButton(onClick = { vm.logGrowthMinutes(goal.id, 20) }) {
              Text("+20m")
            }
          }
          LinearProgressIndicator(
            progress = { progress },
            modifier = Modifier
              .fillMaxWidth()
              .height(6.dp)
              .clip(RoundedCornerShape(4.dp)),
          )
          Text(
            text = "${goal.loggedMinutes} / ${goal.targetMinutes} minutes logged this week",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
    }
  }
}

@Composable
fun RelationshipsScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item { SectionHeader(title = "Care Circle & Check-Ins") }

    items(state.relationships, key = { it.id }) { person ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(person.fullName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
              Text(
                text = "${person.roleOrTitle} · ${person.loveLanguage}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }
            Text(
              text = if (person.overdueCheckIn) "${person.daysSinceContact}d overdue" else "${person.daysSinceContact}d ago",
              style = MaterialTheme.typography.labelMedium,
              color = if (person.overdueCheckIn) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.secondary,
              fontWeight = FontWeight.SemiBold,
            )
          }
          Text(
            text = "Birthday: ${person.birthdayLabel} · Gift budget: ${formatCurrency(person.giftBudgetCents)}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.primary,
          )
          Text(
            text = "Gift ideas: ${person.giftIdeas}",
            style = MaterialTheme.typography.bodySmall,
          )
          Text(
            text = person.notes,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          FilledTonalButton(
            onClick = { vm.logRelationshipCheckIn(person.id) },
            modifier = Modifier.align(Alignment.End),
          ) {
            Icon(Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Log Check-In")
          }
        }
      }
    }
  }
}

@Composable
fun RolesScreen(
  state: FamilyOSUiState,
  vm: FamilyOSViewModel,
) {
  LazyColumn(
    modifier = Modifier.fillMaxSize(),
    contentPadding = PaddingValues(16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item {
      HeroBanner(
        imageRes = R.drawable.img_roles_hero,
        eyebrow = "Family Culture",
        title = "Roles & Parenting Charter",
        subtitle = "Shared household stewardship, leadership missions, and readiness checklists.",
      )
    }

    item { SectionHeader(title = "Household Role Charters") }

    items(state.roleCharters, key = { it.id }) { charter ->
      OutlinedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Column(
          modifier = Modifier.padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          Text(charter.memberName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
          Text(
            text = charter.rolesSummary,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.SemiBold,
          )
          Text(
            text = charter.mission,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
    }

    item { SectionHeader(title = "Family Readiness Checklist") }

    items(state.preBirthChecklist, key = { it.id }) { item ->
      OutlinedCard(
        modifier = Modifier
          .fillMaxWidth()
          .clickable { vm.togglePreBirthItem(item.id) },
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 10.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Checkbox(
            checked = item.completed,
            onCheckedChange = { vm.togglePreBirthItem(item.id) },
          )
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = item.title,
              style = MaterialTheme.typography.bodyMedium,
              fontWeight = FontWeight.Medium,
              textDecoration = if (item.completed) TextDecoration.LineThrough else TextDecoration.None,
            )
            Text(
              text = "${item.phase} · Target: ${item.dueTarget}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        }
      }
    }
  }
}

fun hubIcon(hub: HubDestination): ImageVector = when (hub) {
  HubDestination.DASHBOARD -> Icons.Rounded.TaskAlt
  HubDestination.KITCHEN -> Icons.Rounded.Restaurant
  HubDestination.CHORES -> Icons.Rounded.CheckCircle
  HubDestination.FINANCE -> Icons.Rounded.Savings
  HubDestination.HEALTH -> Icons.Rounded.Medication
  HubDestination.CALENDAR -> Icons.Rounded.CalendarMonth
  HubDestination.LIBRARY -> Icons.Rounded.MenuBook
  HubDestination.RELATIONSHIPS -> Icons.Rounded.People
  HubDestination.ROLES -> Icons.Rounded.HomeRepairService
}
