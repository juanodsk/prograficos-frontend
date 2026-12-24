import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import productsService from "../../services/products.service";
import troquelesService from "../../services/troqueles.service";
import thirdsService from "../../services/thirds.service";
import serviceLinesService from "@/services/service_lines.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTroquelLabel } from "@/lib/troquel";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  X,
  Loader2,
  Save,
  Check,
  ChevronsUpDown,
  Plus,
  Trash2,
  Package,
  DollarSign,
} from "lucide-react";

const formatThirdLabel = (third) => {
  if (!third) return "Tercero sin asignar";
  return third.company_name || third.name || `Tercero #${third.id}`;
};

// El precio (Decimal) puede llegar como "15000" o "15000.00": lo mostramos como
// entero de pesos (COP sin decimales) en el input.
const toPesoInput = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? String(n) : "";
};

// ── Precios por cantidad (escalones) ──
// Cada fila guarda solo dígitos; se muestran con separador de miles.
const onlyDigits = (value) => String(value ?? "").replace(/\D/g, "");
const formatMiles = (digits) =>
  onlyDigits(digits).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// `key` estable para React (las filas se agregan y quitan en cualquier orden).
let priceRowSeq = 0;
const newPriceRow = (quantity = "", unitPrice = "", focus = false) => ({
  key: ++priceRowSeq,
  quantity,
  unit_price: unitPrice,
  focus,
});

