import { expect, test } from "@playwright/test";

test.describe("TeamMind SaaS Public & Private E2E Flows", () => {
  test("unauthenticated visitor sees public homepage, registers, lands on /app/dashboard, and creates project", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Your Entire Team.")).toBeVisible();

    const email = `e2e-${Date.now()}@teammind.dev`;
    await page.goto("/register");
    await page.getByPlaceholder("Samira Vance").fill("E2E Tester");
    await page.getByPlaceholder("Vance Robotics").fill("E2E Org");
    await page.getByPlaceholder("samira@vancerobotics.com").fill(email);
    await page.getByPlaceholder("Min 8 characters").fill("StrongPass123!");
    await page.getByPlaceholder("Confirm your password").fill("StrongPass123!");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Create Account/ }).click();

    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.getByRole("link", { name: "Projects" }).click();
    await page.getByPlaceholder("New project name").fill("E2E Launch");
    await page.getByRole("button", { name: "Create Project" }).click();
    await expect(page.getByText("E2E Launch")).toBeVisible();

    await page.getByRole("link", { name: "Billing" }).click();
    await expect(page.getByText("Subscription & Usage")).toBeVisible();
  });
});
