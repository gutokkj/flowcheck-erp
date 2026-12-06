import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { _electron } from "@playwright/test";
import path from "node:path";
import api from "../../dist/server.cjs";
test("desktop DEV empacotado em TEST sem Node externo", async () => {
  const root = api.createTestRoot();
  const env = {
    ...process.env,
    FLOWCHECK_ENV: "TEST",
    FLOWCHECK_TEST_ROOT: root,
  };
  for (const k of Object.keys(env))
    if (
      ["PATH", "NODE_PATH", "NODE_OPTIONS", "ELECTRON_RUN_AS_NODE"].includes(
        k.toUpperCase(),
      )
    )
      delete env[k];
  env.Path = path.join(process.env.SystemRoot, "System32");
  const password = randomUUID();
  const temporary = randomUUID().slice(0, 3) + "A1!";
  const next = randomUUID().slice(0, 3) + "B2@";
  for (const first of [true, false]) {
    const desktop = await _electron.launch({
      executablePath: path.resolve(
        "out/FlowCheck-Dev-win32-x64/FlowCheck-Dev.exe",
      ),
      env,
    });
    try {
      const page = await desktop.firstWindow();
      page.setDefaultTimeout(12000);
      const fill = async () => {
        await page.getByLabel("Usuário", { exact: true }).fill("local.test");
        await page.getByLabel("Senha", { exact: true }).fill(password);
      };
      if (first) {
        await fill();
        await page
          .getByRole("button", { name: "Criar superadministrador" })
          .click();
      }
      await page.getByRole("button", { name: "Entrar", exact: true }).waitFor();
      await fill();
      await page.getByRole("button", { name: "Entrar", exact: true }).click();
      await page.getByRole("button", { name: "Usuários", exact: true }).click();
      await page.getByRole("button", { name: "Novo usuário" }).waitFor();
      const data = await page.evaluate(async () =>
        (await fetch("/api/v1/diagnostics")).json(),
      );
      assert.equal(data.environment, "TEST");
      assert.equal(data.dataRoot.toLowerCase(), root.toLowerCase());
      assert.equal(data.lastMigration, "003_usuarios");
      const click = async (name) =>
        page.getByRole("button", { name, exact: true }).click();
      const field = async (name, value) =>
        page.getByLabel(name, { exact: true }).fill(value);
      if (first) {
        await click("Novo usuário");
        await field("Nome completo", "Pessoa Teste");
        await field("E-mail", "pessoa@example.invalid");
        await click("Acesso");
        await field("Nome de usuário", "pessoa");
        await field("Senha inicial", temporary);
        await field("Confirmação da senha", temporary);
        await click("Salvar");
        await page.getByText("Usuário cadastrado.").waitFor();
      }
      await click("Sair");
      await field("Usuário", "pessoa");
      await field("Senha", first ? temporary : next);
      await click("Entrar");
      if (first) {
        await field("Senha atual", temporary);
        await field("Nova senha", next);
        await field("Confirme a nova senha", next);
        await click("Salvar senha");
        await page
          .getByText("Senha alterada. Entre com a nova senha.")
          .waitFor();
      } else {
        await click("Minha conta");
        await page.getByRole("heading", { name: "Pessoa Teste" }).waitFor();
        await click("Sair");
      }
      await page.getByRole("button", { name: "Entrar", exact: true }).waitFor();
    } finally {
      await desktop.close();
    }
  }
});
