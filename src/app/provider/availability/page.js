
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Plus,
  CalendarDays,
  Clock,
  RefreshCw,
} from "lucide-react";

import AvailabilityForm from "@/components/availability/AvailabilityForm";
import AvailabilityCard from "@/components/availability/AvailabilityCard";

import {
  getMyAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability,
} from "@/services/provavailabilityService";

export default function ProviderAvailabilityPage() {
  const [slots, setSlots] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filterDate, setFilterDate] = useState("");

  const fetchAvailability = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getMyAvailability({
        includePast: false,
      });

      setSlots(result.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load availability."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  const handleSubmit = async (data) => {
    try {
      setSaving(true);
      setError("");

      if (editingSlot) {
        await updateAvailability(editingSlot._id, data);
      } else {
        await createAvailability(data);
      }

      setShowForm(false);
      setEditingSlot(null);

      await fetchAvailability();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save availability."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (slot) => {
    setEditingSlot(slot);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this availability?"
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteAvailability(id);
      await fetchAvailability();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete availability."
      );
    }
  };

  const filteredSlots = useMemo(() => {
    return slots.filter((slot) => {
      return !filterDate || slot.date === filterDate;
    });
  }, [slots, filterDate]);

  const activeCount = slots.filter(
    (slot) => slot.isActive
  ).length;

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 md:px-8">

      <div className="mx-auto max-w-7xl">

        {/* Header */}

        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">

          <div>
            <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">
              Availability Management
            </h1>

            <p className="mt-2 text-gray-500">
              Manage your working dates and available time slots.
            </p>
          </div>

          <button
            onClick={() => {
              setEditingSlot(null);
              setShowForm(true);
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-orange-700"
          >
            <Plus size={20} />
            Add Availability
          </button>

        </div>

        {/* Statistics */}

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">

          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-orange-100 p-3 text-orange-600">
                <CalendarDays />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Total Schedules
                </p>
                <h2 className="text-2xl font-bold">
                  {slots.length}
                </h2>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-100 p-3 text-green-600">
                <Clock />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Active Schedules
                </p>
                <h2 className="text-2xl font-bold">
                  {activeCount}
                </h2>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
                <CalendarDays />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Upcoming Schedules
                </p>
                <h2 className="text-2xl font-bold">
                  {slots.filter((slot) => {
                    return slot.date >= new Date().toLocaleDateString(
                      "en-CA",
                      { timeZone: "Asia/Colombo" }
                    );
                  }).length}
                </h2>
              </div>
            </div>
          </div>

        </div>

        {/* Schedule list */}

        <div className="rounded-2xl border bg-white p-5 md:p-7">

          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

            <div>
              <h2 className="text-xl font-bold text-gray-900">
                My Schedule
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                View and manage your available time periods.
              </p>
            </div>

            <div className="flex gap-2">

              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm outline-none focus:border-orange-500"
              />

              <button
                onClick={fetchAvailability}
                className="rounded-lg border p-2 text-gray-600 hover:bg-gray-50"
                title="Refresh"
              >
                <RefreshCw size={19} />
              </button>

            </div>
          </div>

          {error && (
            <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-gray-500">
              Loading your schedule...
            </div>
          ) : filteredSlots.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-200 py-16 text-center">

              <CalendarDays
                size={45}
                className="mx-auto mb-4 text-gray-300"
              />

              <h3 className="text-lg font-semibold text-gray-800">
                No availability found
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Add your available dates and working hours.
              </p>

              <button
                onClick={() => {
                  setEditingSlot(null);
                  setShowForm(true);
                }}
                className="mt-5 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
              >
                Add Your First Schedule
              </button>

            </div>
          ) : (

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

              {filteredSlots.map((slot) => (
                <AvailabilityCard
                  key={slot._id}
                  slot={slot}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))}

            </div>
          )}

        </div>

      </div>

      {/* Add / Edit Modal */}

      {showForm && (
        <AvailabilityForm
          initialData={editingSlot}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            setEditingSlot(null);
          }}
          loading={saving}
        />
      )}

    </div>
  );
}
