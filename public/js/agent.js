// =========================================
// Mission Control application state
// =========================================

let agentUser = null;

let allAgentRequests = [];
let queueRequests = [];
let pinnedRequests = new Set();

let activeStateFilter = 'All';
let activeAssignmentFilter = 'All';
let agentSearchTerm = '';

let selectedRequestId = null;

let dashboardLoadVersion = 0;
let pinOperationPending = false;

// Responsive workspace breakpoint
const mobileWorkspace = window.matchMedia(
    '(max-width: 1000px)'
);

// Supported request states
const REQUEST_STATES = [
    'New',
    'In Progress',
    'On Hold',
    'Resolved',
    'Closed'
];

// Safely create DOM elements
function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

// Convert SQLite timestamps to browser local time
function formatDate(value) {

    if (!value) {
        return 'Not available';
    }

    const date = new Date(
        value.replace(' ', 'T') + 'Z'
    );

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
}

// Convert state into a CSS class suffix
function stateClass(state) {

    return state
        .toLowerCase()
        .replace(/\s+/g, '-');
}

// Display feedback messages
function showAgentMessage(id, message) {

    const element = document.getElementById(id);

    element.textContent = message || '';
    element.hidden = !message;
}

// Handle API errors
function handleAgentError(error) {

    if (error.status === 401) {

        window.location.replace('/');

        return;
    }

    showAgentMessage(
        'agentError',
        error.message
    );
}

// =========================================
// Dashboard data retrieval
// =========================================

async function loadAgentDashboard() {

    // Identify this particular loading operation
    const loadVersion = ++dashboardLoadVersion;

    const refreshButton = document.getElementById(
        'refreshButton'
    );

    refreshButton.disabled = true;

    showAgentMessage('agentError', '');

    const requestedState = activeStateFilter;

    try {

        // Retrieve all requests for global counters
        const allRequestsPromise =
            apiRequest('/requests');

        // Use the backend state filtering endpoint
        const queuePromise =
            requestedState === 'All'
                ? allRequestsPromise
                : apiRequest(
                    `/requests?state=${encodeURIComponent(requestedState)}`
                );

        // Retrieve requests and pins concurrently
        const [
            allResult,
            queueResult,
            pinResult
        ] = await Promise.all([

            allRequestsPromise,
            queuePromise,
            apiRequest('/requests/pins')

        ]);

        // Ignore outdated responses
        if (loadVersion !== dashboardLoadVersion) {
            return false;
        }

        allAgentRequests = allResult.requests;

        queueRequests = queueResult.requests;

        pinnedRequests = new Set(
            pinResult.pins.map(
                pin => pin.request_id
            )
        );

        renderStateCounters();
        renderAgentQueue();

        return true;

    } catch (error) {

        if (loadVersion === dashboardLoadVersion) {
            handleAgentError(error);
        }

        return false;

    } finally {

        if (loadVersion === dashboardLoadVersion) {

            refreshButton.disabled = false;
        }
    }
}

// =========================================
// Operational state counters
// =========================================

function renderStateCounters() {

    const container = document.getElementById(
        'stateCounters'
    );

    container.replaceChildren();

    const states = [
        ...REQUEST_STATES,
        'All'
    ];

    for (const state of states) {

        const count = state === 'All'
            ? allAgentRequests.length
            : allAgentRequests.filter(
                request => request.state === state
            ).length;

        const button = createElement(
            'button',
            `state-counter counter-${stateClass(state)}`
        );

        button.type = 'button';

        // All requests counter is displayed on mobile
        if (state === 'All') {

            button.classList.add(
                'mobile-all-counter'
            );
        }

        const selected =
            activeStateFilter === state;

        button.classList.toggle(
            'selected',
            selected
        );

        button.setAttribute(
            'aria-pressed',
            String(selected)
        );

        const value = createElement(
            'span',
            'counter-value',
            String(count).padStart(2, '0')
        );

        const label = createElement(
            'span',
            'counter-label',
            state === 'All'
                ? 'All requests'
                : state
        );

        button.append(value, label);

        button.addEventListener('click', () => {

            const nextState =
                activeStateFilter === state
                    ? 'All'
                    : state;

            changeStateFilter(nextState);
        });

        container.append(button);
    }
}

// Change the active backend state filter
async function changeStateFilter(state) {

    activeStateFilter = state;

    selectedRequestId = null;

    document.getElementById(
        'stateFilter'
    ).value = state;

    renderStateCounters();

    await loadAgentDashboard();
}

// =========================================
// Queue filtering
// =========================================

