import { expect, test } from "@playwright/test";

test("diagnóstico local, persistência e controles da interface", async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: baseURL,
  });
  await page.goto(
    "/#access=" + encodeURIComponent(process.env.FLOWCHECK_TOKEN!),
  );
  await expect(
    page.getByRole("heading", { name: "Conexão online" }),
  ).toBeVisible();
  await expect(page.getByText("TEST", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Empresas/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Abrir dados" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Gravar amostra" }).click();
  await expect(page.getByText("Registro sintético armazenado")).toBeVisible();
  const sample = await page.locator(".probe code").innerText();
  await page.reload();
  await expect(page.locator(".probe code")).toHaveText(sample);
  await page.getByRole("button", { name: "Atualizar diagnóstico" }).click();
  await expect(page.locator(".probe code")).toHaveText(sample);
  await page
    .getByRole("button", { name: "Copiar informações técnicas" })
    .click();
  await expect(page.getByText("Informações técnicas copiadas.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied).lastProbe.id).toBe(sample);
  expect(copied).not.toContain(process.env.FLOWCHECK_TOKEN!);
  await page.getByRole("button", { name: /Ativar modo/ }).click();
  await page.getByRole("button", { name: "Recolher menu" }).click();
  await expect(
    page.getByRole("button", { name: "Expandir menu" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("proxy protege o diagnóstico contra requisições sem credencial local", async ({
  page,
  request,
}) => {
  const response = await request.get("/api/v1/diagnostics");
  expect(response.status()).toBe(403);
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Acesso local negado");
  await expect(
    page.getByRole("heading", { name: "Armazenamento local" }),
  ).toHaveCount(0);
});
