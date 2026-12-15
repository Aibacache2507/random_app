import React from "react";
import type { Metadata } from "next";
import { RandomEnaexClient } from "@/components/RandomEnaexClient";

export const metadata: Metadata = {
  title: {
    absolute: "Random Enaex | Sorteador y Tómbola Aleatoria",
  },
  description:
    "Sorteador aleatorio, tómbola de ganadores y generador de equipos para actividades y eventos de Enaex.",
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
    title: "Random Enaex | Sorteador y Tómbola Oficial",
    description:
      "Tómbola aleatoria de ganadores, orden de turnos y formación de equipos.",
    type: "website",
    locale: "es_CL",
  },
};

export default function EnaexRandomPage() {
  return <RandomEnaexClient />;
}
