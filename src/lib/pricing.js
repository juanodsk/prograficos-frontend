// Precios por cantidad de un producto (tabla product_prices): cada escalón es el
// precio UNITARIO a cobrar según la cantidad pedida.

const toTiers = (prices) =>
  (Array.isArray(prices) ? prices : [])
    .map((price) => ({
      quantity: Number(price?.quantity),
      unit_price: Number(price?.unit_price),
    }))
    .filter(
      (tier) =>
        Number.isFinite(tier.quantity) &&
        tier.quantity > 0 &&
        Number.isFinite(tier.unit_price) &&
        tier.unit_price > 0,
    )
    .sort((a, b) => a.quantity - b.quantity);

// Elige el escalón que aplica a una cantidad pedida:
//  - el escalón MÁS ALTO que no supere la cantidad (1500 con escalones 1000/2000
//    usa el de 1000);
//  - si piden menos que el escalón más bajo, usa el escalón más bajo;
//  - sin escalones o sin cantidad válida devuelve null (la remisión queda sin precio).
// Devuelve { quantity, unit_price } para poder mostrar de qué escalón salió.
export const resolveUnitPrice = (prices, quantity) => {
  const tiers = toTiers(prices);
  const requested = Number(quantity);

  if (tiers.length === 0 || !Number.isFinite(requested) || requested <= 0) {
    return null;
  }

  let match = tiers[0];
  for (const tier of tiers) {
    if (tier.quantity <= requested) match = tier;
    else break;
  }

  return match;
};

// Texto plano para exportar a CSV (sin comas): "500:900 | 1000:700".
export const pricesToExportText = (prices) =>
  toTiers(prices)
    .map((tier) => `${tier.quantity}:${tier.unit_price}`)
    .join(" | ");
