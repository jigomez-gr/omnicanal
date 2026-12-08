import { expect, test } from "../support/test";
import { signInThroughForm } from "../support/ui";
import { DEMO_USERS } from "../support/users";

test("[PROS-09][PROS-10][PROS-12] g · Buscar Clientes: sub-vistas, preferencias persistentes y acceso a la página de Promoción", async ({
  page,
}) => {
  await signInThroughForm(page, DEMO_USERS.owner);

  await page.goto("/promocion");
  await expect(page.getByRole("button", { name: /g · Buscar Clientes/i })).toBeVisible();

  // Entrar al apartado g · Buscar Clientes
  await page.getByRole("button", { name: /g · Buscar Clientes/i }).click();
  await expect(page.getByText(/Prospección, Seguimiento, Demo y Propuestas/i)).toBeVisible();

  // Comprobar los 3 modos de búsqueda (Salas, Artistas, Entidades)
  await expect(page.getByRole("button", { name: /Salas \/ Espacios \(Maps\)/i })).toBeVisible();
  await page.getByRole("button", { name: /Artistas Flamencos \(Web\)/i }).click();
  await expect(page.getByLabel("Disciplina")).toBeVisible();

  await page.getByRole("button", { name: /Instituciones \/ Festivales/i }).click();
  await expect(page.getByLabel("Categoría")).toBeVisible();

  await page.getByRole("button", { name: /Salas \/ Espacios \(Maps\)/i }).click();
  await expect(page.getByLabel("Tipo de sala o espacio")).toBeVisible();

  // Comprobar Preferencias de propuesta y su persistencia
  await page.getByRole("button", { name: /Preferencias propuesta/i }).click();
  await page.getByLabel("Implantación base").fill("950");
  await page.getByLabel("Cuota mensual base").fill("175");
  await page.getByRole("button", { name: /Guardar preferencias/i }).click();
  await expect(page.getByText(/Preferencias de propuesta guardadas/i)).toBeVisible();

  // Recargar y comprobar que persiste
  await page.reload();
  await page.getByRole("button", { name: /g · Buscar Clientes/i }).click();
  await page.getByRole("button", { name: /Preferencias propuesta/i }).click();
  await expect(page.getByLabel("Implantación base")).toHaveValue("950");
  await expect(page.getByLabel("Cuota mensual base")).toHaveValue("175");

  // Comprobar Lista de seguimiento y enlace de descarga Excel
  await page.getByRole("button", { name: /Lista de seguimiento/i }).click();
  const excelResp = await page.request.get("/api/prospeccion/excel");
  expect(excelResp.status()).toBe(200);
  expect(excelResp.headers()["content-type"]).toContain(
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
});