export default function ProductForm({
  isOpen,
  onClose,
  onSuccess,
  productId,
  defaultThirdId = null,
  defaultThirdPrefix = "",
  lockThird = false,
}) {
  const isEditing = Boolean(productId);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  const [troquelOpen, setTroquelOpen] = useState(false);
  // Pestaña activa del formulario: "general" (datos básicos) o "prices".
  const [activeTab, setActiveTab] = useState("general");
  const [errors, setErrors] = useState({});
  const [catalogs, setCatalogs] = useState({
    troqueles: [],
    thirds: [],
    serviceLines: [],
  });
  const [form, setForm] = useState({
    name: "",
    code: "",
    service_line_id: "",
    troquel_id: "",
    third_id: "",
    prices: [],
    is_active: true,
  });

  useEffect(() => {
    if (!isOpen) {
      resetForm();
      return;
    }

    loadCatalogs();

    if (isEditing) {
      fetchProduct();
    } else {
      // Al abrir para crear, inicializa el form tomando el tercero actual
      // (defaultThirdId ya está disponible cuando se abre desde ThirdView).
      resetForm();
    }
  }, [isOpen, productId]);

  const resetForm = () => {
    setForm({
      name: "",
      code: "",
      service_line_id: "",
      troquel_id: "",
      third_id: defaultThirdId ? String(defaultThirdId) : "",
      prices: [],
      is_active: true,
    });
    setErrors({});
    setActiveTab("general");
  };

  const loadCatalogs = async () => {
    try {
      setCatalogLoading(true);
      const [troquelesRes, thirdsRes, serviceLinesRes] = await Promise.all([
        troquelesService.getAll({ onlyActive: true, pageSize: 1000 }),
        lockThird
          ? Promise.resolve({ data: { thirds: [] } })
          : thirdsService.getAll({ onlyActive: true, pageSize: 1000 }),
        serviceLinesService.getAll({ onlyActive: true }),
      ]);

      setCatalogs({
        troqueles: troquelesRes?.data || [],
        thirds: thirdsRes?.data?.thirds || thirdsRes?.data || [],
        serviceLines: serviceLinesRes?.data || [],
      });
    } catch {
      toast.error("Error al cargar los catálogos");
      onClose();
    } finally {
      setCatalogLoading(false);
    }
  };

  const fetchProduct = async () => {
    try {
      setFetching(true);
      const response = await productsService.getById(productId);
      const product = response?.data?.product;

      setForm({
        name: product?.name || "",
        // El código guardado es prefijo + número; en el input solo va el número.
        code: (product?.code || "").match(/\d+$/)?.[0] || "",
        service_line_id: product?.service_line_id
          ? String(product.service_line_id)
          : "",
        troquel_id: product?.troquel_id ? String(product.troquel_id) : "",
        third_id: product?.third_id
          ? String(product.third_id)
          : defaultThirdId
            ? String(defaultThirdId)
            : "",
        prices: (product?.prices || []).map((price) =>
          newPriceRow(String(price.quantity), toPesoInput(price.unit_price)),
        ),
        is_active: product?.is_active ?? true,
      });
    } catch {
      toast.error("Error al cargar el producto");
      onClose();
    } finally {
      setFetching(false);
    }
  };

  const selectedTroquel = useMemo(
    () =>
      catalogs.troqueles.find(
        (troquel) => String(troquel.id) === form.troquel_id,
      ) || null,
    [catalogs.troqueles, form.troquel_id],
  );

  const selectedServiceLine = useMemo(
    () =>
      catalogs.serviceLines.find(
        (line) => String(line.id) === form.service_line_id,
      ) || null,
    [catalogs.serviceLines, form.service_line_id],
  );

  // El tercero debe pertenecer a la línea de servicio elegida.
  const filteredThirds = useMemo(() => {
    if (!form.service_line_id) return [];
    const lineId = Number(form.service_line_id);
    return catalogs.thirds.filter((third) =>
      (third.service_lines || []).some((line) => line.id === lineId),
    );
  }, [catalogs.thirds, form.service_line_id]);

  const selectedThird = useMemo(() => {
    if (defaultThirdId && String(defaultThirdId) === form.third_id) {
      return {
        id: defaultThirdId,
        name: "",
        company_name: "",
      };
    }

    return (
      catalogs.thirds.find((third) => String(third.id) === form.third_id) ||
      null
    );
  }, [catalogs.thirds, defaultThirdId, form.third_id]);

  // Prefijo del cliente seleccionado (bloqueado = viene por prop; si no, del tercero).
  const activePrefix =
    (lockThird ? defaultThirdPrefix : selectedThird?.prefix) || "";

  // Verifica en el backend que el código (prefijo + número) no exista ya.
  const checkCodeAvailability = async () => {
    const number = form.code.trim();
    if (!number || !activePrefix || !form.third_id) return;

    try {
      setCheckingCode(true);
      const res = await productsService.checkCode({
        third_id: Number(form.third_id),
        code: `${activePrefix}${number}`,
        excludeId: isEditing ? Number(productId) : undefined,
      });
      if (res?.data?.exists) {
        setErrors((prev) => ({
          ...prev,
          code: "El código del producto ya existe, debe ser único por cliente",
        }));
      }
    } catch {
      // Silencioso: la validación definitiva ocurre al guardar.
    } finally {
      setCheckingCode(false);
    }
  };

  const validate = () => {
    const nextErrors = {};

    if (!form.service_line_id) {
      nextErrors.service_line_id = "Selecciona una línea de servicio";
    }

    if (!form.troquel_id) {
      nextErrors.troquel_id = "Selecciona un troquel";
    }

    if (!form.third_id) {
      nextErrors.third_id = "Selecciona un tercero";
    }

    if (form.code.trim() && !activePrefix) {
      nextErrors.code = "El cliente no tiene prefijo para asignar un código";
    }

    // Escalones: una fila totalmente vacía se ignora; las demás deben tener
    // cantidad y precio válidos, y no repetir cantidad.
    const priceErrors = {};
    const seenQuantities = new Set();
    for (const row of form.prices) {
      const quantity = Number(onlyDigits(row.quantity));
      const unitPrice = Number(onlyDigits(row.unit_price));

      if (!quantity && !unitPrice) continue;

      if (!quantity) {
        priceErrors[row.key] = "Ingresa la cantidad";
      } else if (!unitPrice) {
        priceErrors[row.key] = "Ingresa el precio unitario";
      } else if (seenQuantities.has(quantity)) {
        priceErrors[row.key] = "Esa cantidad ya está en la lista";
      } else {
        seenQuantities.add(quantity);
      }
    }
    if (Object.keys(priceErrors).length > 0) nextErrors.prices = priceErrors;

    // Un producto ACTIVO necesita al menos un precio completo (lo exigen las
    // remisiones). Si hay filas con error ya se avisa en ellas, sin duplicar.
    const completePrices = form.prices.filter(
      (row) =>
        Number(onlyDigits(row.quantity)) > 0 &&
        Number(onlyDigits(row.unit_price)) > 0,
    ).length;
    if (form.is_active && completePrices === 0 && !nextErrors.prices) {
      nextErrors.prices_required =
        "Agrega al menos un precio por cantidad para un producto activo";
    }

    // Lleva al usuario a la pestaña donde está el error (General tiene
    // prioridad; solo va a Precios si ese es el único problema).
    const errorKeys = Object.keys(nextErrors);
    if (errorKeys.length > 0) {
      setActiveTab(
        errorKeys.every((key) => key === "prices" || key === "prices_required")
          ? "prices"
          : "general",
      );
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  // ── Filas de precios por cantidad ──
  // El aviso "falta al menos un precio" se quita en cuanto el usuario empieza a
  // agregar o escribir uno.
  const clearPricesRequired = () => {
    if (errors.prices_required) {
      setErrors((prev) => ({ ...prev, prices_required: undefined }));
    }
  };

  const addPriceRow = () => {
    clearPricesRequired();
    setForm((prev) => ({
      ...prev,
      prices: [...prev.prices, newPriceRow("", "", true)],
    }));
  };

  const updatePriceRow = (key, field, value) => {
    clearPricesRequired();
    setForm((prev) => ({
      ...prev,
      prices: prev.prices.map((row) =>
        row.key === key ? { ...row, [field]: onlyDigits(value) } : row,
      ),
    }));
    if (errors.prices?.[key]) {
      setErrors((prev) => {
        const { [key]: _removed, ...rest } = prev.prices;
        return { ...prev, prices: Object.keys(rest).length ? rest : undefined };
      });
    }
  };

  const removePriceRow = (key) => {
    setForm((prev) => ({
      ...prev,
      prices: prev.prices.filter((row) => row.key !== key),
    }));
    if (errors.prices?.[key]) {
      setErrors((prev) => {
        const { [key]: _removed, ...rest } = prev.prices;
        return { ...prev, prices: Object.keys(rest).length ? rest : undefined };
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) return;

    try {
      setLoading(true);
      const payload = {
        name: form.name.trim() || null,
        // Se guarda prefijo + número (ej: GRN1); null si no se digitó número.
        code: form.code.trim() ? `${activePrefix}${form.code.trim()}` : null,
        service_line_id: Number(form.service_line_id),
        troquel_id: Number(form.troquel_id),
        third_id: Number(form.third_id),
        // Solo filas completas (las vacías se descartan). En edición, [] borra
        // todos los escalones y la lista reemplaza a los anteriores.
        prices: form.prices
          .filter((row) => row.quantity && row.unit_price)
          .map((row) => ({
            quantity: Number(row.quantity),
            unit_price: Number(row.unit_price),
          })),
        is_active: form.is_active,
      };

      const result = isEditing
        ? await productsService.update(productId, payload)
        : await productsService.create(payload);

      toast.success(isEditing ? "Producto actualizado" : "Producto creado");
      onSuccess(result?.data?.product || payload);
      onClose();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Error al guardar el producto",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 cursor-pointer bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      />

      <div className="relative mx-auto flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in">
        <div className="h-1.5 w-full bg-[#13529a]" />

        <div className="flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-bold text-[#13529a]">
              {isEditing ? "Editar Producto" : "Nuevo Producto"}
            </h2>
            <p className="text-xs text-gray-400">
              {isEditing
                ? "Actualiza la relación entre troquel y tercero"
                : "Crea una nueva relación entre troquel y tercero"}
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="text-gray-400 transition-colors hover:text-gray-600 disabled:opacity-50"
          >
            <X size={20} className="cursor-pointer" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {fetching || catalogLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 size={28} className="animate-spin text-[#13529a]" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
                <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Resumen del vínculo
                  </h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Cliente
                      </p>
                      <p className="mt-1 font-medium text-slate-900">
                        {lockThird
                          ? "Cliente actual"
                          : selectedThird
                            ? formatThirdLabel(selectedThird)
                            : "Sin seleccionar"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Troquel
                      </p>
                      <p className="mt-1 font-medium text-slate-900">
                        {selectedTroquel
                          ? formatTroquelLabel(selectedTroquel)
                          : "Sin seleccionar"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Estado
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              is_active: !prev.is_active,
                            }))
                          }
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                            form.is_active ? "bg-[#13529a]" : "bg-gray-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                              form.is_active ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                        <span className="text-sm text-gray-700">
                          {form.is_active ? "Activo" : "Inactivo"}
                        </span>
                      </div>
                    </div>
                  </div>
                </aside>

                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="w-full">
                    <TabsTrigger value="general">
                      <Package />
                      General
                    </TabsTrigger>
                    <TabsTrigger value="prices">
                      <DollarSign />
                      Precios
                      {form.prices.filter((row) => row.quantity && row.unit_price)
                        .length > 0 &&
                        ` (${form.prices.filter((row) => row.quantity && row.unit_price).length})`}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="general" className="pt-2">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>
                      Línea <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      value={form.service_line_id}
                      onValueChange={(value) => {
                        setForm((prev) => ({
                          ...prev,
                          service_line_id: value,
                          // Al cambiar de línea se reinicia el tercero: debe
                          // pertenecer a la línea elegida.
                          ...(lockThird ? {} : { third_id: "" }),
                        }));
                        setErrors((prev) => ({
                          ...prev,
                          service_line_id: "",
                          third_id: "",
                        }));
                      }}
                    >
                      <SelectTrigger className="h-9 w-full text-sm">
                        <SelectValue placeholder="Selecciona una línea">
                          {selectedServiceLine
                            ? selectedServiceLine.name
                            : null}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Líneas de servicio</SelectLabel>
                          {catalogs.serviceLines.map((line) => (
                            <SelectItem key={line.id} value={String(line.id)}>
                              {line.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    {errors.service_line_id && (
                      <p className="text-xs text-red-500">
                        {errors.service_line_id}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>
                      Tercero <span className="text-red-500">*</span>
                    </Label>
                    {lockThird ? (
                      <div className="rounded-lg border bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
                        Este producto quedará asociado al cliente actual.
                      </div>
                    ) : (
                      <Combobox
                        items={filteredThirds}
                        itemToStringValue={(third) => formatThirdLabel(third)}
                        value={selectedThird ?? null}
                        disabled={!form.service_line_id}
                        onValueChange={(third) => {
                          if (third) {
                            setForm((prev) => ({
                              ...prev,
                              third_id: String(third.id),
                            }));
                          } else {
                            setForm((prev) => ({ ...prev, third_id: "" }));
                          }
                          if (errors.third_id) {
                            setErrors((prev) => ({ ...prev, third_id: "" }));
                          }
                        }}
                      >
                        <ComboboxInput
                          placeholder={
                            form.service_line_id
                              ? "Buscar tercero..."
                              : "Primero selecciona una línea"
                          }
                          showClear
                        />
                        <ComboboxContent>
                          <ComboboxEmpty>
                            No hay terceros en esta línea.
                          </ComboboxEmpty>
                          <ComboboxList>
                            {(third) => (
                              <ComboboxItem
                                key={third.id}
                                value={formatThirdLabel(third)}
                              >
                                {formatThirdLabel(third)}
                              </ComboboxItem>
                            )}
                          </ComboboxList>
                        </ComboboxContent>
                      </Combobox>
                    )}
                    {errors.third_id && (
                      <p className="text-xs text-red-500">{errors.third_id}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start md:col-span-2">
                    <div className="space-y-2 sm:w-40">
                      <Label>Código (opcional)</Label>
                      <div className="flex items-center">
                        <span className="flex h-9 items-center justify-center rounded-l-md border border-r-0 border-slate-300 bg-slate-100 px-2.5 text-sm font-semibold text-slate-700">
                          {activePrefix || "—"}
                        </span>
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={2}
                          placeholder="N°"
                          value={form.code}
                          disabled={!activePrefix}
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 2);
                            setForm((prev) => ({ ...prev, code: digits }));
                            if (errors.code) {
                              setErrors((prev) => ({ ...prev, code: "" }));
                            }
                          }}
                          onBlur={checkCodeAvailability}
                          className="h-9 w-full rounded-l-none border-slate-300 text-sm"
                        />
                      </div>
                      {!activePrefix ? (
                        <p className="text-[11px] text-slate-400">
                          El cliente no tiene prefijo.
                        </p>
                      ) : (
                        form.code.trim() && (
                          <p className="text-[11px] text-slate-500">
                            Se guardará{" "}
                            <span className="font-semibold">
                              {activePrefix}
                              {form.code.trim()}
                            </span>
                            {checkingCode ? " · verificando..." : ""}
                          </p>
                        )
                      )}
                      {errors.code && (
                        <p className="text-xs text-red-500">{errors.code}</p>
                      )}
                    </div>

                    <div className="flex-1 space-y-2">
                      <Label>Nombre del producto</Label>
                      <Input
                        value={form.name}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, name: e.target.value }))
                        }
                        placeholder="Ej: Caja plegadiza 12oz"
                        className="h-9"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Troquel</Label>
                    <Popover open={troquelOpen} onOpenChange={setTroquelOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          role="combobox"
                          aria-expanded={troquelOpen}
                          className="sm:w-40 flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <span
                            className={cn(
                              "truncate",
                              !selectedTroquel && "text-muted-foreground",
                            )}
                          >
                            {selectedTroquel
                              ? formatTroquelLabel(selectedTroquel)
                              : "Buscar..."}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            {selectedTroquel && (
                              <span
                                role="button"
                                tabIndex={-1}
                                aria-label="Quitar troquel"
                                className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setForm((prev) => ({
                                    ...prev,
                                    troquel_id: "",
                                  }));
                                }}
                              >
                                <X className="size-3.5" />
                              </span>
                            )}
                            <ChevronsUpDown className="size-4 opacity-50" />
                          </span>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="start"
                        className="w-[var(--radix-popover-trigger-width)] p-0"
                      >
                        <Command
                          filter={(value, search) =>
                            value.toLowerCase().includes(search.toLowerCase())
                              ? 1
                              : 0
                          }
                        >
                          <CommandInput placeholder="Buscar troquel..." />
                          <CommandList>
                            <CommandEmpty>
                              No se encontró ningún troquel.
                            </CommandEmpty>
                            <CommandGroup>
                              {catalogs.troqueles.map((troquel) => (
                                <CommandItem
                                  key={troquel.id}
                                  value={formatTroquelLabel(troquel)}
                                  onSelect={() => {
                                    setForm((prev) => ({
                                      ...prev,
                                      troquel_id: String(troquel.id),
                                    }));
                                    if (errors.troquel_id) {
                                      setErrors((prev) => ({
                                        ...prev,
                                        troquel_id: "",
                                      }));
                                    }
                                    setTroquelOpen(false);
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "size-4",
                                      selectedTroquel?.id === troquel.id
                                        ? "opacity-100"
                                        : "opacity-0",
                                    )}
                                  />
                                  {formatTroquelLabel(troquel)}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {errors.troquel_id && (
                      <p className="text-xs text-red-500">
                        {errors.troquel_id}
                      </p>
                    )}
                  </div>
                </div>
                  </TabsContent>

                  <TabsContent value="prices" className="pt-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label>
                        Precios por cantidad{" "}
                        {form.is_active && (
                          <span className="text-red-500">*</span>
                        )}
                      </Label>
                      <Button
                        type="button"
                        size="sm"
                        onClick={addPriceRow}
                        className="h-8 cursor-pointer gap-1 bg-[#13529a] text-xs text-white hover:bg-[#0f3f7a]"
                      >
                        <Plus size={14} /> Agregar precio
                      </Button>
                    </div>

                    {form.prices.length === 0 ? (
                      <p
                        className={cn(
                          "rounded-md border border-dashed px-3 py-3 text-center text-xs",
                          form.is_active && errors.prices_required
                            ? "border-red-400 text-red-600"
                            : "border-slate-300 text-slate-500",
                        )}
                      >
                        Sin precios. Agrega uno por cada cantidad (ej. 500, 1.000,
                        2.000) con su precio unitario.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-[1fr_1fr_2.25rem] gap-2 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          <span>Cantidad</span>
                          <span>Precio unitario</span>
                          <span />
                        </div>

                        {form.prices.map((row) => (
                          <div key={row.key} className="space-y-1">
                            <div className="grid grid-cols-[1fr_1fr_2.25rem] items-center gap-2">
                              <div className="relative">
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="Ej: 1.000"
                                  aria-label="Cantidad"
                                  autoFocus={row.focus}
                                  value={formatMiles(row.quantity)}
                                  onChange={(e) =>
                                    updatePriceRow(
                                      row.key,
                                      "quantity",
                                      e.target.value,
                                    )
                                  }
                                  className={cn(
                                    "h-9 pr-10 text-sm",
                                    errors.prices?.[row.key] &&
                                      "border-red-400",
                                  )}
                                />
                                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                  und
                                </span>
                              </div>

                              <div className="flex items-center">
                                <span className="flex h-9 min-w-8 items-center justify-center rounded-l-md border border-r-0 border-slate-300 bg-slate-100 px-2 text-sm font-semibold text-slate-700">
                                  $
                                </span>
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="Ej: 700"
                                  aria-label="Precio unitario"
                                  value={formatMiles(row.unit_price)}
                                  onChange={(e) =>
                                    updatePriceRow(
                                      row.key,
                                      "unit_price",
                                      e.target.value,
                                    )
                                  }
                                  className={cn(
                                    "h-9 rounded-l-none border-slate-300 text-sm",
                                    errors.prices?.[row.key] &&
                                      "border-red-400",
                                  )}
                                />
                              </div>

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Quitar precio"
                                title="Quitar precio"
                                onClick={() => removePriceRow(row.key)}
                                className="size-9 cursor-pointer text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 size={16} />
                              </Button>
                            </div>

                            {errors.prices?.[row.key] && (
                              <p className="text-xs text-red-500">
                                {errors.prices[row.key]}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {form.is_active && errors.prices_required && (
                      <p className="text-xs text-red-500">
                        {errors.prices_required}
                      </p>
                    )}

                    <p className="text-[11px] text-slate-500">
                      Precio por unidad según la cantidad pedida. Si piden una
                      cantidad intermedia, se aplica el margen inferior.
                      {form.is_active
                        ? " Un producto activo necesita al menos un precio."
                        : " Un producto inactivo puede quedar sin precios."}
                    </p>
                  </div>
                  </TabsContent>
                </Tabs>
              </div>

              <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  disabled={loading}
                  className="h-9 flex-1 cursor-pointer text-sm"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-9 flex-1 cursor-pointer bg-[#13529a] text-sm text-white hover:bg-[#0f3f7a]"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="mr-2 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save size={14} className="mr-2" />
                      {isEditing ? "Actualizar Producto" : "Crear Producto"}
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      <style>{`
        @keyframes animateIn {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        .animate-in { animation: animateIn 0.18s ease-out forwards; }
      `}</style>
    </div>
  );
}
