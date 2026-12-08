import { NextResponse } from "next/server";
import { exportProspectLeadsExcel } from "@/data/prospeccion";
import { requireActor } from "@/server/session";

export async function GET() {
  try {
    const actor = await requireActor();
    const { buffer, filename } = await exportProspectLeadsExcel(actor);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const status = typeof err === "object" && err && "status" in err ? Number(err.status) : 500;
    return NextResponse.json({ error: "No se pudo exportar la lista." }, { status });
  }
}
