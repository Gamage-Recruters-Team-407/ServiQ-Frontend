// Temporary mock for Dev7 Booking frontend work.
// Same shapes as the real API: { success, data, meta } and errors with .code
// Turn on with NEXT_PUBLIC_USE_MOCK_BOOKINGS=true in .env.local

const STORAGE_KEY = "serviq_mock_bookings";

const MOCK_IDS = {
  customer: "665f00000000000000000101",
  provider: "665f00000000000000000201",
  service: "665f00000000000000000301",
  inactiveService: "665f00000000000000000302",
};

const ACTIVE_STATUSES = ["REQUESTED", "ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"];
const HISTORY_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED"];

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
const hoursFromNow = (h) => new Date(Date.now() + h * 60 * 60 * 1000).toISOString();

function mockError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function makeBooking(n, status, startInHours, extra = {}) {
  const id = `mock-booking-${n}`;
  const requestedAt = hoursFromNow(startInHours - 48);
  return {
    id,
    _id: id,
    booking_reference: `BK-${String(n).padStart(6, "0")}`,
    booking_status: status,
    total_amount: 2500 + n * 750,
    currency: "LKR",
    customer_id: MOCK_IDS.customer,
    provider_id: MOCK_IDS.provider,
    service_id: MOCK_IDS.service,
    // Display-only mock fields (real API returns IDs only for now)
    service_name: "AC Repair & Service",
    provider_name: "Kamal Perera",
    customer_name: "Nimal Silva",
    service_location: {
      address: `${n} Temple Road`,
      city: "Colombo",
      state: "Western",
      postal_code: "00500",
      notes: "",
    },
    service_requirements: "Unit is not cooling properly.",
    requested_at: requestedAt,
    rejection_reason: null,
    cancellation_reason: null,
    schedule: { start: hoursFromNow(startInHours), end: hoursFromNow(startInHours + 2) },
    status_history: [{ status: "REQUESTED", changed_at: requestedAt, reason: null }],
    ...extra,
  };
}

function seedBookings() {
  const list = [
    makeBooking(1, "REQUESTED", 24),
    makeBooking(2, "REQUESTED", 50),
    makeBooking(3, "ACCEPTED", 72),
    makeBooking(4, "CONFIRMED", 96),
    makeBooking(5, "COMPLETED", -72),
    makeBooking(6, "CANCELLED", -24, { cancellation_reason: "Plans changed." }),
    makeBooking(7, "REJECTED", -48, { rejection_reason: "Not available on that day." }),
    makeBooking(8, "IN_PROGRESS", -1),
    makeBooking(9, "DISPUTED", -120),
  ];
  list.forEach((b) => {
    if (b.booking_status !== "REQUESTED") {
      b.status_history.push({
        status: b.booking_status,
        changed_at: b.requested_at,
        reason: b.cancellation_reason || b.rejection_reason,
      });
    }
  });
  return list;
}

// ---------- storage (kept in the browser so a page refresh does not lose data) ----------
let memory = null;

function load() {
  if (memory) return memory;
  try {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    memory = saved ? JSON.parse(saved) : seedBookings();
  } catch {
    memory = seedBookings();
  }
  return memory;
}

function save() {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
    }
  } catch {
    // ignore storage errors in mock mode
  }
}

// ---------- helpers that copy the backend rules ----------
function actionsFor(booking, role) {
  const s = booking.booking_status;
  if (role === "customer") return ["REQUESTED", "ACCEPTED", "CONFIRMED"].includes(s) ? ["CANCELLED"] : [];
  if (role === "provider") return s === "REQUESTED" ? ["ACCEPTED", "REJECTED"] : [];
  return [];
}

function present(booking, role, withHistory) {
  const { status_history, ...rest } = booking;
  const result = {
    ...rest,
    allowed_actions: actionsFor(booking, role),
    can_modify: role === "customer" && ["REQUESTED", "ACCEPTED"].includes(booking.booking_status),
  };
  if (withHistory) result.status_history = status_history;
  return result;
}

function applyFilters(items, params) {
  let result = items;
  if (params.status) result = result.filter((b) => b.booking_status === params.status);
  if (params.search) {
    const q = String(params.search).toLowerCase();
    result = result.filter((b) =>
      [b.booking_reference, b.service_name, b.service_location?.city].some((v) =>
        String(v || "").toLowerCase().includes(q)
      )
    );
  }
  return [...result].sort((a, b) => new Date(b.requested_at) - new Date(a.requested_at));
}

function paginate(items, params, role) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Number(params.limit) || 10);
  const total = items.length;
  return {
    success: true,
    data: items.slice((page - 1) * limit, page * limit).map((b) => present(b, role, false)),
    meta: { pagination: { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) } },
  };
}

function find(id) {
  const booking = load().find((b) => b.id === id);
  if (!booking) throw mockError("BOOKING_NOT_FOUND", "Booking not found.");
  return booking;
}

function changeStatus(booking, status, reason = null) {
  booking.booking_status = status;
  booking.status_history.push({ status, changed_at: new Date().toISOString(), reason });
  save();
}

function checkReason(reason) {
  const text = String(reason || "").trim();
  if (text.length < 3) throw mockError("REASON_REQUIRED", "Please give a reason (at least 3 characters).");
  return text;
}

