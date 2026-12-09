
// "use client";

// import { useCallback, useEffect, useMemo, useState } from "react";
// import { useParams } from "next/navigation";

// import {
//   CalendarDays,
//   Clock,
//   CheckCircle2,
//   CalendarX,
//   RefreshCw,
// } from "lucide-react";

// import { getProviderAvailability } from "@/services/scheduleService";

// // Format date as YYYY-MM-DD
// const formatDate = (date) => {
//   if (!date) return "";

//   if (typeof date === "string") {
//     return date.slice(0, 10);
//   }

//   return new Date(date).toLocaleDateString("en-CA", {
//     timeZone: "Asia/Colombo",
//   });
// };

// // Display date nicely
// const displayDate = (date) => {
//   return new Date(`${date}T00:00:00`).toLocaleDateString(
//     "en-GB",
//     {
//       weekday: "short",
//       day: "numeric",
//       month: "long",
//       year: "numeric",
//     }
//   );
// };

// export default function CustomerAvailabilityPage() {
//   const params = useParams();

//   const providerId = params?.providerId;

//   const [slots, setSlots] = useState([]);
//   const [selectedDate, setSelectedDate] = useState("");
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   // Fetch provider availability
//   const fetchSlots = useCallback(async () => {
//     if (!providerId) {
//       setSlots([]);
//       setSelectedDate("");
//       setError("Provider ID is missing. Please select a provider.");
//       setLoading(false);
//       return;
//     }

//     try {
//       setLoading(true);
//       setError("");

//       console.log("Fetching provider:", providerId);

//       const result = await getProviderAvailability(providerId);

//       console.log("Full API response:", result);

//       // Backend response:
//       // { success: true, count: 1, data: [...] }

//       const records = Array.isArray(result)
//         ? result
//         : Array.isArray(result?.data)
//           ? result.data
//           : Array.isArray(result?.data?.data)
//             ? result.data.data
//             : [];

//       console.log("Availability records:", records);

//       // Show active availability records
//       const activeRecords = records.filter(
//         (slot) => slot.isActive !== false
//       );

//       setSlots(activeRecords);

//       // Get available dates
//       const dates = [
//         ...new Set(
//           activeRecords
//             .map((slot) => formatDate(slot.date))
//             .filter(Boolean)
//         ),
//       ].sort();

//       console.log("Available dates:", dates);

//       // Select first available date
//       setSelectedDate(dates[0] || "");

//     } catch (err) {
//       console.error("Availability error:", err);

//       setSlots([]);
//       setSelectedDate("");

//       setError(
//         err.message || "Unable to load provider availability."
//       );

//     } finally {
//       setLoading(false);
//     }
//   }, [providerId]);

//   // Load data when provider ID changes
//   useEffect(() => {
//     fetchSlots();
//   }, [fetchSlots]);

//   // Get unique available dates
//   const availableDates = useMemo(() => {
//     return [
//       ...new Set(
//         slots
//           .map((slot) => formatDate(slot.date))
//           .filter(Boolean)
//       ),
//     ].sort();
//   }, [slots]);

//   // Get time slots for selected date
//   const selectedSlots = useMemo(() => {
//     return slots
//       .filter((slot) => {
//         return formatDate(slot.date) === selectedDate;
//       })
//       .sort((a, b) => {
//         const timeA = a.startTime || a.start_time || "";
//         const timeB = b.startTime || b.start_time || "";

//         return timeA.localeCompare(timeB);
//       });
//   }, [slots, selectedDate]);

//   // Loading screen
//   if (loading) {
//     return (
//       <div className="flex min-h-screen items-center justify-center bg-gray-50">
//         <div className="text-center">
//           <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />

//           <p className="text-gray-500">
//             Loading provider availability...
//           </p>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-gray-50 px-4 py-10 md:px-8">

//       <div className="mx-auto max-w-5xl">

//         {/* Header */}
//         <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

//           <div>
//             <h1 className="text-3xl font-bold text-gray-900">
//               Provider Availability
//             </h1>

//             <p className="mt-2 text-gray-500">
//               Select a date to view available working hours.
//             </p>
//           </div>

//           <button
//             onClick={fetchSlots}
//             disabled={loading}
//             className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-orange-400 hover:text-orange-600"
//           >
//             <RefreshCw size={16} />
//             Refresh
//           </button>

//         </div>

//         {/* Error Message */}
//         {error && (
//           <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
//             {error}
//           </div>
//         )}

//         {/* No Availability */}
//         {!error && availableDates.length === 0 && (

//           <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center">

//             <CalendarX
//               size={52}
//               className="mx-auto mb-4 text-gray-300"
//             />

//             <h2 className="text-xl font-semibold text-gray-800">
//               No Availability
//             </h2>

//             <p className="mt-2 text-gray-500">
//               This provider has not added any available schedules yet.
//             </p>

//           </div>

//         )}

//         {/* Availability Content */}
//         {!error && availableDates.length > 0 && (

//           <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

//             {/* Available Dates */}
//             <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">

//               <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-gray-900">

//                 <CalendarDays className="text-orange-600" />

//                 Select Available Date

//               </h2>

//               <div className="space-y-3">

//                 {availableDates.map((date) => (

//                   <button
//                     key={date}
//                     onClick={() => setSelectedDate(date)}
//                     className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
//                       selectedDate === date
//                         ? "border-orange-500 bg-orange-50"
//                         : "border-gray-200 hover:border-orange-300 hover:bg-orange-50/50"
//                     }`}
//                   >

//                     <span className="font-medium text-gray-800">
//                       {displayDate(date)}
//                     </span>

//                     <CheckCircle2
//                       size={20}
//                       className={
//                         selectedDate === date
//                           ? "text-orange-600"
//                           : "text-green-500"
//                       }
//                     />

//                   </button>

//                 ))}

//               </div>

//             </div>

//             {/* Available Time Slots */}
//             <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">

//               <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-gray-900">

//                 <Clock className="text-orange-600" />

//                 Available Time Slots

//               </h2>

//               {selectedSlots.length === 0 ? (

//                 <div className="py-10 text-center">

//                   <Clock
//                     size={40}
//                     className="mx-auto mb-3 text-gray-300"
//                   />

//                   <p className="text-gray-500">
//                     No available time slots for this date.
//                   </p>

//                 </div>

//               ) : (

//                 <div className="space-y-3">

//                   {selectedSlots.map((slot, index) => (

//                     <div
//                       key={slot._id || index}
//                       className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4"
//                     >

//                       <div>

//                         <p className="font-semibold text-gray-800">
//                           {slot.startTime || slot.start_time}
//                           {" – "}
//                           {slot.endTime || slot.end_time}
//                         </p>

//                         {slot.note && (

//                           <p className="mt-1 text-xs text-gray-500">
//                             {slot.note}
//                           </p>

//                         )}

//                       </div>

//                       <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
//                         Available
//                       </span>

//                     </div>

//                   ))}

//                 </div>

//               )}

//               <p className="mt-6 text-xs text-gray-400">
//                 Availability is subject to confirmation when a booking is made.
//               </p>

//             </div>

//           </div>

//         )}

//       </div>

//     </div>
//   );
// }
