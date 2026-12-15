import React from "react";
import type { Metadata } from "next";
import { RandomEnaexClient } from "@/components/RandomEnaexClient";

export const metadata: Metadata = {
  title: {
    absolute: "Random Enaex | Selección y Tómbola Aleatoria",
  },
  description:
    "Sorteador aleatorio, tómbola de seleccionados y generador de equipos para actividades y reuniones de Enaex.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
  openGraph: {
    title: "Random Enaex | Selección Aleatoria Oficial",
    description:
      "Tómbola aleatoria de seleccionados, orden de turnos y formación de equipos.",
    type: "website",
    locale: "es_CL",
  },
};

export default function EnaexRandomPage() {
  return <RandomEnaexClient />;
}