function getVisibleAgentRequests() {

    return queueRequests.filter(request => {

        // Filter by request number
        const matchesSearch =
            request.request_number
                .toLowerCase()
                .includes(
                    agentSearchTerm.toLowerCase()
                );

        // Filter by assignment
        let matchesAssignment = true;

        if (activeAssignmentFilter === 'Mine') {

            matchesAssignment =
                request.agent_id === agentUser.id;

        } else if (
            activeAssignmentFilter === 'Unassigned'
        ) {

            matchesAssignment =
                request.agent_id === null;
        }

        // Defensive state check during refreshes
        const matchesState =
            activeStateFilter === 'All' ||
            request.state === activeStateFilter;

        return (
            matchesSearch &&
            matchesAssignment &&
            matchesState
        );
    });
}

// Display the pinned and regular queues
function renderAgentQueue() {

    const visibleRequests =
        getVisibleAgentRequests();

    // Divide tickets into two exclusive groups
    const pinned = visibleRequests.filter(
        request =>
            request.state !== 'Closed' &&
            pinnedRequests.has(request.id)
    );

    const regular = visibleRequests.filter(
        request =>
            request.state === 'Closed' ||
            !pinnedRequests.has(request.id)
    );

    const pinnedQueue = document.getElementById(
        'pinnedQueue'
    );

    const regularQueue = document.getElementById(
        'regularQueue'
    );

    pinnedQueue.replaceChildren();
    regularQueue.replaceChildren();

    // Close workspace if selected ticket is filtered out
    if (
        selectedRequestId !== null &&
        !visibleRequests.some(
            request =>
                request.id === selectedRequestId
        )
    ) {

        selectedRequestId = null;
    }

    // Render pinned requests
    for (const request of pinned) {

        pinnedQueue.append(
            createAgentRequestCard(request, true)
        );
    }

    // Render regular requests
    for (const request of regular) {

        regularQueue.append(
            createAgentRequestCard(request, false)
        );
    }

    // Update section counts
    document.getElementById(
        'pinnedCount'
    ).textContent = pinned.length;

    document.getElementById(
        'regularCount'
    ).textContent = regular.length;

    // Hide empty queue sections
    document.getElementById(
        'pinnedSection'
    ).hidden = pinned.length === 0;

    document.getElementById(
        'regularSection'
    ).hidden = regular.length === 0;

    // Update overall result count
    document.getElementById(
        'queueSummary'
    ).textContent =
        `${visibleRequests.length} of ` +
        `${allAgentRequests.length} service requests`;

    renderAgentEmptyState(
        visibleRequests.length === 0
    );

    renderSelectedWorkspace();
}

// =========================================
// Agent request card construction
// =========================================

function createAgentRequestCard(request, isPinned) {

    const card = createElement(
        'article',
        'agent-request-card'
    );

    card.dataset.requestId = request.id;

    card.classList.toggle(
        'pinned',
        isPinned
    );

    card.classList.toggle(
        'selected',
        selectedRequestId === request.id
    );

    const row = createElement(
        'div',
        'agent-card-row'
    );

    // Personal pin button
    const pinButton = createElement(
        'button',
        'pin-button'
    );

    pinButton.type = 'button';

    pinButton.classList.toggle(
        'is-pinned',
        isPinned
    );

    pinButton.setAttribute(
        'aria-pressed',
        String(isPinned)
    );

    const pinLabel = isPinned
        ? `Unpin ${request.request_number}`
        : `Pin ${request.request_number}`;

    pinButton.setAttribute(
        'aria-label',
        pinLabel
    );

    pinButton.title = pinLabel;

    // Static SVG markup
    pinButton.innerHTML = `
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true">

            <path d="M16 3l5 5-4 1-3 5v3l-2 2-7-7 2-2h3l5-3z"/>
            <path d="M9 15l-6 6"/>

        </svg>
    `;

    pinButton.disabled =
        pinOperationPending;

    pinButton.addEventListener('click', () => {

        toggleRequestPin(request.id);
    });

    // Clickable ticket summary
    const content = createElement(
        'button',
        'agent-card-content'
    );

    content.type = 'button';

    content.setAttribute(
        'aria-expanded',
        String(selectedRequestId === request.id)
    );

    const top = createElement(
        'div',
        'agent-ticket-top'
    );

    // Group the pin and request number together
    const ticketIdentifier = createElement(
        'div',
        'agent-ticket-identifier'
    );

    // Only non-closed requests can be pinned
    if (request.state !== 'Closed') {
        ticketIdentifier.append(pinButton);
    }

    ticketIdentifier.append(
        createElement(
            'span',
            'agent-ticket-number',
            request.request_number
        )
    );

    // Display identifier and state on the same row
    top.append(
        ticketIdentifier,

        createElement(
            'span',
            `state-badge state-${stateClass(request.state)}`,
            request.state
        )
    );

    // Ticket title
    const title = createElement(
        'span',
        'agent-ticket-title',
        request.title
    );

    // Requester and category
    const requester = createElement(
        'span',
        'agent-ticket-requester',
        `${request.requester_name} · ${request.category}`
    );

    // Priority indicator
    const bottom = createElement(
        'span',
        'agent-ticket-bottom'
    );

    const priority = createElement(
        'span',
        'agent-ticket-priority'
    );

    priority.append(

        createElement(
            'span',
            `priority-dot priority-dot-${request.priority.toLowerCase()}`
        ),

        createElement(
            'span',
            '',
            `${request.priority} priority`
        )
    );

    // Assigned agent
    const assignment = createElement(
        'span',
        '',
        request.agent_name || 'Unassigned'
    );

    bottom.append(priority, assignment);

    // Creation date
    const date = createElement(
        'span',
        'agent-ticket-requester',
        `Created: ${formatDate(request.created_at)}`
    );

    content.append(
        title,
        requester,
        bottom,
        date
    );

    content.addEventListener('click', () => {

        selectAgentRequest(request.id);
    });

    // Assemble the card vertically
    row.append(top, content);

    card.append(row);

    return card;
}

