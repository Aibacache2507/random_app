import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getParticipantViewData } from "@/app/actions";
import { ParticipantViewClient } from "@/components/ParticipantViewClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const data = await getParticipantViewData(token);

  const title = data
    ? `🎁 Hola ${data.participant.name} | Amigo Secreto de ${data.group.name}`
    : "🎁 Tu Amigo Secreto | Invitación Personal";

  const description = data
    ? `Entra a tu link secreto del grupo "${data.group.name}" para descubrir a quién te tocó regalar y completar tu lista de deseos.`
    : "Descubre a quién te tocó regalar y anota tu lista de deseos.";

  return {
    title,
    description,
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
      title,
      description,
      type: "website",
      locale: "es_CL",
    },
  };
}

export default async function ParticipantPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await getParticipantViewData(token);

  if (!data) {
    return (
      <div className="rounded-3xl border-2 border-red-400/50 bg-red-950/90 p-7 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/20 text-3xl">
          🎁
        </div>
        <h1 className="font-display text-2xl font-bold text-white">
          Link de participante no encontrado
        </h1>
        <p className="mt-2 text-sm text-amber-100/80">
          Este link personal no existe o fue eliminado por el organizador del
          grupo. Pídele al organizador que te reenvíe tu link por WhatsApp.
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

  return <ParticipantViewClient data={data} />;
}
