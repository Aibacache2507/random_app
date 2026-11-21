import React from "react";
import type { Metadata } from "next";
import { SuperAdminClient } from "@/components/SuperAdminClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Super Admin | Amigo Secreto",
  description: "Panel de estadísticas globales y administración de grupos.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function SuperAdminPage() {
  return <SuperAdminClient />;
}