// =========================================
// Persistent personal pin management
// =========================================

async function toggleRequestPin(requestId) {

    // Prevent overlapping pin operations
    if (pinOperationPending) {
        return;
    }

    pinOperationPending = true;

    showAgentMessage('agentError', '');
    showAgentMessage('agentMessage', '');

    const currentlyPinned =
        pinnedRequests.has(requestId);

    // Invalidate any older dashboard load
    dashboardLoadVersion++;

    // Disable pin controls during the operation
    document.querySelectorAll(
        '.pin-button'
    ).forEach(button => {

        button.disabled = true;
    });

    try {

        const method = currentlyPinned
            ? 'DELETE'
            : 'PUT';

        const result = await apiRequest(
            `/requests/${requestId}/pin`,
            method
        );

        // Update browser state after server success
        if (result.pinned) {

            pinnedRequests.add(requestId);

        } else {

            pinnedRequests.delete(requestId);
        }

        showAgentMessage(
            'agentMessage',
            result.message
        );

        // Reload authoritative database information
        await loadAgentDashboard();

    } catch (error) {

        handleAgentError(error);

    } finally {

        pinOperationPending = false;

        document.getElementById(
            'refreshButton'
        ).disabled = false;

        renderAgentQueue();
    }
}

// =========================================
// Queue empty states
// =========================================

function renderAgentEmptyState(isEmpty) {

    const container = document.getElementById(
        'agentEmptyState'
    );

    container.hidden = !isEmpty;

    container.replaceChildren();

    if (!isEmpty) {
        return;
    }

    const hasFilters =
        activeStateFilter !== 'All' ||
        activeAssignmentFilter !== 'All' ||
        agentSearchTerm.length > 0;

    const panel = createElement(
        'div',
        'empty-state'
    );

    const icon = createElement(
        'div',
        'empty-state-icon'
    );

    icon.setAttribute('aria-hidden', 'true');

    icon.innerHTML = `
        <svg
            width="38"
            height="38"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linejoin="round">

            <path d="M4 4h16l3 10v5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-5z"/>
            <path d="M1 14h6l2 3h6l2-3h6"/>

        </svg>
    `;

    panel.append(

        icon,

        createElement(
            'h3',
            '',
            hasFilters
                ? 'No matching requests'
                : 'All clear at Mission Control.'
        ),

        createElement(
            'p',
            '',
            hasFilters
                ? 'Try adjusting your search or filters to find the requests you need.'
                : 'New service requests will appear here when they are submitted.'
        )
    );

    if (hasFilters) {

        const clearButton = createElement(
            'button',
            'secondary-button',
            'Clear filters'
        );

        clearButton.addEventListener(
            'click',
            clearAgentFilters
        );

        panel.append(clearButton);
    }

    container.append(panel);
}

// =========================================
// Selected ticket workspace
// =========================================

function selectAgentRequest(id) {

    selectedRequestId =
        selectedRequestId === id
            ? null
            : id;

    renderAgentQueue();
}

// Render workspace in the appropriate location
function renderSelectedWorkspace() {

    const desktopContainer =
        document.getElementById(
            'desktopWorkspace'
        );

    desktopContainer.replaceChildren();

    // Remove previous mobile workspace
    document.querySelectorAll(
        '.agent-request-card .workspace-panel'
    ).forEach(panel => panel.remove());

    // No selected request
    if (selectedRequestId === null) {

        if (!mobileWorkspace.matches) {

            desktopContainer.append(
                createWorkspacePlaceholder()
            );
        }

        return;
    }

    const request = queueRequests.find(
        item => item.id === selectedRequestId
    );

    if (!request) {
        return;
    }

    const workspace =
        createTicketWorkspace(request);

    // Mobile and tablet: expand within selected card
    if (mobileWorkspace.matches) {

        const card = document.querySelector(
            `.agent-request-card[data-request-id="${request.id}"]`
        );

        if (card) {
            card.append(workspace);
        }

    // Desktop: display in right-side panel
    } else {

        desktopContainer.append(workspace);
    }
}

