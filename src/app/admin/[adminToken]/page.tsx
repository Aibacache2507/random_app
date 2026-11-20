import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAdminDashboardData } from "@/app/actions";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel de Administrador | Amigo Secreto",
  description:
    "Administra los participantes, realiza el sorteo y envía los links por WhatsApp.",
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

export default async function AdminPage({
  params,
}: {
  params: Promise<{ adminToken: string }>;
}) {
  const { adminToken } = await params;
  const data = await getAdminDashboardData(adminToken);

  if (!data) {
    return (
      <div className="rounded-3xl border-2 border-red-400/50 bg-red-950/90 p-7 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/20 text-3xl">
          🔒
        </div>
        <h1 className="font-display text-2xl font-bold text-white">
          Link de administrador no válido
        </h1>
        <p className="mt-2 text-sm text-amber-100/80">
          No encontramos ningún grupo asociado a este link secreto. Verifica que
          hayas copiado la dirección completa.
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-2xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-red-950 shadow-lg"
        >
          Ir al inicio
        </Link>
      </div>
    );
  }

  return <AdminDashboardClient initialData={data} />;
}
