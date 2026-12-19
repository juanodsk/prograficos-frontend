import { useState, useEffect } from "react";
import { toast } from "sonner";
import troquelesService from "../../services/troqueles.service";
import DataTable from "../../components/data-table/DataTable";
import { X, Loader2 } from "lucide-react";

// Modal informativo: lista los productos asociados a un troquel. Se consulta al
// abrir (lazy). Muestra activos e inactivos. Sin buscador (pocos registros).
export default function TroquelProductsModal({ open, troquelId, code, onClose }) {
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    if (!open || !troquelId) {
      setProducts([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await troquelesService.getProducts(troquelId);
        if (!cancelled) setProducts(res?.data || []);
      } catch {
        if (!cancelled) {
          toast.error("Error al cargar los productos asociados");
          setProducts([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, troquelId]);

  if (!open) return null;

  const columns = [
    { key: "id", label: "ID" },
    {
      key: "code",
      label: "Código",
      render: (row) =>
        row.code ? (
          <span className="font-bold text-[#13529a]">{row.code}</span>
        ) : (
          <span className="italic text-gray-500">—</span>
        ),
    },
    {
      key: "name",
      label: "Nombre",
      render: (row) => row.name || <span className="italic text-gray-500">—</span>,
    },
    {
      key: "third",
      label: "Cliente",
      render: (row) =>
        row.third?.company_name || row.third?.name || (
          <span className="italic text-gray-500">—</span>
        ),
    },
    {
      key: "is_active",
      label: "Estado",
      render: (row) => (
        <span
          className={`rounded-full px-2 py-1 text-xs font-semibold ${
            row.is_active
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {row.is_active ? "Activo" : "Inactivo"}
        </span>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 cursor-pointer bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative mx-auto flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in">
        <div className="h-1.5 w-full bg-[#13529a]" />

        <div className="flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-bold text-[#13529a]">
              Productos asociados
            </h2>
            <p className="text-xs text-gray-400">
              Troquel {code || ""} · {products.length}{" "}
              {products.length === 1 ? "producto" : "productos"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer text-gray-400 transition-colors hover:text-gray-600"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 size={28} className="animate-spin text-[#13529a]" />
            </div>
          ) : (
            <DataTable
              data={products}
              columns={columns}
              showSearch={false}
              showExport={false}
              itemLabel="productos"
            />
          )}
        </div>
      </div>
    </div>
  );
}
