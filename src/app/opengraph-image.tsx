import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt = "Amigo Secreto Chile 🎁 - Organiza tu sorteo por WhatsApp";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #7f1d1d 0%, #991b1b 45%, #064e3b 100%)",
          color: "#fffbeb",
          padding: "50px",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        {/* Marco dorado festivo */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            border: "6px solid #f59e0b",
            borderRadius: "36px",
            background: "rgba(0, 0, 0, 0.25)",
            padding: "40px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 96,
              marginBottom: 12,
              display: "flex",
            }}
          >
            🎄🎁✨
          </div>

          <div
            style={{
              fontSize: 68,
              fontWeight: 900,
              color: "#fde68a",
              letterSpacing: "-1px",
              marginBottom: 16,
              display: "flex",
            }}
          >
            Amigo Secreto
          </div>

          <div
            style={{
              fontSize: 34,
              color: "#ffffff",
              maxWidth: "860px",
              lineHeight: 1.35,
              marginBottom: 32,
              display: "flex",
            }}
          >
            Descubre a quién te tocó regalar, revisa su lista de deseos y anota
            lo que te gustaría recibir.
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "#f59e0b",
              color: "#450a0a",
              padding: "14px 34px",
              borderRadius: "999px",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            🇨🇱 Gratis • Sin registro • Directo por WhatsApp
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
