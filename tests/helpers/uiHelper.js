const { expect } = require('@playwright/test');

// Authenticate a user through the actual login page.
async function loginThroughUI(page, credentials, dashboard) {

    await page.goto('/');

    await page.getByLabel('Email address').fill(
        credentials.email
    );

    await page.getByLabel('Password', {
        exact: true
    }).fill(credentials.password);

    await page.getByRole('button', {
        name: /sign in/i
    }).click();

    // Verify redirection to the correct dashboard.
    await expect(page).toHaveURL(dashboard);
}

module.exports = {
    loginThroughUI
};