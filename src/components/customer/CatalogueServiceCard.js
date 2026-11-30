import Link from "next/link";
import { MapPin, Star } from "lucide-react";

function formatPrice(price, unit) {
  if (price === null || price === undefined || price === "") return "Price on request";
  const amount = `LKR ${Number(price).toLocaleString("en-LK")}`;
  return unit ? `${amount} ${unit}` : amount;
}

export default function CatalogueServiceCard({ service }) {
  return (
    <article className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)] transition hover:border-[#FDBA74]">
      <div className="flex items-start justify-between gap-3">
        {service.categoryName ? (
          <span className="rounded-full bg-[#FFEDD5] px-3 py-1 text-xs font-semibold text-[#F97316]">
            {service.categoryName}
          </span>
        ) : (
          <span />
        )}
        {service.rating !== null && (
          <span className="flex items-center gap-1 text-sm font-semibold text-[#0F172A]">
            <Star className="h-4 w-4 fill-[#F97316] text-[#F97316]" aria-hidden="true" />
            {Number(service.rating).toFixed(1)}
          </span>
        )}
      </div>

      <h3 className="mt-4 text-lg font-bold text-[#0F172A]">{service.title}</h3>
      {service.providerName && (
        <p className="text-sm text-[#64748B]">by {service.providerName}</p>
      )}
      <p className="mt-2 line-clamp-2 flex-1 text-sm text-[#64748B]">{service.description}</p>

      {service.coverageAreas.length > 0 && (
        <p className="mt-3 flex items-center gap-1 text-xs text-[#64748B]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {service.coverageAreas.join(", ")}
        </p>
      )}

      <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
        <span className="text-sm font-bold text-[#0F172A]">
          {formatPrice(service.price, service.priceUnit)}
        </span>
        <Link
          href={`/services/${service.id}`}
          className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C]"
        >
          View details
        </Link>
      </div>
    </article>
  );
}