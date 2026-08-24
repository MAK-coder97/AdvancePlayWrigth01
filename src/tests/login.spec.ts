import { test, expect } from '@playwright/test';
import { LoginPage } from '@pages/LoginPage';
import { createLogger } from '@utils/logger';

const log = createLogger('login.spec');

const VALID_USER = 'standard_user';
const VALID_PASSWORD = 'tta_secret';

test.describe('TTACart login', () => {
    let loginPage: LoginPage;

    test.beforeEach(async ({ page }) => {
        loginPage = new LoginPage(page);
        await loginPage.open();
    });

    test('standard user lands on the inventory page', async ({ page }) => {
        log.info(`logging in as ${VALID_USER}`);
        await loginPage.loginAs(VALID_USER, VALID_PASSWORD);

        await expect(page).toHaveURL(/\/inventory(\.html)?$/);
        await expect(page.locator('[data-test="inventory-item"]').first()).toBeVisible();
    });

    test('locked out user is blocked with an error', async ({ page }) => {
        await loginPage.loginAs('locked_out_user', VALID_PASSWORD);

        expect(await loginPage.isErrorVisible()).toBe(true);
        expect(await loginPage.errorText()).toContain('locked out');
        await expect(page).not.toHaveURL(/\/inventory(\.html)?$/);
    });

    test('wrong password is rejected', async () => {
        await loginPage.loginAs(VALID_USER, 'wrong_password');

        expect(await loginPage.errorText()).toContain('do not match');
    });
});
