import { apiClient } from "./api";

// Set NEXT_PUBLIC_USE_MOCK=true in .env.local while the backend is not ready
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

const MOCK_CATEGORIES = [
  { _id: "c1", name: "Plumbing", slug: "plumbing", description: "Leak repairs, pipe fitting and bathroom installations.", icon: "plumbing", isActive: true, serviceCount: 12 },
  { _id: "c2", name: "Electrical", slug: "electrical", description: "Wiring, lighting, fans and electrical repairs.", icon: "electrical", isActive: true, serviceCount: 9 },
  { _id: "c3", name: "Cleaning", slug: "cleaning", description: "Home, office and deep cleaning services.", icon: "cleaning", isActive: true, serviceCount: 15 },
  { _id: "c4", name: "Home Repairs", slug: "home-repairs", description: "Carpentry, painting and general maintenance.", icon: "repairs", isActive: true, serviceCount: 7 },
  { _id: "c5", name: "Gardening", slug: "gardening", description: "Lawn care, landscaping and garden maintenance.", icon: "gardening", isActive: true, serviceCount: 1 },
  { _id: "c6", name: "Appliance Repair", slug: "appliance-repair", description: "AC, fridge and washing machine servicing.", icon: "appliance", isActive: true, serviceCount: 6 },
  { _id: "c7", name: "Pest Control", slug: "pest-control", description: "Termite and pest treatments.", icon: "pest", isActive: false, serviceCount: 3 }
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function slugify(text) {
  return String(text).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// The API may reply as [..], { data: [..] }, { data: { categories: [..] } } or { categories: [..] }
function extractList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.categories)) return response.data.categories;
  if (Array.isArray(response?.categories)) return response.categories;
  return [];
}

function isActive(raw) {
  if (typeof raw.isActive === "boolean") return raw.isActive;
  if (!raw.status) return true;
  return String(raw.status).toLowerCase() === "active";
}

// One clean shape for the UI, whatever the backend sends
function normalizeCategory(raw) {
  const name = raw.name || raw.title || "Untitled category";
  return {
    id: raw._id || raw.id,
    name,
    slug: raw.slug || slugify(name),
    description: raw.description || "",
    icon: raw.icon || "",
    serviceCount: Number(raw.serviceCount ?? raw.servicesCount ?? 0),
    isActive: isActive(raw)
  };
}

export const categoryService = {
  // GET /api/categories -> active categories only (SRS FR-SVC-002)
  async getActiveCategories() {
    if (USE_MOCK) {
      await wait(500);
      return MOCK_CATEGORIES.map(normalizeCategory).filter((c) => c.isActive);
    }

    const response = await apiClient("/categories");
    return extractList(response).map(normalizeCategory).filter((c) => c.isActive);
  }
};