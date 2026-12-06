import { expect, test } from "@playwright/test";

test("diagnóstico local, persistência e controles da interface", async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: baseURL,
  });
  const password = crypto.randomUUID();
  await page.goto(
    "/#access=" + encodeURIComponent(process.env.FLOWCHECK_TOKEN!),
  );
  await page.getByLabel("Usuário").fill("gestor.teste");
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Criar superadministrador" }).click();
  await page.getByRole("button", { name: "Entrar" }).waitFor();
  await page.getByLabel("Usuário").fill("gestor.teste");
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Usuários", exact: true }).click();
  await page.getByRole("button", { name: "Novo usuário" }).click();
  await page.getByLabel("Nome completo").fill("Pessoa Teste");
  await page.getByLabel("E-mail").fill("teste@example.invalid");
  await page.getByRole("button", { name: "Acesso", exact: true }).click();
  await page.getByLabel("Nome de usuário").fill("pessoa");
  const pass = crypto.randomUUID().slice(0, 3) + "A7!";
  await page.getByLabel("Senha inicial").fill(pass);
  await page.getByLabel("Confirmação da senha").fill(pass);
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Pessoa Teste")).toBeVisible();
  await page.getByRole("button", { name: "Diagnóstico", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Conexão online" }),
  ).toBeVisible();
  await expect(page.getByText("TEST", { exact: true })).toBeVisible();

  await expect(page.getByRole("button", { name: "Abrir dados" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Gravar amostra" }).click();
  await expect(page.getByText("Registro sintético armazenado")).toBeVisible();
  const sample = await page.locator(".probe code").innerText();
  await page.reload();
  await page.getByRole("button", { name: "Diagnóstico", exact: true }).click();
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
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Expandir menu");
  for (const name of [
    "Perfis",
    "Permissões",
    "Minha conta",
    "Configurações",
    "Dashboard",
    "Usuários",
  ]) {
    await click(name);
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("searchbox").fill("pessoa");
  await expect(page.getByText("Pessoa Teste")).toBeVisible();
  await click("Sair");
  async function login(value: string) {
    await page.getByLabel("Usuário", { exact: true }).fill("pessoa");
    await page.getByLabel("Senha", { exact: true }).fill(value);
    await click("Entrar");
  }
  await login(pass);
  await click("Cancelar e voltar ao login");
  await page.reload();
  await login(pass);
  const next = crypto.randomUUID().slice(0, 3) + "B2?";
  const change = async (value: string, confirm: string) => {
    await page.getByLabel("Senha atual").fill(pass);
    await page.getByLabel("Nova senha", { exact: true }).fill(value);
    await page.getByLabel("Confirme a nova senha").fill(confirm);
    await click("Salvar senha");
  };
  await change(pass, pass);
  await expect(page.getByRole("alert")).toContainText(
    "Escolha uma senha diferente",
  );
  await change(next, pass);
  await expect(page.getByRole("alert")).toContainText("confirmação");
  await change(next, next);
  await expect(page.getByRole("status")).toContainText("Senha alterada");
  await login(next);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Usuários", exact: true }),
  ).toHaveCount(0);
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