// ---------- same function names as bookingService ----------
export const bookingMock = {
  // Customer
  async createBooking(body = {}) {
    await wait();
    const { service_id, provider_id, service_location = {}, service_requirements = "", slot = {} } = body;
    if (!service_id || !provider_id || !service_location.address || !service_location.city || !slot.start || !slot.end) {
      throw mockError("VALIDATION_ERROR", "Please fill all required fields.");
    }
    if (service_id === MOCK_IDS.inactiveService) throw mockError("VALIDATION_ERROR", "This service is not active.");
    const start = new Date(slot.start);
    const end = new Date(slot.end);
    if (isNaN(start) || isNaN(end) || end <= start) throw mockError("VALIDATION_ERROR", "End time must be after start time.");
    if (start <= new Date()) throw mockError("VALIDATION_ERROR", "Start time must be in the future.");

    const list = load();
    const clash = list.some(
      (b) =>
        b.provider_id === provider_id &&
        ACTIVE_STATUSES.includes(b.booking_status) &&
        new Date(b.schedule.start) < end &&
        new Date(b.schedule.end) > start
    );
    if (clash) throw mockError("SLOT_UNAVAILABLE", "The provider is not available for that time slot.");

    const n = list.reduce((max, b) => Math.max(max, Number(b.id.split("-").pop()) || 0), 0) + 1;
    const now = new Date().toISOString();
    const booking = makeBooking(n, "REQUESTED", 0, {
      service_id,
      provider_id,
      service_location: { notes: "", ...service_location },
      service_requirements,
      requested_at: now,
      schedule: { start: start.toISOString(), end: end.toISOString() },
      status_history: [{ status: "REQUESTED", changed_at: now, reason: null }],
    });
    list.push(booking);
    save();
    return { success: true, data: present(booking, "customer", true) };
  },

  async getBookings(params = {}) {
    await wait();
    let items = load();
    if (params.scope === "active") items = items.filter((b) => ACTIVE_STATUSES.includes(b.booking_status));
    if (params.scope === "history") items = items.filter((b) => HISTORY_STATUSES.includes(b.booking_status));
    return paginate(applyFilters(items, params), params, "customer");
  },

  async getBookingById(id) {
    await wait();
    return { success: true, data: present(find(id), "customer", true) };
  },

  async updateBooking(id, changes = {}) {
    await wait();
    if (changes.slot) throw mockError("USE_RESCHEDULE", "Use reschedule to change the time slot.");
    const booking = find(id);
    if (!present(booking, "customer", false).can_modify) {
      throw mockError("NOT_MODIFIABLE", "This booking can no longer be changed.");
    }
    if (changes.service_location) booking.service_location = { ...booking.service_location, ...changes.service_location };
    if (changes.service_requirements !== undefined) booking.service_requirements = changes.service_requirements;
    save();
    return { success: true, data: present(booking, "customer", true) };
  },

  async cancelBooking(id, reason) {
    await wait();
    const text = checkReason(reason);
    const booking = find(id);
    if (!actionsFor(booking, "customer").includes("CANCELLED")) {
      throw mockError("INVALID_STATUS_TRANSITION", "This booking cannot be cancelled now.");
    }
    booking.cancellation_reason = text;
    changeStatus(booking, "CANCELLED", text);
    return { success: true, data: present(booking, "customer", true) };
  },

  // Provider
    async getProviderBookings(params = {}) {
    await wait();
    // Matches the backend: requests | accepted (incl. Disputed) | history
    const TAB_STATUSES = {
      requests: ["REQUESTED"],
      accepted: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"],
      history: HISTORY_STATUSES,
    };
    const statuses = TAB_STATUSES[params.tab] || TAB_STATUSES.requests;
    const items = load().filter((b) => statuses.includes(b.booking_status));
    return paginate(applyFilters(items, params), params, "provider");
  },

  async getProviderBookingById(id) {
    await wait();
    return { success: true, data: present(find(id), "provider", true) };
  },

  async acceptBooking(id) {
    await wait();
    const booking = find(id);
    if (!actionsFor(booking, "provider").includes("ACCEPTED")) {
      throw mockError("INVALID_STATUS_TRANSITION", "This booking cannot be accepted now.");
    }
    changeStatus(booking, "ACCEPTED");
    return { success: true, data: present(booking, "provider", true) };
  },

  async rejectBooking(id, reason) {
    await wait();
    const text = checkReason(reason);
    const booking = find(id);
    if (!actionsFor(booking, "provider").includes("REJECTED")) {
      throw mockError("INVALID_STATUS_TRANSITION", "This booking cannot be rejected now.");
    }
    booking.rejection_reason = text;
    changeStatus(booking, "REJECTED", text);
    return { success: true, data: present(booking, "provider", true) };
  },

  // Admin
  async getAdminBookings(params = {}) {
    await wait();
    return paginate(applyFilters(load(), params), params, "admin");
  },

  async getAdminBookingById(id) {
    await wait();
    return { success: true, data: present(find(id), "admin", true) };
  },

  // Mock only: put the starting data back
  resetMockBookings() {
    memory = seedBookings();
    save();
  },
};