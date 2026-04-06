// DOM Elements
const searchInput = document.getElementById("search-input");
const searchBtn = document.getElementById("search-btn");
const searchForm = document.getElementById("search-form");
const mealsContainer = document.getElementById("meals");
const resultHeading = document.getElementById("result-heading");
const errorContainer = document.getElementById("error-container");
const mealDetails = document.getElementById("meal-details");
const mealDetailsContent = document.querySelector(".meal-details-content");
const backBtn = document.getElementById("back-btn");
const loadingEl = document.getElementById("loading");
const surpriseBtn = document.getElementById("surprise-btn");
const quickSearchContainer = document.querySelector(".quick-search");
const categoryFilter = document.getElementById("category-filter");
const areaFilter = document.getElementById("area-filter");
const categoryFilterWrap = document.getElementById("category-filter-wrap");
const categoryFilterTrigger = document.getElementById("category-filter-trigger");
const categoryFilterList = document.getElementById("category-filter-list");
const areaFilterWrap = document.getElementById("area-filter-wrap");
const areaFilterTrigger = document.getElementById("area-filter-trigger");
const areaFilterList = document.getElementById("area-filter-list");
const sortSelect = document.getElementById("sort-select");
const sortSelectWrap = document.getElementById("sort-select-wrap");
const sortSelectTrigger = document.getElementById("sort-select-trigger");
const sortSelectList = document.getElementById("sort-select-list");
const viewGridBtn = document.getElementById("view-grid");
const viewListBtn = document.getElementById("view-list");
const favoritesToggleBtn = document.getElementById("favorites-toggle");
const favoritesCount = document.getElementById("favorites-count");
const toast = document.getElementById("toast");
const quickCategoryList = document.getElementById("quick-category-list");
const clearFiltersBtn = document.getElementById("clear-filters");

const BASE_URL = "https://www.themealdb.com/api/json/v1/1/";
const SEARCH_URL = `${BASE_URL}search.php?s=`;
const LOOKUP_URL = `${BASE_URL}lookup.php?i=`;
const RANDOM_URL = `${BASE_URL}random.php`;
const CATEGORY_LIST_URL = `${BASE_URL}list.php?c=list`;
const AREA_LIST_URL = `${BASE_URL}list.php?a=list`;
const FAVORITES_KEY = "recipeFinder.favorites";

const state = {
  allMeals: [],
  filteredMeals: [],
  favorites: new Set(loadFavorites()),
  view: "grid",
  showFavoritesOnly: false,
  availableCategories: [],
  availableAreas: [],
};

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  searchMeals();
});

mealsContainer.addEventListener("click", handleMealClick);

quickSearchContainer.addEventListener("click", (e) => {
  const button = e.target.closest(".chip[data-query]");
  if (!button) return;

  searchInput.value = button.dataset.query;
  searchMeals();
});

surpriseBtn.addEventListener("click", fetchRandomMeal);

categoryFilterTrigger.addEventListener("click", () => toggleCustomSelect("category"));
areaFilterTrigger.addEventListener("click", () => toggleCustomSelect("area"));
sortSelectTrigger.addEventListener("click", () => toggleCustomSelect("sort"));

categoryFilterList.addEventListener("click", (e) => {
  const option = e.target.closest("[data-value]");
  if (!option) return;

  setCustomFilterValue("category", option.dataset.value, option.textContent.trim());
  applyFiltersAndRender();
  closeAllCustomSelects();
});

areaFilterList.addEventListener("click", (e) => {
  const option = e.target.closest("[data-value]");
  if (!option) return;

  setCustomFilterValue("area", option.dataset.value, option.textContent.trim());
  applyFiltersAndRender();
  closeAllCustomSelects();
});

sortSelectList.addEventListener("click", (e) => {
  const option = e.target.closest("[data-value]");
  if (!option) return;

  setCustomFilterValue("sort", option.dataset.value, option.textContent.trim());
  applyFiltersAndRender();
  closeAllCustomSelects();
});

