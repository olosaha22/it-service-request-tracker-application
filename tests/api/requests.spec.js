const {
    test,
    expect,
    createTicket
} = require('../helpers/apiHelper');

test.describe('Service Request API', () => {

    test('Requester can create a valid service request',
        async ({ requester }) => {

            const ticket = await createTicket(requester);

            expect(ticket.id).toBeGreaterThan(0);

            expect(ticket.request_number).toMatch(/^REQ-\d+$/);

            expect(ticket.state).toBe('New');

            expect(ticket.agent_id).toBeNull();

            expect(ticket.priority).toBe('Medium');
        }
    );

    test('Request creation rejects a missing title',
        async ({ requester }) => {

            const response = await requester.post('/api/requests', {
                data: {
                    description: 'Test description',
                    category: 'Hardware',
                    priority: 'Medium'
                }
            });

            expect(response.status()).toBe(400);
        }
    );

    test('Request creation rejects an invalid category',
        async ({ requester }) => {

            const response = await requester.post('/api/requests', {
                data: {
                    title: 'Invalid category test',
                    description: 'Test description',
                    category: 'Invalid Category',
                    priority: 'Medium'
                }
            });

            expect(response.status()).toBe(400);
        }
    );

    test('Request creation rejects an invalid priority',
        async ({ requester }) => {

            const response = await requester.post('/api/requests', {
                data: {
                    title: 'Invalid priority test',
                    description: 'Test description',
                    category: 'Hardware',
                    priority: 'Critical'
                }
            });

            expect(response.status()).toBe(400);
        }
    );

    test('Requester can retrieve their own request',
        async ({ requester }) => {

            const ticket = await createTicket(requester);

            const response = await requester.get(
                `/api/requests/${ticket.id}`
            );

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.request.id).toBe(ticket.id);
        }
    );

    // Mandatory assignment scenario
    test('Requester cannot view another requester ticket',
        async ({ requester, otherRequester }) => {

            const ticket = await createTicket(requester);

            const response = await otherRequester.get(
                `/api/requests/${ticket.id}`
            );

            expect(response.status()).toBe(403);
        }
    );

    test('Requester list excludes tickets owned by other users',
        async ({ requester, otherRequester }) => {

            const ownTicket = await createTicket(requester);

            const otherTicket = await createTicket(otherRequester);

            const response = await requester.get('/api/requests');

            expect(response.status()).toBe(200);

            const body = await response.json();

            const ids = body.requests.map(ticket => ticket.id);

            expect(ids).toContain(ownTicket.id);

            expect(ids).not.toContain(otherTicket.id);
        }
    );

    test('Agent can retrieve tickets from multiple requesters',
        async ({ requester, otherRequester, agent }) => {

            const firstTicket = await createTicket(requester);

            const secondTicket = await createTicket(otherRequester);

            const response = await agent.get('/api/requests');

            expect(response.status()).toBe(200);

            const body = await response.json();

            const ids = body.requests.map(ticket => ticket.id);

            expect(ids).toContain(firstTicket.id);

            expect(ids).toContain(secondTicket.id);
        }
    );

    test('Agent cannot create a requester ticket',
        async ({ agent }) => {

            const response = await agent.post('/api/requests', {
                data: {
                    title: 'Agent creation test',
                    description: 'Test description',
                    category: 'Hardware',
                    priority: 'Medium'
                }
            });

            expect(response.status()).toBe(403);
        }
    );

    test('Request creation generates an activity history record',
        async ({ requester }) => {

            const ticket = await createTicket(requester);

            const response = await requester.get(
                `/api/requests/${ticket.id}/history`
            );

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.history).toHaveLength(1);

            expect(body.history[0].previous_state).toBeNull();

            expect(body.history[0].new_state).toBe('New');

            expect(body.history[0].changed_by)
                .toBe(ticket.requester_id);
        }
    );
});