import { useState, useEffect } from "react";
import { toast } from "sonner";
import troquelesService from "../../services/troqueles.service";
import serviceLinesService from "../../services/service_lines.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, Loader2, Save, ChevronDown, ImagePlus } from "lucide-react";
import TroquelImages from "./TroquelImages";
import { formatTroquelCode } from "@/lib/troquel";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { es } from "date-fns/locale";

const sizeLabels = {
  SMALL: "Pequeño",
  MEDIUM: "Mediano",
  LARGE: "Grande",
  EXTRA_LARGE: "Extra grande",
  EXTERNAL: "Externo",
};

const sizeBadgeClass = {
  SMALL: "bg-blue-100 text-blue-800",
  MEDIUM: "bg-red-100 text-red-800",
  LARGE: "bg-green-100 text-green-800",
  EXTRA_LARGE: "bg-amber-100 text-amber-800",
  EXTERNAL: "bg-purple-100 text-purple-800",
};

// El código del troquel es SOLO numérico. El prefijo de tamaño (S/M/L/XL/E) y el
// sufijo (A/B/C/D) NO se escriben aquí: se eligen en sus selects y se arman al
// mostrar. Así se evita el error de teclear "S900" en vez de "900".
const sanitizeTroquelNumber = (value = "") => String(value).replace(/\D/g, "");

// Sufijo opcional para distinguir dos troqueles de un mismo producto (M93A/M93B).
const SUFFIX_OPTIONS = ["A", "B", "C", "D"];
const SUFFIX_NONE = "NONE"; // centinela para "Ninguno" (Radix no acepta value="")

// Fecha corta para el usuario: "05 Dic de 2026" (solo display; se guarda en ISO).
const formatShortDate = (date) => {
  if (!date) return "";
  const day = format(date, "dd", { locale: es });
  const month = format(date, "MMM", { locale: es }).replace(".", "");
  const capMonth = month.charAt(0).toUpperCase() + month.slice(1);
  const year = format(date, "yyyy", { locale: es });
  return `${day} ${capMonth} de ${year}`;
};

