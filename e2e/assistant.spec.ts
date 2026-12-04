import { expect, test } from "@playwright/test";

async function login(page: import("@playwright/test").Page, initials: "LT" | "MD" | "CB" | "NP") {
  await page.goto("/login");
  await page.getByTestId(`account-${initials}`).click();
  await page.getByTestId("login-submit").click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test("an engineer gets a cited answer and a refusal, without a restricted leak", async ({ page }) => {
  await login(page, "LT");
  await expect(page.getByTestId("citation-PRO-QUA-014").first()).toBeVisible();
  await page.getByTestId("citation-PRO-QUA-014").filter({ hasText: "p. 3" }).click();
  await expect(page.getByTestId("source-panel")).toContainText("ferraillage");
  await page.getByTestId("chat-input").fill("Et pour une dalle sur bac acier ?");
  await page.getByTestId("chat-send").click();
  const refusal = page.getByTestId("refusal").last();
  await expect(refusal).toBeVisible();
  await expect(refusal).not.toContainText("4 800");
  await expect(refusal).not.toContainText("dérogation");
});

test("an intern is refused the pour procedure", async ({ page }) => {
  await login(page, "NP");
  await page.goto("/nouveau");
  await page.getByTestId("chat-input").fill("Avant de couler une dalle, quelles vérifications sont obligatoires ?");
  await page.getByTestId("chat-send").click();
  await page.waitForURL(/\/c\//);
  const refusal = page.getByRole("main").getByTestId("refusal");
  await expect(refusal).toBeVisible();
  await expect(refusal).not.toContainText("ferraillage");
});

test("the quality lead indexes a file and the evaluation reports recall", async ({ page }) => {
  await login(page, "CB");
  await page.goto("/admin/sources");
  await expect(page.getByRole("heading", { name: "Sources indexées" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Qualité › Procédures" })).toBeVisible();
  await page.getByLabel("Titre").fill("Contrôle de la passerelle démo");
  await page.getByLabel("Code").fill("PRO-DEMO-001");
  await page.getByTestId("upload-file").setInputFiles({
    name: "passerelle.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(
      "<!-- page: 1 -->\n# Passerelle\n\nLa fréquence de contrôle du joint de dilatation de la passerelle P-DEMO est de six mois.\n",
    ),
  });
  await page.getByTestId("upload-submit").click();
  await expect(page.getByText("PRO-DEMO-001 est indexé.")).toBeVisible();

  await page.goto("/nouveau");
  await page.getByTestId("chat-input").fill("À quelle fréquence contrôle-t-on le joint de dilatation de la passerelle P-DEMO ?");
  await page.getByTestId("chat-send").click();
  await page.waitForURL(/\/c\//);
  const main = page.getByRole("main");
  await expect(main.getByTestId("citation-PRO-DEMO-001")).toBeVisible();
  await expect(main.getByTestId("assistant-message").last()).toContainText("six mois");

  await page.goto("/admin/evaluation");
  await page.getByTestId("run-eval").click();
  await expect(page.getByTestId("hit-rate")).toContainText("100");
  await expect(page.getByTestId("refusal-accuracy")).toContainText("100");
});
