
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import {
  CalendarDays,
  Clock,
  CheckCircle2,
  CalendarX,
} from "lucide-react";

import { getProviderAvailability } from "@/services/provavailabilityService";

export default function CustomerAvailabilityPage() {
  // Get provider ID from URL query parameter
  const searchParams = useSearchParams();
  const providerId = searchParams.get("providerId");

  const [slots, setSlots] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch provider availability
  const fetchSlots = useCallback(async () => {
    if (!providerId) {
      setSlots([]);
      setSelectedDate("");
      setError("Provider ID is missing. Please select a provider first.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      console.log("Fetching availability for provider:", providerId);

      const result = await getProviderAvailability(providerId);

      console.log("Provider availability response:", result);

      const data = Array.isArray(result)
        ? result
        : Array.isArray(result?.data)
          ? result.data
          : [];

      setSlots(data);

      // Select first active available date
      const firstDate = data
        .filter((slot) => slot.isActive)
        .map((slot) =>
          typeof slot.date === "string"
            ? slot.date.slice(0, 10)
            : new Date(slot.date).toLocaleDateString("en-CA", {
                timeZone: "Asia/Colombo",
              })
        )
        .sort()[0];

      setSelectedDate(firstDate || "");

    } catch (err) {
      console.error("Customer availability error:", err);

      setSlots([]);
      setSelectedDate("");

      setError(
        err.message || "Unable to load provider availability."
      );

    } finally {
      setLoading(false);
    }
  }, [providerId]);

  // Load availability when provider ID changes
  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  // Get unique available dates
  const availableDates = useMemo(() => {
    return [
      ...new Set(
        slots
          .filter((slot) => slot.isActive)
          .map((slot) =>
            typeof slot.date === "string"
              ? slot.date.slice(0, 10)
              : new Date(slot.date).toLocaleDateString("en-CA", {
                  timeZone: "Asia/Colombo",
                })
          )
      ),
    ].sort();
  }, [slots]);

  // Get time slots for selected date
  const selectedSlots = useMemo(() => {
    return slots
      .filter((slot) => {
        const slotDate =
          typeof slot.date === "string"
            ? slot.date.slice(0, 10)
            : new Date(slot.date).toLocaleDateString("en-CA", {
                timeZone: "Asia/Colombo",
              });

        return slotDate === selectedDate && slot.isActive;
      })
      .sort((a, b) =>
        (a.startTime || a.start_time || "").localeCompare(
          b.startTime || b.start_time || ""
        )
      );
  }, [slots, selectedDate]);

  // Loading state
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-orange-500 border-t-transparent"></div>

          <p className="text-gray-500">
            Loading provider availability...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10 md:px-8">

      <div className="mx-auto max-w-5xl">

        {/* Header */}

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Provider Availability
          </h1>

          <p className="mt-2 text-gray-500">
            Select a date to view available working hours.
          </p>
        </div>

        {/* Error Message */}

        {error && (
          <div className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* No Availability */}

        {!error && availableDates.length === 0 ? (

          <div className="rounded-2xl border bg-white py-16 text-center">

            <CalendarX
              size={48}
              className="mx-auto mb-4 text-gray-300"
            />

            <h2 className="text-xl font-semibold text-gray-800">
              No Availability
            </h2>

            <p className="mt-2 text-gray-500">
              This provider has not added any available schedules yet.
            </p>

          </div>

        ) : !error ? (

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

            {/* Available Dates */}

            <div className="rounded-2xl border bg-white p-6">

              <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
                <CalendarDays className="text-orange-600" />
                Select Available Date
              </h2>

              <div className="space-y-3">

                {availableDates.map((date) => (

                  <button
                    key={date}
                    onClick={() => setSelectedDate(date)}
                    className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                      selectedDate === date
                        ? "border-orange-500 bg-orange-50"
                        : "border-gray-200 hover:border-orange-300"
                    }`}
                  >

                    <span className="font-medium text-gray-800">
                      {new Date(
                        `${date}T00:00:00`
                      ).toLocaleDateString("en-GB", {
                        weekday: "short",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>

                    <CheckCircle2
                      size={19}
                      className={
                        selectedDate === date
                          ? "text-orange-600"
                          : "text-green-500"
                      }
                    />

                  </button>

                ))}

              </div>

            </div>

            {/* Available Time Slots */}

            <div className="rounded-2xl border bg-white p-6">

              <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
                <Clock className="text-orange-600" />
                Available Time Slots
              </h2>

              {!selectedDate || selectedSlots.length === 0 ? (

                <p className="py-10 text-center text-gray-500">
                  No available time slots for this date.
                </p>

              ) : (

                <div className="space-y-3">

                  {selectedSlots.map((slot) => (

                    <div
                      key={slot._id}
                      className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-4"
                    >

                      <div>
                        <p className="font-semibold text-gray-800">
                          {slot.startTime || slot.start_time} – {slot.endTime || slot.end_time}
                        </p>

                        {slot.note && (
                          <p className="mt-1 text-xs text-gray-500">
                            {slot.note}
                          </p>
                        )}
                      </div>

                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                        Available
                      </span>

                    </div>

                  ))}

                </div>

              )}

              <p className="mt-6 text-xs text-gray-400">
                Availability is subject to confirmation when a booking is made.
              </p>

            </div>

          </div>

        ) : null}

      </div>

    </div>
  );
}
