import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getGroupByInviteTokenData } from "@/app/actions";
import { JoinGroupClient } from "@/components/JoinGroupClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ inviteToken: string }>;
}): Promise<Metadata> {
  const { inviteToken } = await params;
  const data = await getGroupByInviteTokenData(inviteToken);

  const title = data
    ? `🎄 Únete al Amigo Secreto de ${data.group.name}`
    : "🎄 Invitación a Amigo Secreto";

  const description = data
    ? `Inscríbete con tu nombre y anota tu lista de deseos para el sorteo de "${data.group.name}".`
    : "Inscríbete y anota tu lista de deseos para el sorteo de Amigo Secreto.";

  return {
    title,
    description,
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "es_CL",
    },
  };
}

export default async function JoinGroupPage({
  params,
}: {
  params: Promise<{ inviteToken: string }>;
}) {
  const { inviteToken } = await params;
  const data = await getGroupByInviteTokenData(inviteToken);

  if (!data) {
    return (
      <div className="rounded-3xl border-2 border-red-400/50 bg-red-950/90 p-7 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/20 text-3xl">
          🎄
        </div>
        <h1 className="font-display text-2xl font-bold text-white">
          Link de invitación no válido
        </h1>
        <p className="mt-2 text-sm text-amber-100/80">
          No encontramos ningún grupo asociado a este link de invitación. Pídele
          al organizador que te comparta el link actualizado.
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

  return <JoinGroupClient data={data} />;
}
