// Local mock for booking and service progress UI; responses match the real API.
// Turn on with NEXT_PUBLIC_USE_MOCK_BOOKINGS=true in .env.local

const STORAGE_KEY = "serviq_mock_bookings_v2";

const MOCK_IDS = {
  customer: "665f00000000000000000101",
  provider: "665f00000000000000000201",
  unavailableProvider: "665f00000000000000000202", // not Verified -> PROVIDER_UNAVAILABLE
  service: "665f00000000000000000301",
  inactiveService: "665f00000000000000000302",
};

const NAMES = {
  [MOCK_IDS.customer]: "Nimal Silva",
  [MOCK_IDS.provider]: "Kamal Perera",
  [MOCK_IDS.service]: "AC Repair & Service",
};

const ACTIVE_STATUSES = ["REQUESTED", "ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"];
const HISTORY_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED"];
const PROGRESS_STATUS_LABELS = {
  REQUESTED: "Requested",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  DISPUTED: "Disputed",
};
const PROGRESS_STATUS_KEYS = Object.fromEntries(
  Object.entries(PROGRESS_STATUS_LABELS).map(([key, label]) => [label, key])
);

// Booking fields the real API returns (backend whitelist)
const BOOKING_FIELDS = [
  "id", "_id", "booking_reference", "booking_status", "customer_id", "provider_id", "service_id",
  "service_location", "service_requirements", "total_amount", "currency", "requested_at", "updated_at",
  "rejection_reason", "cancellation_reason", "schedule", "service", "provider", "customer",
];

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
const hoursFromNow = (h) => new Date(Date.now() + h * 60 * 60 * 1000).toISOString();

