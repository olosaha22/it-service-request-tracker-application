const {
    test,
    expect,
    createTicket,
    USERS
} = require('../helpers/apiHelper');

const {
    loginThroughUI
} = require('../helpers/uiHelper');

test.describe('Agent UI', () => {

    test('Agent can locate a request and start work',
        async ({ page, requester }) => {

            // Arrange: create a fresh request through the API.
            const ticket = await createTicket(requester, {
                title: `Agent UI Test ${Date.now()}`,
                description: 'Laptop requires technical support.',
                category: 'Hardware',
                priority: 'High'
            });

            // Authenticate as an agent through the UI.
            await loginThroughUI(
                page,
                USERS.agent,
                /\/agent\.html$/
            );

            await expect(
                page.getByRole('heading', {
                    name: 'Mission Control',
                    exact: true
                })
            ).toBeVisible();

            // Locate the newly created request.
            await page.locator('#agentSearch').fill(
                ticket.request_number
            );

            const ticketCard = page.locator(
                '.agent-card-content'
            ).filter({
                hasText: ticket.title
            });

            await expect(ticketCard).toBeVisible();

            await ticketCard.click();

            const workspace = page.locator('#desktopWorkspace');

            await expect(
                workspace.getByRole('heading', {
                    name: ticket.title,
                    exact: true
                })
            ).toBeVisible();

            await expect(
                workspace.locator('.state-badge')
            ).toHaveText('New');

            // Act: begin working on the request.
            await workspace.getByRole('button', {
                name: 'Start work',
                exact: true
            }).click();

            await workspace.getByRole('button', {
                name: 'Confirm update',
                exact: true
            }).click();

            // Assert: verify the updated state in the UI.
            await expect(
                workspace.locator('.state-badge')
            ).toHaveText('In Progress');

            await expect(
                workspace.getByRole('button', {
                    name: 'Resolve request',
                    exact: true
                })
            ).toBeVisible();

            // Independently verify persistence through the API.
            const response = await requester.get(
                `/api/requests/${ticket.id}`
            );

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.request.state).toBe('In Progress');

            expect(body.request.agent_id).not.toBeNull();

            expect(body.request.agent_name).toBe('Test Agent');
        }
    );
});