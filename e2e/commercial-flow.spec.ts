// Onda 0 (plano de evolução): o fluxo que dá dinheiro, de ponta a ponta no
// navegador. A exibidora cria a proposta com uma face do inventário e envia;
// o cliente aprova pelo link público; a campanha e a fatura aparecem; o
// financeiro dá baixa na fatura.
//
// Dados: backend/ooh-manager-api/scripts/commercial-browser-e2e-fixture.mjs
// (empresa própria, ids em UUID, só no banco local onemedia_assistant_test).
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

test.describe.configure({ mode: "serial" });

const BACKEND = resolve("..", "backend", "ooh-manager-api");
const FIXTURE = resolve(
  BACKEND,
  "scripts",
  "commercial-browser-e2e-fixture.mjs",
);
const EMAIL = "commercial-browser-e2e@example.test";
const PASSWORD = "test_CommercialBrowserE2E!2026";
const CLIENT = "Cliente Fluxo Comercial E2E";
const UNIT = "Face Fluxo Comercial E2E";
const TITLE = "Proposta Fluxo Comercial E2E";

type Evidence = {
  proposals: Array<{
    id: string;
    status: string;
    totalAmount: number;
    items: Array<{ mediaUnitId: string | null }>;
  }>;
  campaigns: Array<{ id: string; proposalId: string; status: string }>;
  invoices: Array<{
    id: string;
    status: string;
    amount: number;
    proposalId: string | null;
  }>;
};

function fixture(action: "seed" | "evidence" | "cleanup"): string {
  return execFileSync(process.execPath, [FIXTURE, action], {
    cwd: BACKEND,
    env: { ...process.env, NODE_ENV: "test" },
    encoding: "utf8",
  });
}

function evidence(): Evidence {
  const lines = fixture("evidence").trim().split("\n");
  return JSON.parse(lines[lines.length - 1]) as Evidence;
}

async function login(page: Page) {
  await page.goto("/login");
  await page.locator("input[type=email]").fill(EMAIL);
  await page.locator("input[type=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/app/);
}

async function closeAssistant(page: Page) {
  const close = page.getByLabel("Fechar assistente OneMedia");
  await close
    .waitFor({ timeout: 6_000 })
    .then(() => close.click())
    .catch(() => undefined);
}

test.beforeAll(() => {
  fixture("seed");
});

test.afterAll(() => {
  fixture("cleanup");
});

test.beforeEach(async ({ page }) => {
  await page.route(
    /openai|gemini|googleapis|telemetry|analytics|nominatim/i,
    (route) => route.abort("blockedbyclient"),
  );
  // Os tutoriais de primeira visita abrem por cima das telas; o teste os pula.
  await page.addLocatorHandler(
    page.getByRole("button", { name: "Pular" }),
    async () => {
      await page.getByRole("button", { name: "Pular" }).first().click();
    },
  );
});

test("proposta com mídia → aprovação pelo cliente → campanha → fatura paga → links cancelados", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await login(page);

  // 1. Exibidora cria a proposta com uma face do inventário e envia.
  await page.goto("/app/proposals");
  await closeAssistant(page);
  await page
    .getByRole("button", { name: /nova proposta/i })
    .first()
    .click();
  const wizard = page.getByRole("dialog", { name: /Nova proposta/i });
  await wizard.locator("select").first().selectOption({ label: CLIENT });
  await wizard.getByLabel("Título da Proposta").fill(TITLE);
  await wizard.getByRole("button", { name: "Continuar" }).click();

  await page
    .getByRole("button", { name: "Adicionar Mídia do Inventário" })
    .click();
  const drawer = page.getByRole("dialog", { name: /Selecionar Mídia/ });
  await drawer.getByText(UNIT).click();
  await drawer.getByRole("combobox").first().click();
  // A face tem uma única empresa vinculada (a dona do ponto no fixture).
  await page.getByRole("option").first().click();
  await drawer.getByText("30 dias", { exact: true }).click();
  await drawer.getByRole("button", { name: "Adicionar selecionados" }).click();
  await expect(wizard.getByText(UNIT)).toBeVisible();

  await page.getByRole("button", { name: /Salvar e enviar/i }).click();
  await expect(wizard).toBeHidden();
  await expect
    .poll(() => evidence().proposals.map((p) => p.status))
    .toEqual(["ENVIADA"]);
  const sent = evidence().proposals[0];
  expect(sent.items).toHaveLength(1);
  expect(sent.totalAmount).toBeGreaterThan(0);

  // 2. Exibidora gera o link de decisão para o cliente.
  await page.getByRole("button", { name: "Ações da proposta" }).first().click();
  await page.getByRole("menuitem", { name: "Ver detalhes" }).click();
  await page.getByRole("button", { name: "Gerar link de decisão" }).click();
  await expect(page.getByText("Link de decisão copiado.")).toBeVisible();
  const decisionLink = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  expect(decisionLink).toMatch(/\/p\/[^?]+\?t=/);

  // 3. Cliente abre o link público (sem login) e aprova.
  const client = await context.newPage();
  await client.goto(decisionLink);
  await client.getByPlaceholder("Ex.: João Silva").fill("Cliente E2E");
  await client
    .getByPlaceholder("Ex.: joao@email.com")
    .fill("cliente-e2e@example.test");
  await client.getByRole("button", { name: "Aprovar", exact: true }).click();
  await expect.poll(() => evidence().proposals[0].status).toBe("APROVADA");
  await client.close();

  // 4. A aprovação gera a campanha e a fatura.
  await expect.poll(() => evidence().campaigns.length).toBe(1);
  await expect.poll(() => evidence().invoices.length).toBeGreaterThan(0);
  const { campaigns, invoices } = evidence();
  expect(campaigns[0].proposalId).toBe(sent.id);
  expect(invoices.every((i) => i.status === "ABERTA")).toBe(true);

  await page.goto("/app/campaigns");
  await expect(page.getByText(CLIENT).first()).toBeVisible();

  // 5. Financeiro dá baixa na fatura pela tela.
  await page.goto("/app/financial");
  await page.getByRole("button", { name: "Marcar como paga" }).first().click();
  await expect
    .poll(() => evidence().invoices.some((i) => i.status === "PAGA"))
    .toBe(true);

  // 6. Exibidora cancela os links enviados: o link de decisão antigo para de abrir.
  await page.goto("/app/proposals");
  await page.getByRole("button", { name: "Ações da proposta" }).first().click();
  await page.getByRole("menuitem", { name: "Ver detalhes" }).click();
  await page.getByRole("button", { name: "Cancelar links enviados" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cancelar links" })
    .click();
  await expect(page.getByText(/Links cancelados/)).toBeVisible();
  const stale = await context.newPage();
  const staleResponse = stale.waitForResponse((r) =>
    /\/public\/proposals\/[^/]+$/.test(r.url()),
  );
  await stale.goto(decisionLink);
  expect((await staleResponse).status()).toBe(404);
  await stale.close();
});