// Workspace placeholder
function createWorkspacePlaceholder() {

    const container = createElement(
        'div',
        'empty-state workspace-placeholder'
    );

    const icon = createElement(
        'div',
        'empty-state-icon'
    );

    icon.setAttribute('aria-hidden', 'true');

    icon.innerHTML = `
        <svg
            width="38"
            height="38"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round">

            <rect x="4" y="3" width="16" height="18" rx="2"/>
            <path d="M8 8h8M8 12h8M8 16h5"/>

        </svg>
    `;

    container.append(

        icon,

        createElement(
            'h3',
            '',
            'Select a service request'
        ),

        createElement(
            'p',
            '',
            'Choose a ticket from your queue to view its details and manage its progress.'
        )
    );

    return container;
}

// Construct a selected request workspace
function createTicketWorkspace(request) {

    const panel = createElement(
        'section',
        'workspace-panel'
    );

    // Workspace heading
    const header = createElement(
        'div',
        'workspace-header'
    );

    const heading = createElement('div');

    heading.append(

        createElement(
            'small',
            '',
            'REQUEST WORKSPACE'
        ),

        createElement(
            'strong',
            '',
            request.request_number
        )
    );

    const closeButton = createElement(
        'button',
        'workspace-close',
        '×'
    );

    closeButton.type = 'button';

    closeButton.setAttribute(
        'aria-label',
        'Close request workspace'
    );

    closeButton.addEventListener('click', () => {

        selectedRequestId = null;

        renderAgentQueue();
    });

    header.append(heading, closeButton);

    // Workspace content
    const content = createElement(
        'div',
        'workspace-content'
    );

    content.append(

        createElement(
            'span',
            `state-badge state-${stateClass(request.state)}`,
            request.state
        ),

        createElement(
            'h2',
            '',
            request.title
        ),

        createElement(
            'p',
            'detail-heading',
            'Description'
        ),

        createElement(
            'p',
            'request-description',
            request.description
        )
    );

    // Ticket metadata
    const details = createElement(
        'div',
        'detail-grid'
    );

    const fields = [

        ['Requester', request.requester_name],

        ['Assigned agent',
            request.agent_name || 'Unassigned'],

        ['Category', request.category],

        ['Priority', request.priority],

        ['Created',
            formatDate(request.created_at)],

        ['Last updated',
            formatDate(request.updated_at)]
    ];

    for (const [label, value] of fields) {

        const field = createElement('div');

        field.append(

            createElement(
                'p',
                'detail-heading',
                label
            ),

            createElement(
                'p',
                'detail-value',
                value
            )
        );

        details.append(field);
    }

    content.append(details);

    panel.append(header, content);

    return panel;
}

// =========================================
// Clear dashboard filters
// =========================================

async function clearAgentFilters() {

    activeStateFilter = 'All';
    activeAssignmentFilter = 'All';
    agentSearchTerm = '';

    selectedRequestId = null;

    document.getElementById(
        'agentSearch'
    ).value = '';

    document.getElementById(
        'assignmentFilter'
    ).value = 'All';

    document.getElementById(
        'stateFilter'
    ).value = 'All';

    await loadAgentDashboard();
}

// =========================================
// Dashboard initialization
// =========================================

async function initializeAgent() {

    agentUser = await initializeDashboard();

    if (!agentUser) {
        return;
    }

    // Request number search
    document.getElementById(
        'agentSearch'
    ).addEventListener('input', event => {

        agentSearchTerm =
            event.target.value.trim();

        renderAgentQueue();
    });

    // Assignment filter
    document.getElementById(
        'assignmentFilter'
    ).addEventListener('change', event => {

        activeAssignmentFilter =
            event.target.value;

        renderAgentQueue();
    });

    // State filter
    document.getElementById(
        'stateFilter'
    ).addEventListener('change', event => {

        changeStateFilter(
            event.target.value
        );
    });

    // Clear filters
    document.getElementById(
        'clearFiltersButton'
    ).addEventListener(
        'click',
        clearAgentFilters
    );

    // Manual refresh
    document.getElementById(
        'refreshButton'
    ).addEventListener('click', async () => {

        showAgentMessage('agentMessage', '');

        const success =
            await loadAgentDashboard();

        if (success) {

            showAgentMessage(
                'agentMessage',
                'Mission Control is up to date.'
            );
        }
    });

    // Adjust workspace when screen size changes
    mobileWorkspace.addEventListener(
        'change',
        renderSelectedWorkspace
    );

    // Initial dashboard data retrieval
    await loadAgentDashboard();
}

initializeAgent();