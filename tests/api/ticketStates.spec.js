const {
    test,
    expect,
    createTicket
} = require('../helpers/apiHelper');

// Reusable method to submit a state transition.
async function changeState(client, id, data) {

    return await client.patch(
        `/api/requests/${id}/state`,
        { data }
    );
}

// Prepare a ticket in the In Progress state.
async function startTicket(requester, agent) {

    const ticket = await createTicket(requester);

    const response = await changeState(agent, ticket.id, {
        state: 'In Progress'
    });

    expect(response.status()).toBe(200);

    return ticket;
}

// Prepare a ticket in the Resolved state.
async function resolveTicket(requester, agent) {

    const ticket = await startTicket(requester, agent);

    const response = await changeState(agent, ticket.id, {
        state: 'Resolved',
        note: 'Issue successfully resolved.'
    });

    expect(response.status()).toBe(200);

    return ticket;
}

test.describe('Request Lifecycle API', () => {

    // Mandatory assignment scenario
    test('Valid New to In Progress transition succeeds',
        async ({ requester, agent }) => {

            const ticket = await createTicket(requester);

            const response = await changeState(agent, ticket.id, {
                state: 'In Progress'
            });

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.request.state).toBe('In Progress');

            // Verify automatic assignment to the current agent.
            const identity = await agent.get('/api/auth/me');

            expect(identity.status()).toBe(200);

            const identityBody = await identity.json();

            expect(body.request.agent_id)
                .toBe(identityBody.user.id);

            // Independently retrieve the updated request.
            const saved = await agent.get(
                `/api/requests/${ticket.id}`
            );

            expect(saved.status()).toBe(200);

            const savedBody = await saved.json();

            expect(savedBody.request.state).toBe('In Progress');

            expect(savedBody.request.agent_id)
                .toBe(identityBody.user.id);
        }
    );

    // Mandatory assignment scenario
    test('Invalid New to Resolved transition is rejected',
        async ({ requester, agent }) => {

            const ticket = await createTicket(requester);

            const response = await changeState(agent, ticket.id, {
                state: 'Resolved',
                note: 'Attempting to bypass the lifecycle.'
            });

            expect(response.status()).toBe(400);

            // Verify the rejected transition did not modify the ticket.
            const details = await agent.get(
                `/api/requests/${ticket.id}`
            );

            expect(details.status()).toBe(200);

            const body = await details.json();

            expect(body.request.state).toBe('New');

            expect(body.request.agent_id).toBeNull();

            // Verify no invalid history entry was created.
            const historyResponse = await agent.get(
                `/api/requests/${ticket.id}/history`
            );

            expect(historyResponse.status()).toBe(200);

            const history = await historyResponse.json();

            expect(history.history).toHaveLength(1);
        }
    );

    test('Requester cannot start work on their own ticket',
        async ({ requester }) => {

            const ticket = await createTicket(requester);

            const response = await changeState(requester, ticket.id, {
                state: 'In Progress'
            });

            expect(response.status()).toBe(403);
        }
    );

    test('Agent cannot place request on hold without a reason',
        async ({ requester, agent }) => {

            const ticket = await startTicket(requester, agent);

            const response = await changeState(agent, ticket.id, {
                state: 'On Hold'
            });

            expect(response.status()).toBe(400);
        }
    );

    test('Agent can place request on hold and resume work',
        async ({ requester, agent }) => {

            const ticket = await startTicket(requester, agent);

            const hold = await changeState(agent, ticket.id, {
                state: 'On Hold',
                note: 'Waiting for replacement equipment.'
            });

            expect(hold.status()).toBe(200);

            const holdBody = await hold.json();

            expect(holdBody.request.state).toBe('On Hold');

            const resume = await changeState(agent, ticket.id, {
                state: 'In Progress'
            });

            expect(resume.status()).toBe(200);

            const resumeBody = await resume.json();

            expect(resumeBody.request.state).toBe('In Progress');
        }
    );

    test('Agent cannot resolve a request without resolution notes',
        async ({ requester, agent }) => {

            const ticket = await startTicket(requester, agent);

            const response = await changeState(agent, ticket.id, {
                state: 'Resolved'
            });

            expect(response.status()).toBe(400);
        }
    );

    test('Agent can resolve a request with resolution notes',
        async ({ requester, agent }) => {

            const ticket = await startTicket(requester, agent);

            const response = await changeState(agent, ticket.id, {
                state: 'Resolved',
                note: 'Replaced faulty equipment.'
            });

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.request.state).toBe('Resolved');
        }
    );

    test('Owner requester can reopen a resolved request',
        async ({ requester, agent }) => {

            const ticket = await resolveTicket(requester, agent);

            const response = await changeState(requester, ticket.id, {
                state: 'In Progress',
                note: 'The original issue has returned.'
            });

            expect(response.status()).toBe(200);

            const body = await response.json();

            expect(body.request.state).toBe('In Progress');
        }
    );

    test('Agent cannot reopen a resolved request',
        async ({ requester, agent }) => {

            const ticket = await resolveTicket(requester, agent);

            const response = await changeState(agent, ticket.id, {
                state: 'In Progress',
                note: 'Attempt to reopen.'
            });

            expect(response.status()).toBe(403);
        }
    );

    test('Closure requires explicit requester confirmation',
        async ({ requester, agent }) => {

            const ticket = await resolveTicket(requester, agent);

            const response = await changeState(requester, ticket.id, {
                state: 'Closed'
            });

            expect(response.status()).toBe(400);
        }
    );

    test('Confirmed closure succeeds and Closed is terminal',
        async ({ requester, agent }) => {

            const ticket = await resolveTicket(requester, agent);

            const close = await changeState(requester, ticket.id, {
                state: 'Closed',
                confirmed: true
            });

            expect(close.status()).toBe(200);

            const closedBody = await close.json();

            expect(closedBody.request.state).toBe('Closed');

            const reopen = await changeState(requester, ticket.id, {
                state: 'In Progress',
                note: 'Attempt to reopen a closed ticket.'
            });

            expect(reopen.status()).toBe(400);

            const saved = await requester.get(
                `/api/requests/${ticket.id}`
            );

            expect(saved.status()).toBe(200);

            const savedBody = await saved.json();

            expect(savedBody.request.state).toBe('Closed');
        }
    );

    test('Successful transition records complete audit history',
        async ({ requester, agent }) => {

            const ticket = await startTicket(requester, agent);

            const response = await changeState(agent, ticket.id, {
                state: 'Resolved',
                note: 'Replaced damaged monitor.'
            });

            expect(response.status()).toBe(200);

            const historyResponse = await agent.get(
                `/api/requests/${ticket.id}/history`
            );

            expect(historyResponse.status()).toBe(200);

            const body = await historyResponse.json();

            expect(body.history).toHaveLength(3);

            const lastEntry = body.history[2];

            expect(lastEntry.previous_state).toBe('In Progress');

            expect(lastEntry.new_state).toBe('Resolved');

            expect(lastEntry.changed_by_role).toBe('Agent');

            expect(lastEntry.note).toBe('Replaced damaged monitor.');

            expect(lastEntry.changed_at).toBeTruthy();
        }
    );
});