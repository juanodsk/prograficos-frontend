import { formatCOP } from "@/lib/currency";

const formatQuantity = (value) =>
  new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(
    Number(value),
  );

// Lista compacta de los precios por cantidad de un producto:
//   500 und  $900
//   1.000 und  $700
// Se usa en las listas (productos y terceros). Sin escalones muestra "Sin precio".
export default function PriceTiers({ prices }) {
  const tiers = Array.isArray(prices) ? prices : [];

  if (tiers.length === 0) {
    return <span className="text-sm text-gray-500">Sin precio</span>;
  }

  return (
    <div className="space-y-0.5 text-xs">
      {tiers.map((tier) => (
        <div
          key={tier.id ?? tier.quantity}
          className="flex items-baseline gap-2 whitespace-nowrap"
        >
          <span className="w-16 text-right text-slate-500">
            {formatQuantity(tier.quantity)} und
          </span>
          <span className="font-semibold text-blue-900">
            {formatCOP(tier.unit_price)}
          </span>
        </div>
      ))}
    </div>
  );
}
