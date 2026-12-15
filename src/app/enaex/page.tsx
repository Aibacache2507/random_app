import React from "react";
import type { Metadata } from "next";
import { RandomEnaexClient } from "@/components/RandomEnaexClient";

export const metadata: Metadata = {
  title: {
    absolute: "Enaex | Selección Aleatoria - Control Alcohol y Drogas",
  },
  description:
    "Sistema de selección aleatoria individual para Control Alcohol y Drogas - Enaex.",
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
    title: "Enaex | Selección Aleatoria - Control Alcohol y Drogas",
    description:
      "Sistema de selección aleatoria individual sin repetición para Control Alcohol y Drogas.",
    type: "website",
    locale: "es_CL",
  },
};

export default function EnaexRandomPage() {
  return <RandomEnaexClient />;
}
