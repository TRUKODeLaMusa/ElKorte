import { NextResponse } from "next/server";

/**
 * GET /api/bcv
 * Consulta gratuita de la tasa oficial BCV (ve.dolarapi.com) con caché de 1 hora
 * y fallback seguro si no hay conexión.
 */
export async function GET() {
  try {
    const res = await fetch("https://ve.dolarapi.com/v1/dolares/oficial", {
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      promedio?: number;
      fechaActualizacion?: string;
      nombre?: string;
    };

    const rate = Number(data?.promedio);
    if (!rate || Number.isNaN(rate)) {
      throw new Error("Tasa inválida en respuesta");
    }

    return NextResponse.json({
      ok: true,
      source: "ve.dolarapi.com (BCV Oficial)",
      rate: Number(rate.toFixed(2)),
      updatedAt: data.fechaActualizacion || new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: "No se pudo consultar la tasa BCV en este momento. Puedes editarla manualmente.",
        detail: err instanceof Error ? err.message : "unknown",
      },
      { status: 502 }
    );
  }
}
