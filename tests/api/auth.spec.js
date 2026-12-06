const {
    test,
    expect,
    USERS
} = require('../helpers/apiHelper');

test.describe('Authentication API', () => {

    test('API health endpoint is available', async ({ request }) => {

        const response = await request.get('/api/health');

        expect(response.status()).toBe(200);

        const body = await response.json();

        expect(body.status).toBe('OK');
    });

    test('Valid credentials establish a session', async ({ request }) => {

        const response = await request.post('/api/auth/login', {
            data: USERS.requester1
        });

        expect(response.status()).toBe(200);

        const body = await response.json();

        expect(body.user.email).toBe(USERS.requester1.email);

        expect(body.user.role).toBe('Requester');

        expect(body.user).not.toHaveProperty('password_hash');

        expect(response.headers()['set-cookie'])
            .toContain('campus.sid=');
    });

    test('Invalid credentials are rejected', async ({ request }) => {

        const response = await request.post('/api/auth/login', {
            data: {
                email: USERS.requester1.email,
                password: 'IncorrectPassword'
            }
        });

        expect(response.status()).toBe(401);
    });

    test('Missing credentials are rejected', async ({ request }) => {

        const response = await request.post('/api/auth/login', {
            data: {
                email: USERS.requester1.email
            }
        });

        expect(response.status()).toBe(400);
    });

    test('Authenticated user can retrieve their identity',
        async ({ requester }) => {

            const response = await requester.get('/api/auth/me');

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.user.email).toBe(USERS.requester1.email);

            expect(body.user.role).toBe('Requester');
        }
    );

    test('Unauthenticated users cannot retrieve tickets',
        async ({ request }) => {

            const response = await request.get('/api/requests');

            expect(response.status()).toBe(401);
        }
    );

    test('Logout invalidates the authenticated session',
        async ({ requester }) => {

            const logout = await requester.post('/api/auth/logout');

            expect(logout.status()).toBe(200);

            const response = await requester.get('/api/auth/me');

            expect(response.status()).toBe(401);
        }
    );
});