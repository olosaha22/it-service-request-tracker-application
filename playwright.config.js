const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({

    testDir: './tests',

    // Keep execution sequential for the shared test database.
    fullyParallel: false,
    workers: 1,

    timeout: 30000,

    retries: 0,

    reporter: [
        ['list'],
        ['html', { open: 'never' }]
    ],

    use: {
        baseURL: 'http://127.0.0.1:3001',

        browserName: 'chromium',

        headless: true,

        screenshot: 'only-on-failure',

        trace: 'retain-on-failure'
    },

    // Start and stop our isolated application automatically.
    webServer: {
        command: 'node tests/testServer.js',

        url: 'http://127.0.0.1:3001/api/health',

        reuseExistingServer: false,

        timeout: 30000
    }
});