const { test: base, expect } = require('@playwright/test');

// Fictional test account credentials
const USERS = {
    requester1: {
        email: 'requester1@example.com',
        password: 'Test123!'
    },
    requester2: {
        email: 'requester2@example.com',
        password: 'Test123!'
    },
    agent: {
        email: 'agent1@example.com',
        password: 'Test123!'
    }
};

// Reusable login method
async function login(client, credentials) {

    const response = await client.post('/api/auth/login', {
        data: credentials
    });

    expect(response.status()).toBe(200);

    return await response.json();
}

// Create a new ticket for an individual test
async function createTicket(client, overrides = {}) {

    const response = await client.post('/api/requests', {
        data: {
            title: 'Automated test request',
            description: 'Created by Playwright automation.',
            category: 'Hardware',
            priority: 'Medium',
            ...overrides
        }
    });

    expect(response.status()).toBe(201);

    const body = await response.json();

    return body.request;
}

// Create an independently authenticated API client.
function authenticatedClient(credentials) {

    return async ({ playwright, baseURL }, use) => {

        const client = await playwright.request.newContext({
            baseURL
        });

        try {

            await login(client, credentials);

            await use(client);

        } finally {

            await client.dispose();
        }
    };
}

// Extend Playwright with reusable authenticated fixtures.
const test = base.extend({

    requester: authenticatedClient(USERS.requester1),

    otherRequester: authenticatedClient(USERS.requester2),

    agent: authenticatedClient(USERS.agent)
});

module.exports = {
    test,
    expect,
    login,
    createTicket,
    USERS
};