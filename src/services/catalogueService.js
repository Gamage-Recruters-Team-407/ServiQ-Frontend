import { apiClient } from "./api";
import { categoryService } from "./categoryService";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

const MOCK_SERVICES = [
  { _id: "s1", title: "Leak Repair & Pipe Fixing", description: "Fast diagnosis and repair of leaking pipes, taps and fittings.", category: { _id: "c1", name: "Plumbing", slug: "plumbing" }, price: 3500, priceUnit: "per visit", providerName: "AquaFix Plumbing", coverageAreas: ["Colombo", "Dehiwala", "Nugegoda"], rating: 4.7, status: "active" },
  { _id: "s2", title: "Bathroom Fittings Installation", description: "Basins, showers, toilets and water heaters installed by experienced plumbers.", category: { _id: "c1", name: "Plumbing", slug: "plumbing" }, price: 8000, priceUnit: "per job", providerName: "Colombo Sanitary Works", coverageAreas: ["Colombo", "Kotte"], rating: 4.5, status: "active" },
  { _id: "s3", title: "House Wiring & Rewiring", description: "Safe, certified wiring for new and old homes.", category: { _id: "c2", name: "Electrical", slug: "electrical" }, price: 12000, priceUnit: "per room", providerName: "BrightSpark Electricians", coverageAreas: ["Colombo", "Gampaha"], rating: 4.8, status: "active" },
  { _id: "s4", title: "Fan & Light Installation", description: "Ceiling fans, LED lighting and switch replacements.", category: { _id: "c2", name: "Electrical", slug: "electrical" }, price: 2500, priceUnit: "per item", providerName: "VoltCare Services", coverageAreas: ["Colombo", "Moratuwa"], rating: 4.4, status: "active" },
  { _id: "s5", title: "Deep Home Cleaning", description: "Top-to-bottom cleaning of kitchens, bathrooms and floors.", category: { _id: "c3", name: "Cleaning", slug: "cleaning" }, price: 15000, priceUnit: "per home", providerName: "SparkleHome Cleaners", coverageAreas: ["Colombo", "Dehiwala"], rating: 4.9, status: "active" },
  { _id: "s6", title: "AC Service & Repair", description: "Gas refill, cleaning and fault repair for all major brands.", category: { _id: "c6", name: "Appliance Repair", slug: "appliance-repair" }, price: 7500, priceUnit: "per unit", providerName: "CoolAir Technicians", coverageAreas: ["Colombo", "Negombo"], rating: 4.7, status: "active" },
  { _id: "s7", title: "Termite Treatment", description: "Inspection and treatment against termites.", category: { _id: "c7", name: "Pest Control", slug: "pest-control" }, price: 18000, priceUnit: "per home", providerName: "SafeHome Pest Control", coverageAreas: ["Colombo"], rating: 4.2, status: "inactive" }
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function extractList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.services)) return response.data.services;
  if (Array.isArray(response?.services)) return response.services;
  return [];
}

function isActive(raw) {
  if (typeof raw.isActive === "boolean") return raw.isActive;
  if (!raw.status) return true;
  return String(raw.status).toLowerCase() === "active";
}

// category can come populated (object) or as a plain id string
function normalizeService(raw) {
  const populated = [raw.category, raw.categoryId].find((v) => v && typeof v === "object");
  const plainId =
    typeof raw.categoryId === "string" ? raw.categoryId : typeof raw.category === "string" ? raw.category : "";

  return {
    id: raw._id || raw.id,
    title: raw.title || raw.name || "Untitled service",
    description: raw.description || "",
    categoryId: populated?._id || populated?.id || plainId,
    categoryName: populated?.name || "",
    categorySlug: populated?.slug || "",
    price: raw.price ?? null,
    priceUnit: raw.priceUnit || "",
    providerName: raw.providerName || raw.provider?.businessName || raw.provider?.name || "",
    coverageAreas: Array.isArray(raw.coverageAreas) ? raw.coverageAreas : [],
    rating: raw.rating ?? null,
    active: isActive(raw)
  };
}

export function belongsTo(service, category) {
  return Boolean(
    (service.categoryId && service.categoryId === category.id) ||
      (service.categorySlug && service.categorySlug === category.slug) ||
      (service.categoryName && service.categoryName.toLowerCase() === category.name.toLowerCase())
  );
}

async function getServices() {
  if (USE_MOCK) {
    await wait(500);
    return MOCK_SERVICES.map(normalizeService).filter((s) => s.active);
  }
  const response = await apiClient("/services");
  return extractList(response).map(normalizeService).filter((s) => s.active);
}

export const catalogueService = {
  // GET /api/services -> active services only
  getServices,

  // One category (found by slug) + its active services
  async getCategoryWithServices(slug) {
    const [categories, services] = await Promise.all([
      categoryService.getActiveCategories(),
      getServices()
    ]);
    const category = categories.find((c) => c.slug === slug) || null;
    if (!category) return { category: null, services: [] };
    return { category, services: services.filter((s) => belongsTo(s, category)) };
  }
};