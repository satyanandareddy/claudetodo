// Predefined category set, hand-mirrored from backend `CATEGORIES` in
// backend/main.py. There is no shared package between the two sides, so keep
// this list in sync with the backend manually. "General" is the default
// for new and migrated todos; "All" is a UI-only filter option (not stored).
export const CATEGORIES = ["General", "Work", "Personal", "Home", "Errands", "Other"];
export const DEFAULT_CATEGORY = "General";

// Filter options shown as pills in the UI: the synthetic "All" first, then
// every real category.
export const FILTER_OPTIONS = ["All", ...CATEGORIES];