document.addEventListener("click", (e) => {
  if (e.target.closest(".custom-select")) return;
  closeAllCustomSelects();
});

viewGridBtn.addEventListener("click", () => setView("grid"));
viewListBtn.addEventListener("click", () => setView("list"));

favoritesToggleBtn.addEventListener("click", () => {
  state.showFavoritesOnly = !state.showFavoritesOnly;
  favoritesToggleBtn.classList.toggle("is-active", state.showFavoritesOnly);
  favoritesToggleBtn.setAttribute("aria-pressed", String(state.showFavoritesOnly));
  applyFiltersAndRender();
});

quickCategoryList.addEventListener("click", (e) => {
  const chip = e.target.closest("button[data-category]");
  if (!chip) return;

  const category = chip.dataset.category;
  categoryFilter.value = category;
  applyFiltersAndRender();
  updateQuickCategoryActive();
});

clearFiltersBtn.addEventListener("click", () => {
  setCustomFilterValue("category", "all", "All categories");
  setCustomFilterValue("area", "all", "All cuisines");
  setCustomFilterValue("sort", "az", "Name A-Z");
  state.showFavoritesOnly = false;
  favoritesToggleBtn.classList.remove("is-active");
  favoritesToggleBtn.setAttribute("aria-pressed", "false");
  applyFiltersAndRender();
  updateQuickCategoryActive();
});

backBtn.addEventListener("click", () => {
  mealDetails.classList.add("hidden");
  mealDetailsContent.innerHTML = "";
});

searchInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") searchMeals();
});

window.addEventListener("DOMContentLoaded", () => {
  syncFavoritesCount();
  renderSortOptions();
  initializeMetadata();
  searchInput.value = "chicken";
  searchMeals();
});

async function searchMeals() {
  const searchTerm = searchInput.value.trim();

  if (!searchTerm) {
    showError("Please enter a search term.");
    resultHeading.textContent = "";
    return;
  }

  setLoading(true);
  hideError();
  mealDetails.classList.add("hidden");
  mealDetailsContent.innerHTML = "";
  resultHeading.textContent = `Looking up \"${searchTerm}\"...`;
  mealsContainer.innerHTML = "";

  try {
    const data = await fetchJson(`${SEARCH_URL}${encodeURIComponent(searchTerm)}`);

    if (data.meals === null) {
      state.allMeals = [];
      resultHeading.textContent = "";
      mealsContainer.innerHTML = "";
      showError(`No recipes found for \"${searchTerm}\". Try another search term.`);
    } else {
      state.allMeals = data.meals;
      mergeFilterOptionsFromMeals(data.meals);
      applyFiltersAndRender(searchTerm);
    }
  } catch (error) {
    showError("Something went wrong while searching. Please try again.");
  } finally {
    setLoading(false);
  }
}

function displayMeals(meals) {
  mealsContainer.classList.toggle("list-view", state.view === "list");

  if (meals.length === 0) {
    mealsContainer.innerHTML = "";
    resultHeading.textContent = "No recipes match the current filters.";
    return;
  }

  mealsContainer.innerHTML = meals
    .map(
      (meal) => `
      <article class="meal" role="button" tabindex="0" aria-label="Open ${escapeHtml(meal.strMeal)} recipe" data-meal-id="${meal.idMeal}">
        <button class="favorite-btn ${state.favorites.has(meal.idMeal) ? "is-favorite" : ""}" data-fav-id="${meal.idMeal}" type="button" aria-label="Save ${escapeHtml(meal.strMeal)}">
          <i class="fas fa-heart"></i>
        </button>
        <img src="${meal.strMealThumb}" alt="${escapeHtml(meal.strMeal)}" loading="lazy">
        <div class="meal-info">
          <h3 class="meal-title">${escapeHtml(meal.strMeal)}</h3>
          ${meal.strCategory ? `<div class="meal-category">${escapeHtml(meal.strCategory)}</div>` : ""}
          ${meal.strArea ? `<p>${escapeHtml(meal.strArea)} cuisine</p>` : ""}
        </div>
      </article>
    `
    )
    .join("");
}