function mockError(code, message, status = 400) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function makeInitialServiceProgress(booking) {
  const status = PROGRESS_STATUS_LABELS[booking.booking_status] || "Requested";
  const isInProgress = booking.booking_status === "IN_PROGRESS";
  const isCompleted = booking.booking_status === "COMPLETED";
  const isPastAppointment = isInProgress || isCompleted;
  const scheduleStart = Date.parse(booking.schedule?.start);
  const scheduleEnd = Date.parse(booking.schedule?.end);
  const baseTime = isPastAppointment && Number.isFinite(scheduleStart) ? scheduleStart : Date.now();
  const timestamp = (offsetMs = 0) => new Date(baseTime + offsetMs).toISOString();
  const milestones = [];

  if (["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(booking.booking_status)) {
    milestones.push({
      status: "Accepted",
      updated_at: timestamp(-2 * 60 * 60 * 1000),
      note: "The provider accepted this service request.",
    });
  }
  if (["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(booking.booking_status)) {
    milestones.push({
      status: "Confirmed",
      updated_at: timestamp(-60 * 60 * 1000),
      note: "The appointment details were confirmed with the customer.",
    });
  }
  if (isPastAppointment) {
    milestones.push({
      status: "Started",
      updated_at: timestamp(),
      note: "The provider arrived and began the scheduled service.",
    });
    milestones.push({
      status: "In Progress",
      updated_at: isCompleted
        ? timestamp(30 * 60 * 1000)
        : new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      note: isCompleted
        ? "The faulty component was replaced and the unit was tested."
        : "The provider is diagnosing the cooling issue.",
    });
  }
  if (isCompleted) {
    milestones.push({
      status: "Completed",
      updated_at: Number.isFinite(scheduleEnd) ? new Date(scheduleEnd).toISOString() : timestamp(60 * 60 * 1000),
      note: "The repair is complete and the air-conditioning unit is cooling again.",
    });
  }

  return {
    current_status: status,
    start_datetime: isPastAppointment ? booking.schedule?.start || null : null,
    completion_datetime: isCompleted
      ? Number.isFinite(scheduleEnd) ? new Date(scheduleEnd).toISOString() : timestamp(60 * 60 * 1000)
      : null,
    completion_confirmation: false,
    confirmed_by_customer_at: null,
    review_eligibility: false,
    completion_notes: isCompleted
      ? "Replaced the faulty capacitor, cleaned the filters, and tested the unit. Cooling is restored."
      : null,
    evidence_urls: [],
    safety_checklist: isPastAppointment
      ? [
          { label: "Power isolated before inspection", completed: true },
          { label: "Work area left clean", completed: isCompleted },
          { label: "Unit tested after repair", completed: isCompleted },
        ]
      : [],
    milestones,
  };
}

const ref = (id) => ({ id, name: NAMES[id] ?? null });

function historyItem(fromStatus, toStatus, role, reason, changedAt) {
  return {
    from_status: fromStatus,
    to_status: toStatus,
    changed_by_role: role,
    reason: reason ?? null,
    changed_at: changedAt,
  };
}

function roleForStatus(status) {
  if (status === "CANCELLED") return "customer";
  if (["ACCEPTED", "REJECTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(status)) return "provider";
  return "system";
}

function makeBooking(n, status, startInHours, extra = {}) {
  const id = `mock-booking-${n}`;
  const requestedAt = hoursFromNow(startInHours - 48);
  const booking = {
    id,
    _id: id,
    booking_reference: `BK-${String(n).padStart(6, "0")}`,
    booking_status: status,
    customer_id: MOCK_IDS.customer,
    provider_id: MOCK_IDS.provider,
    service_id: MOCK_IDS.service,
    service: ref(MOCK_IDS.service),
    provider: ref(MOCK_IDS.provider),
    customer: ref(MOCK_IDS.customer),
    service_location: {
      address: `${n} Temple Road`,
      city: "Colombo",
      state: "Western",
      postal_code: "00500",
      notes: "",
    },
    service_requirements: "Unit is not cooling properly.",
    total_amount: 2500 + n * 750,
    currency: "LKR",
    requested_at: requestedAt,
    updated_at: requestedAt,
    rejection_reason: null,
    cancellation_reason: null,
    schedule: { start: hoursFromNow(startInHours), end: hoursFromNow(startInHours + 2) },
    status_history: [historyItem(null, "REQUESTED", "customer", null, requestedAt)],
    ...extra,
  };
  booking.service_progress = makeInitialServiceProgress(booking);
  return booking;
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
    makeBooking(10, "REQUESTED", 120, { total_amount: 0 }), // Quote service: price 0
  ];
  list.forEach((b) => {
    if (b.booking_status !== "REQUESTED") {
      b.status_history.push(
        historyItem(
          "REQUESTED",
          b.booking_status,
          roleForStatus(b.booking_status),
          b.cancellation_reason || b.rejection_reason,
          b.requested_at
        )
      );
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

// Returns only the whitelisted fields, like the real API
function present(booking, role, withHistory) {
  const result = {};
  BOOKING_FIELDS.forEach((key) => {
    result[key] = booking[key];
  });
  result.allowed_actions = actionsFor(booking, role);
  result.can_modify = role === "customer" && ["REQUESTED", "ACCEPTED"].includes(booking.booking_status);
  if (!result.updated_at) result.updated_at = booking.requested_at; // older saved mock data
  if (withHistory) result.status_history = booking.status_history;
  return result;
}

function applyFilters(items, params) {
  let result = items;
  if (params.status) result = result.filter((b) => b.booking_status === params.status);
  if (params.search) {
    const q = String(params.search).toLowerCase();
    result = result.filter((b) =>
      [b.booking_reference, b.service?.name, b.service_location?.city].some((v) =>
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
  if (!booking) throw mockError("BOOKING_NOT_FOUND", "Booking not found.", 404);
  return booking;
}

function changeStatus(booking, status, role, reason = null) {
  const from = booking.booking_status;
  const changedAt = new Date().toISOString();
  booking.booking_status = status;
  booking.updated_at = changedAt;
  booking.status_history.push(historyItem(from, status, role, reason, changedAt));

  const progress = booking.service_progress || makeInitialServiceProgress(booking);
  booking.service_progress = progress;
  progress.current_status = PROGRESS_STATUS_LABELS[status] || status;
  if (["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(status)) {
    progress.milestones.push({
      status: progress.current_status,
      note: reason,
      updated_at: changedAt,
    });
  }
  if (status === "IN_PROGRESS") {
    progress.start_datetime = progress.start_datetime || changedAt;
    if (!progress.safety_checklist.length) {
      progress.safety_checklist = [
        { label: "Power isolated before inspection", completed: true },
        { label: "Work area left clean", completed: false },
        { label: "Unit tested after repair", completed: false },
      ];
    }
  }
  if (status === "COMPLETED") {
    progress.completion_datetime = changedAt;
    progress.completion_notes = reason || null;
    progress.completion_confirmation = false;
    progress.confirmed_by_customer_at = null;
    progress.review_eligibility = false;
  }
  save();
}

function checkReason(reason) {
  const text = String(reason || "").trim();
  if (text.length < 3) throw mockError("VALIDATION_ERROR", "Please give a reason (at least 3 characters).", 400);
  return text;
}

// ---------- same function names as bookingService ----------
export const bookingMock = {
  // Customer
  async createBooking(body = {}) {
    await wait();
    const { service_id, provider_id, service_location = {}, service_requirements = "", slot = {} } = body;
    if (!service_id || !provider_id || !service_location.address || !service_location.city || !slot.start || !slot.end) {
      throw mockError("VALIDATION_ERROR", "Please fill all required fields.", 400);
    }
    if (service_id === MOCK_IDS.inactiveService) {
      throw mockError("SERVICE_UNAVAILABLE", "This service is not available right now.", 409);
    }
    if (provider_id === MOCK_IDS.unavailableProvider) {
      throw mockError("PROVIDER_UNAVAILABLE", "This provider is not available right now.", 409);
    }
    const start = new Date(slot.start);
    const end = new Date(slot.end);
    if (isNaN(start) || isNaN(end) || end <= start || start <= new Date()) {
      throw mockError("INVALID_SLOT", "Please choose a valid future time slot.", 400);
    }

    const list = load();
    const clash = list.some(
      (b) =>
        b.provider_id === provider_id &&
        ACTIVE_STATUSES.includes(b.booking_status) &&
        new Date(b.schedule.start) < end &&
        new Date(b.schedule.end) > start
    );
    if (clash) throw mockError("SLOT_UNAVAILABLE", "The provider is not available for that time slot.", 409);

    const n = list.reduce((max, b) => Math.max(max, Number(b.id.split("-").pop()) || 0), 0) + 1;
    const now = new Date().toISOString();
    const booking = makeBooking(n, "REQUESTED", 0, {
      service_id,
      provider_id,
      service: ref(service_id),
      provider: ref(provider_id),
      service_location: { notes: "", ...service_location },
      service_requirements,
      requested_at: now,
      updated_at: now,
      schedule: { start: start.toISOString(), end: end.toISOString() },
      status_history: [historyItem(null, "REQUESTED", "customer", null, now)],
    });
    list.push(booking);
    save();
    return { success: true, data: present(booking, "customer", true) };
  },

  async getBookings(params = {}) {
    await wait();
    const scope = params.scope || "active"; // backend default
    const statuses = scope === "history" ? HISTORY_STATUSES : ACTIVE_STATUSES;
    const items = load().filter((b) => statuses.includes(b.booking_status));
    return paginate(applyFilters(items, params), params, "customer");
  },

  async getBookingById(id) {
    await wait();
    return { success: true, data: present(find(id), "customer", true) };
  },

  async updateBooking(id, changes = {}) {
    await wait();
    if (changes.slot) throw mockError("USE_RESCHEDULE", "Use reschedule to change the time slot.", 400);
    const booking = find(id);
    if (!present(booking, "customer", false).can_modify) {
      throw mockError("NOT_MODIFIABLE", "This booking can no longer be changed.", 409);
    }
    if (changes.service_location) booking.service_location = { ...booking.service_location, ...changes.service_location };
    if (changes.service_requirements !== undefined) booking.service_requirements = changes.service_requirements;
    booking.updated_at = new Date().toISOString();
    save();
    return { success: true, data: present(booking, "customer", true) };
  },

  async cancelBooking(id, reason) {
    await wait();
    const text = checkReason(reason);
    const booking = find(id);
    if (!actionsFor(booking, "customer").includes("CANCELLED")) {
      throw mockError("INVALID_STATUS_TRANSITION", "This booking cannot be cancelled now.", 409);
    }
    booking.cancellation_reason = text;
    changeStatus(booking, "CANCELLED", "customer", text);
    return { success: true, data: present(booking, "customer", true) };
  },

  // Provider
  async getProviderBookings(params = {}) {
    await wait();
    // Matches the backend: requests (default) | accepted (incl. Disputed) | history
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
      throw mockError("INVALID_STATUS_TRANSITION", "This booking cannot be accepted now.", 409);
    }
    changeStatus(booking, "ACCEPTED", "provider");
    return { success: true, data: present(booking, "provider", true) };
  },

  async rejectBooking(id, reason) {
    await wait();
    const text = checkReason(reason);
    const booking = find(id);
    if (!actionsFor(booking, "provider").includes("REJECTED")) {
      throw mockError("INVALID_STATUS_TRANSITION", "This booking cannot be rejected now.", 409);
    }
    booking.rejection_reason = text;
    changeStatus(booking, "REJECTED", "provider", text);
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

  async getServiceProgress() {
    await wait();
    const bookings = load();
    bookings.forEach((booking) => {
      if (!booking.service_progress) {
        booking.service_progress = makeInitialServiceProgress(booking);
      }
    });
    save();
    return {
      success: true,
      data: bookings.map((booking) => ({
        id: booking.id,
        booking_reference: booking.booking_reference,
        booking_status: PROGRESS_STATUS_LABELS[booking.booking_status] || booking.booking_status,
        service_name: booking.service_name || "Service",
        customer_name: booking.customer_name || "Customer",
        provider_name: booking.provider_name || "Provider",
        customer_user_id: null,
        provider_user_id: null,
        service_location: booking.service_location || {},
        service_requirements: booking.service_requirements || null,
        scheduled_start: booking.schedule?.start || null,
        scheduled_end: booking.schedule?.end || null,
        total_amount: booking.total_amount,
        currency: booking.currency,
        completion: {
          ...booking.service_progress,
          milestones: [...booking.service_progress.milestones],
          safety_checklist: [...booking.service_progress.safety_checklist],
        },
      })),
    };
  },

  async updateServiceProgress(id, status, note = "") {
    await wait();
    if (typeof status !== "string" || typeof note !== "string" || note.length > 500) {
      throw mockError("VALIDATION_ERROR", "Provide a valid status and a note of at most 500 characters.");
    }
    const nextStatus = PROGRESS_STATUS_KEYS[status];
    const booking = find(id);
    const allowed =
      (booking.booking_status === "CONFIRMED" && nextStatus === "IN_PROGRESS") ||
      (booking.booking_status === "IN_PROGRESS" && nextStatus === "COMPLETED");
    if (!allowed) {
      throw mockError(
        "INVALID_STATUS_TRANSITION",
        `Cannot move service progress from "${PROGRESS_STATUS_LABELS[booking.booking_status]}" to "${status}".`
      );
    }

    changeStatus(booking, nextStatus, "provider", note.trim() || null);
    return {
      success: true,
      message: nextStatus === "COMPLETED"
        ? "Service marked complete. It is now waiting for customer confirmation."
        : "Service progress updated.",
      data: { ...booking.service_progress },
    };
  },

  async confirmServiceCompletion(id) {
    await wait();
    const booking = find(id);
    const completion = booking.service_progress || makeInitialServiceProgress(booking);
    if (booking.booking_status !== "COMPLETED") {
      throw mockError("INVALID_STATUS_TRANSITION", "The provider has not marked this service complete yet.");
    }
    if (completion.completion_confirmation) {
      throw mockError("COMPLETION_ALREADY_CONFIRMED", "Completion has already been confirmed.");
    }
    completion.completion_confirmation = true;
    completion.confirmed_by_customer_at = new Date().toISOString();
    completion.review_eligibility = true;
    booking.service_progress = completion;
    save();
    return {
      success: true,
      message: "Service completion confirmed.",
      data: { ...completion },
    };
  },

  // Mock only: put the starting data back
  resetMockBookings() {
    memory = seedBookings();
    save();
  },
};