export default function TroquelFormModal({
  isOpen,
  onClose,
  onSuccess,
  troquelId,
}) {
  const isEditing = !!troquelId;

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [serviceLines, setServiceLines] = useState([]);
  const [form, setForm] = useState({
    code: "",
    suffix: "", // "" = Ninguno
    description: "",
    elaboration_date: new Date(),
    size: "SMALL",
    service_line_id: "",
    is_active: true,
  });

  useEffect(() => {
    if (isOpen && isEditing) fetchTroquel();
    if (!isOpen) resetForm();
  }, [isOpen, troquelId]);

  // Líneas de servicio activas (Offset / Cartón Microcorrugado...).
  useEffect(() => {
    if (!isOpen) return;
    serviceLinesService
      .getAll({ onlyActive: true })
      .then((res) => setServiceLines(res?.data || []))
      .catch(() => {});
  }, [isOpen]);

  const resetForm = () => {
    setForm({
      code: "",
      suffix: "",
      description: "",
      elaboration_date: new Date(),
      size: "SMALL",
      service_line_id: "",
      is_active: true,
    });
    setErrors({});
    setCalendarOpen(false);
  };

  const fetchTroquel = async () => {
    try {
      setFetching(true);
      const res = await troquelesService.getById(troquelId);
      const t = res.data;

      setForm({
        // Saneo a solo números: si una fila vieja tiene algo como "S900",
        // queda "900" y se corrige al guardar.
        code: sanitizeTroquelNumber(t.code || ""),
        suffix: t.suffix || "",
        description: t.description || "",
        elaboration_date: new Date(t.elaboration_date),
        size: t.size || "SMALL",
        service_line_id: t.service_line_id ? String(t.service_line_id) : "",
        is_active: t.is_active ?? true,
      });
    } catch {
      toast.error("Error al cargar el troquel");
      onClose();
    } finally {
      setFetching(false);
    }
  };

  const validate = () => {
    const newErrors = {};
    const normalizedCode = form.code.trim();

    if (!normalizedCode) newErrors.code = "El código es requerido";
    else if (!/^\d+$/.test(normalizedCode)) {
      newErrors.code = "El código debe ser solo números";
    }

    if (!form.elaboration_date)
      newErrors.elaboration_date = "La fecha es requerida";
    if (!form.size) newErrors.size = "Selecciona un tamaño";
    if (!form.service_line_id)
      newErrors.service_line_id = "Selecciona una línea de servicio";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setLoading(true);

      const payload = {
        code: form.code.trim(),
        suffix: form.suffix || null, // "" (Ninguno) → null
        description: form.description.trim() || null,
        elaboration_date: form.elaboration_date.toISOString(),
        size: form.size,
        service_line_id: Number(form.service_line_id),
        is_active: form.is_active,
      };

      let result;
      if (isEditing) {
        result = await troquelesService.update(troquelId, payload);
        toast.success("Troquel actualizado");
      } else {
        result = await troquelesService.create(payload);
        toast.success("Troquel creado");
      }

      onSuccess(result.data);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Error al guardar");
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

      <div className="relative mx-auto flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in">
        <div className="h-1.5 w-full bg-[#13529a]" />

        <div className="flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-bold text-[#13529a]">
              {isEditing ? "Editar Troquel" : "Nuevo Troquel"}
            </h2>
            <p className="text-xs text-gray-400">
              {isEditing
                ? "Modifica los datos del troquel"
                : "Completa los datos para crear un troquel"}
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="cursor-pointer text-gray-400 transition-colors hover:text-gray-600 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {fetching ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 size={28} className="animate-spin text-[#13529a]" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-5">
                <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-col gap-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Línea
                      </p>
                      <p className="mt-1 font-medium text-slate-900">
                        {serviceLines.find(
                          (l) => String(l.id) === form.service_line_id,
                        )?.name || "Sin línea"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Tamaño
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          sizeBadgeClass[form.size] ||
                          "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {sizeLabels[form.size] || form.size}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Código
                      </p>
                      <p className="mt-1 font-medium text-slate-900">
                        {formatTroquelCode({
                          code: form.code,
                          size: form.size,
                          suffix: form.suffix,
                        }) || "Sin código"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Fecha
                      </p>
                      <p className="mt-1 font-medium text-slate-900">
                        {form.elaboration_date
                          ? format(form.elaboration_date, "PPP", { locale: es })
                          : "Sin fecha"}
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
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none cursor-pointer ${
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

                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="w-full min-w-0 flex-1 space-y-1">
                    <Label className="text-xs">Línea de servicio</Label>
                    <Select
                      value={form.service_line_id}
                      onValueChange={(value) => {
                        setForm((prev) => ({
                          ...prev,
                          service_line_id: value,
                        }));
                        if (errors.service_line_id) {
                          setErrors((prev) => ({
                            ...prev,
                            service_line_id: "",
                          }));
                        }
                      }}
                    >
                      <SelectTrigger className="h-9 text-sm w-full">
                        <SelectValue placeholder="Selecciona línea">
                          {serviceLines.find(
                            (l) => String(l.id) === form.service_line_id,
                          )?.name || "Selecciona línea"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {serviceLines.map((line) => (
                          <SelectItem key={line.id} value={String(line.id)}>
                            {line.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.service_line_id && (
                      <p className="text-xs text-red-500">
                        {errors.service_line_id}
                      </p>
                    )}
                  </div>

                  <div className="w-full min-w-0 flex-1 space-y-1">
                    <Label className="text-xs">Tamaño</Label>
                    <Select
                      value={form.size}
                      onValueChange={(value) =>
                        setForm((prev) => ({ ...prev, size: value }))
                      }
                    >
                      <SelectTrigger className="h-9 text-sm w-full">
                        <SelectValue placeholder="Selecciona tamaño">
                          {sizeLabels[form.size] || form.size}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SMALL">Pequeño</SelectItem>
                        <SelectItem value="MEDIUM">Mediano</SelectItem>
                        <SelectItem value="LARGE">Grande</SelectItem>
                        <SelectItem value="EXTRA_LARGE">
                          Extra grande
                        </SelectItem>
                        <SelectItem value="EXTERNAL">Externo</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.size && (
                      <p className="text-xs text-red-500">{errors.size}</p>
                    )}
                  </div>

                  <div className="w-full shrink-0 space-y-1 sm:w-32 sm:flex-none">
                    <Label className="text-xs">Código del Troquel</Label>
                    <Input
                      name="code"
                      placeholder="Ej: 93"
                      inputMode="numeric"
                      maxLength={3}
                      value={form.code}
                      onChange={(e) => {
                        const nextCode = sanitizeTroquelNumber(e.target.value);
                        setForm((prev) => ({ ...prev, code: nextCode }));
                        if (errors.code) {
                          setErrors((prev) => ({ ...prev, code: "" }));
                        }
                      }}
                      pattern="[0-9]*"
                      className="h-9 w-full text-sm"
                    />
                    {errors.code && (
                      <p className="text-xs text-red-500">{errors.code}</p>
                    )}
                  </div>

                  <div className="w-full shrink-0 space-y-1 sm:w-24 sm:flex-none">
                    <Label className="text-xs">Sufijo</Label>
                    <Select
                      value={form.suffix || SUFFIX_NONE}
                      onValueChange={(value) =>
                        setForm((prev) => ({
                          ...prev,
                          suffix: value === SUFFIX_NONE ? "" : value,
                        }))
                      }
                    >
                      <SelectTrigger className="h-9 text-sm w-full">
                        <SelectValue placeholder="Ninguno">
                          {form.suffix || "Ninguno"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SUFFIX_NONE}>Ninguno</SelectItem>
                        {SUFFIX_OPTIONS.map((letter) => (
                          <SelectItem key={letter} value={letter}>
                            {letter}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-full min-w-0 flex-1 space-y-1">
                    <Label className="text-xs">Fecha de Elaboración</Label>
                    <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                      <PopoverTrigger className="w-full">
                        <div
                          className="flex h-9 w-full cursor-pointer items-center justify-between rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm hover:bg-accent hover:text-accent-foreground"
                          onClick={() => setCalendarOpen((prev) => !prev)}
                        >
                          <span>
                            {form.elaboration_date
                              ? formatShortDate(form.elaboration_date)
                              : "Selecciona fecha"}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </div>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={form.elaboration_date}
                          onSelect={(date) => {
                            setForm((prev) => ({
                              ...prev,
                              elaboration_date: date,
                            }));
                            setCalendarOpen(false);
                          }}
                          defaultMonth={form.elaboration_date}
                          locale={es}
                        />
                      </PopoverContent>
                    </Popover>
                    {errors.elaboration_date && (
                      <p className="text-xs text-red-500">
                        {errors.elaboration_date}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="w-full sm:w-1/2">
                <div className="space-y-1">
                  <Label className="text-xs">Descripción</Label>
                  <Input
                    name="description"
                    placeholder="Ej: Caja de hamburguesa"
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="h-9 w-full text-sm"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                {isEditing ? (
                  <TroquelImages troquelId={troquelId} />
                ) : (
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <ImagePlus size={16} />
                    <span>
                      Guarda el troquel primero para poder agregar imágenes de
                      referencia.
                    </span>
                  </div>
                )}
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
                      {isEditing ? "Actualizar" : "Crear Troquel"}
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