async function handleMealClick(e) {
  const favoriteBtn = e.target.closest(".favorite-btn");
  if (favoriteBtn) {
    e.stopPropagation();
    toggleFavorite(favoriteBtn.dataset.favId);
    return;
  }

  const mealEl = e.target.closest(".meal");
  if (!mealEl) return;

  const mealId = mealEl.getAttribute("data-meal-id");
  await fetchMealDetails(mealId);
}

mealsContainer.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;

  const mealEl = e.target.closest(".meal");
  if (!mealEl) return;

  e.preventDefault();
  const mealId = mealEl.getAttribute("data-meal-id");
  fetchMealDetails(mealId);
});

async function fetchMealDetails(mealId) {
  if (!mealId) return;

  setLoading(true);
  hideError();

  try {
    const data = await fetchJson(`${LOOKUP_URL}${mealId}`);

    if (data.meals && data.meals[0]) {
      renderMealDetails(data.meals[0]);
      return;
    }
  } catch (error) {
    showError("Could not load recipe details. Please try again later.");
  } finally {
    setLoading(false);
  }
}

async function fetchRandomMeal() {
  setLoading(true);
  hideError();
  resultHeading.textContent = "Picking a random recipe...";

  try {
    const data = await fetchJson(RANDOM_URL);
    if (data.meals && data.meals[0]) {
      state.allMeals = data.meals;
      mergeFilterOptionsFromMeals(data.meals);
      applyFiltersAndRender("random");
      renderMealDetails(data.meals[0]);
    }
  } catch (error) {
    showError("Could not load a random meal right now. Please try again.");
  } finally {
    setLoading(false);
  }
}

