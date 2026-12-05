const sizePrefixMap = {
  SMALL: "S",
  MEDIUM: "M",
  LARGE: "L",
  EXTRA_LARGE: "XL",
  EXTERNAL: "E",
};

export const formatTroquelCode = (troquel) => {
  if (!troquel) return "";

  const rawCode = String(
    troquel.code ?? troquel.name ?? troquel.troquel_code ?? "",
  ).trim();

  if (!rawCode) return "";

  const prefix = sizePrefixMap[troquel.size] || "";
  const suffix = String(troquel.suffix ?? "")
    .trim()
    .toUpperCase();

  // Base = prefijo de tamaño + código (sin duplicar el prefijo si ya viniera).
  const base =
    prefix && !rawCode.toUpperCase().startsWith(prefix)
      ? `${prefix}${rawCode}`
      : rawCode;

  // El sufijo (A/B/C/D) va al final: M + 93 + A = "M93A".
  return suffix ? `${base}${suffix}` : base;
};

export const formatTroquelLabel = (
  troquel,
  fallback = "Troquel sin código",
) => {
  if (!troquel) return fallback;
  return formatTroquelCode(troquel) || `Troquel #${troquel.id}`;
};
