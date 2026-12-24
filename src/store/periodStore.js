import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// "Vigencia" = año por el que se filtran las órdenes (por su fecha de creación).
// Se persiste para mantener la elección durante toda la sesión y entre recargas.
// El backend igual fuerza el año actual a quien no tenga `orders:change-period`.
const currentYear = new Date().getFullYear();

export const usePeriodStore = create(
  persist(
    (set) => ({
      year: currentYear,
      setYear: (year) => set({ year: Number(year) || currentYear }),
    }),
    {
      name: "prograficos-period",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