function renderMealDetails(meal) {
  const ingredients = [];

  for (let i = 1; i <= 20; i++) {
    const ingredient = meal[`strIngredient${i}`];
    if (ingredient && ingredient.trim() !== "") {
      ingredients.push({
        ingredient,
        measure: meal[`strMeasure${i}`],
      });
    }
  }

  mealDetailsContent.innerHTML = `
      <img src="${meal.strMealThumb}" alt="${escapeHtml(meal.strMeal)}" class="meal-details-img">
      <h2 class="meal-details-title">${escapeHtml(meal.strMeal)}</h2>
      <div class="meal-details-category">
        <span>${escapeHtml(meal.strCategory || "Uncategorized")}</span>
      </div>
      <div class="meal-details-instructions">
        <h3>Instructions</h3>
        <p>${escapeHtml(meal.strInstructions || "No instructions available.")}</p>
      </div>
      <div class="meal-details-ingredients">
        <h3>Ingredients</h3>
        <ul class="ingredients-list">
          ${ingredients
            .map(
              (item) =>
                `<li><i class="fas fa-check-circle"></i> ${escapeHtml((item.measure || "").trim())} ${escapeHtml(item.ingredient)}</li>`
            )
            .join("")}
        </ul>
      </div>
      ${
        meal.strYoutube
          ? `
        <a href="${meal.strYoutube}" target="_blank" rel="noreferrer" class="youtube-link">
          <i class="fab fa-youtube"></i> Watch Video
        </a>
      `
          : ""
      }
    `;

  mealDetails.classList.remove("hidden");
  mealDetails.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setLoading(isLoading) {
  loadingEl.classList.toggle("hidden", !isLoading);
  searchBtn.disabled = isLoading;
  surpriseBtn.disabled = isLoading;
}

function hideError() {
  errorContainer.classList.add("hidden");
  errorContainer.querySelector("p").textContent = "";
}

function showError(message) {
  errorContainer.querySelector("p").textContent = message;
  errorContainer.classList.remove("hidden");
}

function mergeFilterOptionsFromMeals(meals) {
  const mealCategories = meals.map((meal) => meal.strCategory).filter(Boolean);
  const mealAreas = meals.map((meal) => meal.strArea).filter(Boolean);

  state.availableCategories = [...new Set([...state.availableCategories, ...mealCategories])].sort((a, b) =>
    a.localeCompare(b)
  );
  state.availableAreas = [...new Set([...state.availableAreas, ...mealAreas])].sort((a, b) => a.localeCompare(b));

  renderSelectOptions();
  renderQuickCategoryChips();
}

function applyFiltersAndRender(searchLabel = searchInput.value.trim()) {
  const selectedCategory = categoryFilter.value;
  const selectedArea = areaFilter.value;
  const sortValue = sortSelect.value;

  let meals = [...state.allMeals];

  if (selectedCategory !== "all") {
    meals = meals.filter((meal) => meal.strCategory === selectedCategory);
  }

  if (selectedArea !== "all") {
    meals = meals.filter((meal) => meal.strArea === selectedArea);
  }

  if (state.showFavoritesOnly) {
    meals = meals.filter((meal) => state.favorites.has(meal.idMeal));
  }

  meals.sort((a, b) => {
    const sortMultiplier = sortValue === "za" ? -1 : 1;
    return a.strMeal.localeCompare(b.strMeal) * sortMultiplier;
  });

  state.filteredMeals = meals;
  displayMeals(meals);
  updateQuickCategoryActive();

  if (meals.length > 0) {
    const normalizedLabel = searchLabel || "current selection";
    resultHeading.textContent = `${meals.length} recipe${meals.length > 1 ? "s" : ""} shown for \"${normalizedLabel}\"`;
  }
}

function setView(viewMode) {
  state.view = viewMode;
  viewGridBtn.classList.toggle("is-active", viewMode === "grid");
  viewListBtn.classList.toggle("is-active", viewMode === "list");
  viewGridBtn.setAttribute("aria-pressed", String(viewMode === "grid"));
  viewListBtn.setAttribute("aria-pressed", String(viewMode === "list"));
  displayMeals(state.filteredMeals);
}

function toggleFavorite(mealId) {
  if (!mealId) return;

  if (state.favorites.has(mealId)) {
    state.favorites.delete(mealId);
    showToast("Removed from saved recipes");
  } else {
    state.favorites.add(mealId);
    showToast("Saved recipe added");
  }

  saveFavorites([...state.favorites]);
  syncFavoritesCount();
  applyFiltersAndRender();
}

function syncFavoritesCount() {
  favoritesCount.textContent = String(state.favorites.size);
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFavorites(favorites) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

let toastTimer = null;

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");

  if (toastTimer) {
    clearTimeout(toastTimer);
  }

  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 1400);
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function initializeMetadata() {
  try {
    const [categoriesResult, areasResult] = await Promise.allSettled([
      fetchJson(CATEGORY_LIST_URL),
      fetchJson(AREA_LIST_URL),
    ]);

    if (categoriesResult.status === "fulfilled" && categoriesResult.value.meals) {
      state.availableCategories = categoriesResult.value.meals
        .map((item) => item.strCategory)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
    }

    if (areasResult.status === "fulfilled" && areasResult.value.meals) {
      state.availableAreas = areasResult.value.meals
        .map((item) => item.strArea)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
    }

    renderSelectOptions();
    renderQuickCategoryChips();
  } catch {
    // Metadata loading failure should not block search.
  }
}

function renderSelectOptions() {
  const selectedCategory = categoryFilter.value || "all";
  const selectedArea = areaFilter.value || "all";

  const categoryOptions = [{ value: "all", label: "All categories" }, ...state.availableCategories.map((value) => ({ value, label: value }))];
  const areaOptions = [{ value: "all", label: "All cuisines" }, ...state.availableAreas.map((value) => ({ value, label: value }))];

  renderCustomList(categoryFilterList, categoryOptions, selectedCategory);
  renderCustomList(areaFilterList, areaOptions, selectedArea);

  const categoryValue = categoryOptions.some((opt) => opt.value === selectedCategory) ? selectedCategory : "all";
  const areaValue = areaOptions.some((opt) => opt.value === selectedArea) ? selectedArea : "all";

  setCustomFilterValue("category", categoryValue, findOptionLabel(categoryOptions, categoryValue));
  setCustomFilterValue("area", areaValue, findOptionLabel(areaOptions, areaValue));
}

function renderSortOptions() {
  const selectedSort = sortSelect.value || "az";
  const sortOptions = [
    { value: "az", label: "Name A-Z" },
    { value: "za", label: "Name Z-A" },
  ];

  renderCustomList(sortSelectList, sortOptions, selectedSort);
  setCustomFilterValue("sort", selectedSort, findOptionLabel(sortOptions, selectedSort));
}

function renderQuickCategoryChips() {
  const displayedCategories = state.availableCategories.slice(0, 18);

  quickCategoryList.innerHTML = displayedCategories
    .map(
      (category) =>
        `<button class="chip" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`
    )
    .join("");

  updateQuickCategoryActive();
}

function updateQuickCategoryActive() {
  const chips = quickCategoryList.querySelectorAll("[data-category]");
  chips.forEach((chip) => {
    const isActive = chip.dataset.category === categoryFilter.value && categoryFilter.value !== "all";
    chip.classList.toggle("is-active", isActive);
  });
}

function renderCustomList(listEl, options, selectedValue) {
  listEl.innerHTML = options
    .map((option) => {
      const isSelected = option.value === selectedValue;
      return `<li class="custom-select-option ${isSelected ? "is-selected" : ""}" data-value="${escapeHtml(option.value)}">${escapeHtml(
        option.label
      )}</li>`;
    })
    .join("");
}

function findOptionLabel(options, value) {
  const match = options.find((option) => option.value === value);
  return match ? match.label : options[0].label;
}

function setCustomFilterValue(type, value, label) {
  const isCategory = type === "category";
  const isArea = type === "area";
  const input = isCategory ? categoryFilter : isArea ? areaFilter : sortSelect;
  const trigger = isCategory ? categoryFilterTrigger : isArea ? areaFilterTrigger : sortSelectTrigger;
  const list = isCategory ? categoryFilterList : isArea ? areaFilterList : sortSelectList;

  input.value = value;
  trigger.textContent = label;

  const options = list.querySelectorAll(".custom-select-option");
  options.forEach((option) => {
    option.classList.toggle("is-selected", option.dataset.value === value);
  });
}

function toggleCustomSelect(type) {
  const isCategory = type === "category";
  const isArea = type === "area";
  const wrap = isCategory ? categoryFilterWrap : isArea ? areaFilterWrap : sortSelectWrap;
  const trigger = isCategory ? categoryFilterTrigger : isArea ? areaFilterTrigger : sortSelectTrigger;
  const list = isCategory ? categoryFilterList : isArea ? areaFilterList : sortSelectList;
  const shouldOpen = list.classList.contains("hidden");

  closeAllCustomSelects();

  if (shouldOpen) {
    list.classList.remove("hidden");
    trigger.setAttribute("aria-expanded", "true");
    wrap.classList.add("is-open");
  }
}

function closeAllCustomSelects() {
  categoryFilterList.classList.add("hidden");
  areaFilterList.classList.add("hidden");
  sortSelectList.classList.add("hidden");
  categoryFilterTrigger.setAttribute("aria-expanded", "false");
  areaFilterTrigger.setAttribute("aria-expanded", "false");
  sortSelectTrigger.setAttribute("aria-expanded", "false");
  categoryFilterWrap.classList.remove("is-open");
  areaFilterWrap.classList.remove("is-open");
  sortSelectWrap.classList.remove("is-open");
}