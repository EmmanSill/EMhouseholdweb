import { useState } from 'react';
import { Check, Heart, Minus, Plus, Trash2, X } from 'lucide-react';
import { formatCurrency } from '../hooks/useFamilyOSStore';
import type {
  FamilyOSState,
  GroceryItem,
  InventoryItem,
  MoodTheme,
  Recipe,
} from '../types/familyos';

interface KitchenHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  searchQuery: string;
  onCycleMealStatus: (id: string) => void;
  onToggleRecipeFavorite: (id: string) => void;
  onAddRecipe: (recipe: Omit<Recipe, 'id'>) => void;
  onToggleGrocery: (id: string) => void;
  onAddGrocery: (item: Omit<GroceryItem, 'id' | 'isPurchased'>) => void;
  onRemoveGrocery: (id: string) => void;
  onAdjustInventory: (id: string, delta: number) => void;
}

type KitchenTab = 'meals' | 'recipes' | 'shopping' | 'pantry';

export function KitchenHub({
  state,
  mood,
  searchQuery,
  onCycleMealStatus,
  onToggleRecipeFavorite,
  onAddRecipe,
  onToggleGrocery,
  onAddGrocery,
  onRemoveGrocery,
  onAdjustInventory,
}: KitchenHubProps) {
  const [tab, setTab] = useState<KitchenTab>('meals');
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [locationFilter, setLocationFilter] = useState<'All' | InventoryItem['location']>('All');

  // Grocery form state
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemUnit, setItemUnit] = useState('pcs');
  const [itemCategory, setItemCategory] = useState('Produce');

  // Quick recipe form state
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recCategory, setRecCategory] = useState<Recipe['category']>('Dinner');
  const [recPrep, setRecPrep] = useState('15');
  const [recCook, setRecCook] = useState('25');
  const [recDesc, setRecDesc] = useState('');

  const q = searchQuery.trim().toLowerCase();
  const matches = (value: string) => !q || value.toLowerCase().includes(q);

  const accentBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#284D47] dark:bg-[#E7C278] dark:text-[#142724]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#6E86FF] dark:text-[#0E1326]';

  const handleAddGrocery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    const activeMember =
      state.members.find((m) => m.id === state.activeMemberId)?.name ?? 'Sarah';
    onAddGrocery({
      name: itemName.trim(),
      category: itemCategory,
      quantity: Math.max(0.5, Number(itemQty) || 1),
      unit: itemUnit.trim() || 'pcs',
      estimatedCostCents: 450,
      assignedTo: activeMember,
      reason: 'Manual',
    });
    setItemName('');
    setItemQty('1');
  };

  const handleCreateRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle.trim()) return;
    onAddRecipe({
      title: recTitle.trim(),
      description: recDesc.trim() || 'Family home-cooked favorite saved to the household cookbook.',
      category: recCategory,
      prepMinutes: Math.max(5, Number(recPrep) || 15),
      cookMinutes: Math.max(5, Number(recCook) || 20),
      servings: 4,
      calories: 450,
      proteinGrams: 30,
      estimatedCostCents: 1400,
      isFavorite: false,
      ingredients: [{ name: 'Main fresh ingredients', quantity: 1, unit: 'batch' }],
      instructions: ['Prep ingredients and cook according to family notes.'],
    });
    setRecTitle('');
    setRecDesc('');
    setShowAddRecipe(false);
  };

  const filteredGroceries = state.groceries.filter((g) =>
    matches(`${g.name} ${g.category} ${g.assignedTo} ${g.reason}`)
  );
  const filteredRecipes = state.recipes.filter((r) =>
    matches(`${r.title} ${r.category} ${r.description}`)
  );
  const filteredInventory = state.inventory.filter(
    (item) =>
      (locationFilter === 'All' || item.location === locationFilter) &&
      matches(`${item.name} ${item.location} ${item.subLocation} ${item.category}`)
  );

  const tabs: { id: KitchenTab; label: string; count?: number }[] = [
    { id: 'meals', label: 'Meal Plan', count: state.plannedMeals.length },
    { id: 'recipes', label: 'Recipes & Cookbook', count: state.recipes.length },
    {
      id: 'shopping',
      label: 'Shopping List',
      count: state.groceries.filter((g) => !g.isPurchased).length,
    },
    { id: 'pantry', label: 'Pantry & Inventory', count: state.inventory.length },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white dark:bg-[#141B34] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
              {typeof item.count === 'number' && (
                <span className="ml-1.5 font-mono tabular-nums opacity-70">{item.count}</span>
              )}
            </button>
          ))}
        </div>

        {tab === 'recipes' && (
          <button
            type="button"
            onClick={() => setShowAddRecipe((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${accentBtn}`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddRecipe ? 'Close form' : 'New recipe'}</span>
          </button>
        )}
      </div>

      {/* TAB 1: MEAL PLAN */}
      {tab === 'meals' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
              Weekly Family Meal Schedule
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Click any status control to cycle Not Started → Preparing → Ready → Served
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.plannedMeals
              .filter((m) => matches(`${m.title} ${m.dateLabel} ${m.cookName} ${m.slot}`))
              .map((meal) => (
                <div
                  key={meal.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {meal.dateLabel} · {meal.slot} ·{' '}
                      <span className="font-mono tabular-nums">{meal.servingTime}</span>
                    </div>
                    <div className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                      {meal.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Assigned chef: {meal.cookName} ·{' '}
                      <span className="font-mono tabular-nums">{meal.servings}</span> servings
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {meal.recipeId && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = state.recipes.find((r) => r.id === meal.recipeId);
                          if (found) setSelectedRecipe(found);
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        View recipe
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onCycleMealStatus(meal.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        meal.status === 'Served'
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : meal.status === 'Ready'
                          ? 'bg-amber-600 text-white hover:bg-amber-700'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {meal.status}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* TAB 2: RECIPES */}
      {tab === 'recipes' && (
        <div className="space-y-6">
          {showAddRecipe && (
            <form
              onSubmit={handleCreateRecipe}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Add Family Recipe
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="Recipe title"
                  className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-slate-400"
                />
                <select
                  value={recCategory}
                  onChange={(e) => setRecCategory(e.target.value as Recipe['category'])}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none"
                >
                  <option value="Dinner">Dinner</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Breakfast">Breakfast</option>
                  <option value="Quick & Easy">Quick &amp; Easy</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={5}
                    value={recPrep}
                    onChange={(e) => setRecPrep(e.target.value)}
                    placeholder="Prep m"
                    className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    min={5}
                    value={recCook}
                    onChange={(e) => setRecCook(e.target.value)}
                    placeholder="Cook m"
                    className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={recDesc}
                onChange={(e) => setRecDesc(e.target.value)}
                placeholder="Short description and notes..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-slate-400"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddRecipe(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`rounded-lg px-4 py-2 text-xs font-medium ${accentBtn}`}
                >
                  Save Recipe
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredRecipes.map((recipe) => (
              <article
                key={recipe.id}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] flex flex-col"
              >
                <div className="relative aspect-[16/9] w-full bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 overflow-hidden">
                  {recipe.imageUrl ? (
                    <img
                      src={recipe.imageUrl}
                      alt={recipe.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-6 text-center">
                      <span className="font-display text-xl font-semibold text-slate-600 dark:text-slate-300">
                        {recipe.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                        {recipe.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onToggleRecipeFavorite(recipe.id)}
                        aria-label={recipe.isFavorite ? 'Remove favorite' : 'Favorite recipe'}
                        className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Heart
                          className={`h-4.5 w-4.5 ${
                            recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {recipe.category} ·{' '}
                      <span className="font-mono tabular-nums">
                        {recipe.prepMinutes + recipe.cookMinutes} min
                      </span>{' '}
                      · <span className="font-mono tabular-nums">{recipe.calories} kcal</span> ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrency(recipe.estimatedCostCents, state.currencySymbol)}
                      </span>
                    </p>
                    <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {recipe.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {recipe.servings} servings · {recipe.proteinGrams}g protein
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedRecipe(recipe)}
                      className="text-xs font-semibold text-slate-900 dark:text-white hover:underline whitespace-nowrap"
                    >
                      Open recipe card
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SHOPPING LIST */}
      {tab === 'shopping' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
              Shared Shopping List
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Estimated basket total:{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {formatCurrency(
                  state.groceries
                    .filter((g) => !g.isPurchased)
                    .reduce((sum, g) => sum + g.estimatedCostCents, 0),
                  state.currencySymbol
                )}
              </span>
            </p>
          </div>

          <form onSubmit={handleAddGrocery} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Add grocery item (e.g., Fresh cilantro, Greek yogurt)"
              className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-slate-400"
            />
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={itemQty}
              onChange={(e) => setItemQty(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={itemUnit}
              onChange={(e) => setItemUnit(e.target.value)}
              placeholder="unit"
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <select
              value={itemCategory}
              onChange={(e) => setItemCategory(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2.5 text-sm text-slate-900 dark:text-white"
            >
              <option value="Produce">Produce</option>
              <option value="Dairy">Dairy</option>
              <option value="Bakery">Bakery</option>
              <option value="Pantry">Pantry</option>
              <option value="Meat & Seafood">Meat &amp; Seafood</option>
            </select>
            <button
              type="submit"
              className={`sm:col-span-1 inline-flex items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium ${accentBtn}`}
            >
              Add
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredGroceries.map((item) => (
              <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onToggleGrocery(item.id)}
                  className="flex items-start gap-3 text-left min-w-0 flex-1"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      item.isPurchased
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {item.isPurchased && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-medium ${
                        item.isPurchased
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.name}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-mono tabular-nums">
                        {item.quantity} {item.unit}
                      </span>{' '}
                      · {item.category} · {item.reason} · {item.assignedTo}
                      {item.locationHint ? ` · ${item.locationHint}` : ''}
                    </span>
                  </span>
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(item.estimatedCostCents, state.currencySymbol)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveGrocery(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: PANTRY & INVENTORY */}
      {tab === 'pantry' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                Pantry, Fridge &amp; Freezer Stock
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Track shelf locations, adjust live quantities, and catch items nearing expiration
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
              {(['All', 'Refrigerator', 'Pantry', 'Freezer'] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocationFilter(loc)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    locationFilter === loc
                      ? 'bg-white dark:bg-[#141B34] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredInventory.map((item) => {
              const expiringSoon = item.daysUntilExpiry <= 2;
              const lowStock = item.quantity <= item.minStock;
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.location} · {item.subLocation} ·{' '}
                      <span
                        className={
                          expiringSoon
                            ? 'text-amber-700 dark:text-amber-400 font-medium'
                            : undefined
                        }
                      >
                        {item.daysUntilExpiry <= 1
                          ? 'Expires tomorrow'
                          : `Expires in ${item.daysUntilExpiry} days`}
                      </span>
                      {lowStock ? ' · Low stock' : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAdjustInventory(item.id, -0.5)}
                      aria-label={`Decrease ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[84px] text-center font-mono text-sm tabular-nums text-slate-900 dark:text-white">
                      {item.quantity} {item.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdjustInventory(item.id, 0.5)}
                      aria-label={`Increase ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedRecipe.category} ·{' '}
                  <span className="font-mono tabular-nums">
                    {selectedRecipe.prepMinutes}m prep / {selectedRecipe.cookMinutes}m cook
                  </span>{' '}
                  · {selectedRecipe.servings} servings
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {selectedRecipe.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                aria-label="Close recipe"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300">
              {selectedRecipe.description}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  Ingredients
                </h4>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {selectedRecipe.ingredients.map((ing, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span>
                        {ing.name}
                        {ing.note ? ` (${ing.note})` : ''}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {ing.quantity} {ing.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  Method
                </h4>
                <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
                  {selectedRecipe.instructions.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
