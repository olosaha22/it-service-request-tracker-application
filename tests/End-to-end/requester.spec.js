const {
    test,
    expect,
    USERS
} = require('../helpers/apiHelper');

const {
    loginThroughUI
} = require('../helpers/uiHelper');

test.describe('Requester UI', () => {

    test('Requester can submit and view a service request',
        async ({ page }) => {

            // Arrange: authenticate as a requester.
            await loginThroughUI(
                page,
                USERS.requester1,
                /\/requester\.html$/
            );

            await expect(
                page.getByRole('heading', {
                    name: 'My service requests'
                })
            ).toBeVisible();

            const title = `UI Test - Laptop issue ${Date.now()}`;

            // Act: open and populate the request form.
            await page.locator('#newRequestButton').click();

            await expect(
                page.locator('#createRequestPanel')
            ).toBeVisible();

            await page.locator('#requestTitle').fill(title);

            await page.locator('#requestDescription').fill(
                'Unable to connect to the campus Wi-Fi.'
            );

            await page.locator('#requestCategory').selectOption(
                'Network'
            );

            await page.locator('#requestPriority').selectOption(
                'High'
            );

            await page.locator('#submitRequestButton').click();

            // Assert: the submitted request is visible.
            await expect(
                page.getByText(title, { exact: true })
            ).toBeVisible();

            // Verify the form closes after submission.
            await expect(
                page.locator('#createRequestPanel')
            ).toBeHidden();

            // Verify persistence after refreshing.
            await page.reload();

            await expect(
                page.getByText(title, { exact: true })
            ).toBeVisible();
        }
    );
});