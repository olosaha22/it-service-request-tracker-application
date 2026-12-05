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
let ticketOperationPending = false;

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

// Available agent lifecycle actions
const AGENT_ACTIONS = {
    'New': [
        {
            label: 'Start work',
            target: 'In Progress'
        }
    ],

    'In Progress': [
        {
            label: 'Place on hold',
            target: 'On Hold',
            noteLabel: 'Hold reason'
        },
        {
            label: 'Resolve request',
            target: 'Resolved',
            noteLabel: 'Resolution notes'
        }
    ],

    'On Hold': [
        {
            label: 'Resume work',
            target: 'In Progress'
        }
    ],

    'Resolved': [
        {
            label: 'Confirm & close',
            target: 'Closed'
        }
    ],

    'Closed': []
};

// =========================================
// Shared utility functions
// =========================================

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

// Create an action button
function actionButton(
    label,
    className = 'primary-button'
) {

    const button = createElement(
        'button',
        className,
        label
    );

    button.type = 'button';

    return button;
}

// =========================================
// Dashboard data retrieval
// =========================================

async function loadAgentDashboard() {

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

        // Use backend state filtering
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

    if (ticketOperationPending) {
        return;
    }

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

    // Group pin and request number together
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

    // Identifier and state on the same row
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

    // Prevent overlapping operations
    if (
        pinOperationPending ||
        ticketOperationPending
    ) {
        return;
    }

    pinOperationPending = true;

    showAgentMessage('agentError', '');
    showAgentMessage('agentMessage', '');

    const currentlyPinned =
        pinnedRequests.has(requestId);

    // Invalidate older dashboard loads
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

    if (ticketOperationPending) {
        return;
    }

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

// Move the current workspace without
// discarding an unfinished draft on resize
function relocateSelectedWorkspace() {

    const panel = document.querySelector(
        '.workspace-panel'
    );

    const desktop = document.getElementById(
        'desktopWorkspace'
    );

    if (
        !panel ||
        selectedRequestId === null
    ) {

        renderSelectedWorkspace();

        return;
    }

    if (mobileWorkspace.matches) {

        const card = document.querySelector(
            `.agent-request-card[data-request-id="${selectedRequestId}"]`
        );

        if (card) {

            card.append(panel);
        }

    } else {

        desktop.replaceChildren(panel);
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

// =========================================
// Construct selected request workspace
// =========================================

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

        if (ticketOperationPending) {
            return;
        }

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

        const fieldValue = createElement(
            'p',
            'detail-value',
            value
        );

        // Allow work notes to refresh this field
        if (label === 'Last updated') {

            fieldValue.id =
                `workspaceUpdatedAt-${request.id}`;
        }

        field.append(

            createElement(
                'p',
                'detail-heading',
                label
            ),

            fieldValue
        );

        details.append(field);
    }

    // Assemble complete workspace
    content.append(

        details,

        createElement(
            'hr',
            'section-divider'
        ),

        createAgentActions(request),

        createElement(
            'hr',
            'section-divider'
        ),

        createWorkNotesSection(request),

        createElement(
            'hr',
            'section-divider'
        ),

        createAgentHistorySection(request.id)
    );

    panel.append(header, content);

    return panel;
}

// =========================================
// Agent lifecycle actions
// =========================================

function createAgentActions(request) {

    const section = createElement(
        'section',
        'agent-actions-section'
    );

    section.append(
        createElement(
            'h3',
            'workspace-section-title',
            'Request actions'
        )
    );

    // Closed requests are read-only
    if (request.state === 'Closed') {

        section.append(
            createElement(
                'p',
                'read-only-message',
                'This request is closed and cannot be modified.'
            )
        );

        return section;
    }

    const buttons = createElement(
        'div',
        'agent-action-buttons'
    );

    const formContainer = createElement(
        'div'
    );

    const error = createElement(
        'div',
        'error-message'
    );

    error.hidden = true;

    error.setAttribute(
        'role',
        'alert'
    );

    // Allow self-assignment if unassigned
    if (request.agent_id === null) {

        const assign = actionButton(
            'Assign to me',
            'secondary-button'
        );

        assign.addEventListener(
            'click',
            async () => {

                error.hidden = true;

                try {

                    await executeTicketOperation(
                        request.id,
                        'assign'
                    );

                } catch (err) {

                    error.textContent =
                        err.message;

                    error.hidden = false;
                }
            }
        );

        buttons.append(assign);
    }

    // Display permitted lifecycle actions
    for (
        const action of
        AGENT_ACTIONS[request.state] || []
    ) {

        const button = actionButton(

            action.label,

            action.target === 'On Hold'
                ? 'hold-action-button'
                : 'primary-button'
        );

        button.addEventListener('click', () => {

            if (ticketOperationPending) {
                return;
            }

            error.hidden = true;

            formContainer.replaceChildren(
                createTransitionForm(
                    request,
                    action,
                    formContainer
                )
            );
        });

        buttons.append(button);
    }

    section.append(
        buttons,
        error,
        formContainer
    );

    return section;
}

// =========================================
// Lifecycle transition forms
// =========================================

function createTransitionForm(
    request,
    action,
    container
) {

    const form = createElement(
        'form',
        'agent-transition-form'
    );

    // Allow API to validate mandatory notes
    form.noValidate = true;

    const header = createElement(
        'div',
        'transition-form-header'
    );

    const close = actionButton(
        '×',
        'close-panel-button'
    );

    close.setAttribute(
        'aria-label',
        'Dismiss transition form'
    );

    close.addEventListener('click', () => {

        container.replaceChildren();
    });

    header.append(

        createElement(
            'h4',
            '',
            action.label
        ),

        close
    );

    form.append(header);

    let noteInput = null;
    let confirmation = null;

    // Closure requires requester confirmation
    if (action.target === 'Closed') {

        form.append(
            createElement(
                'p',
                'muted',
                'Only close this request after the requester has confirmed the issue is fixed.'
            )
        );

        const label = createElement(
            'label',
            'confirmation-label'
        );

        confirmation = document.createElement(
            'input'
        );

        confirmation.type = 'checkbox';

        label.append(

            confirmation,

            createElement(
                'span',
                '',
                'I confirm that the requester has verified the issue is fixed.'
            )
        );

        form.append(label);

    } else {

        // Mandatory or optional transition notes
        const group = createElement(
            'div',
            'form-group'
        );

        const label = createElement(
            'label',
            '',
            action.noteLabel
                ? `${action.noteLabel} *`
                : 'Additional notes (optional)'
        );

        noteInput = document.createElement(
            'textarea'
        );

        noteInput.id =
            `transitionNote-${request.id}`;

        noteInput.rows = 4;
        noteInput.maxLength = 5000;

        noteInput.required =
            Boolean(action.noteLabel);

        noteInput.placeholder =
            action.noteLabel
                ? `Enter ${action.noteLabel.toLowerCase()}...`
                : 'Enter additional information...';

        label.htmlFor = noteInput.id;

        group.append(label, noteInput);

        form.append(

            group,

            createElement(
                'p',
                'transition-note-hint',
                'These notes are visible to the requester in activity history.'
            )
        );
    }

    // Inline error feedback
    const error = createElement(
        'div',
        'error-message'
    );

    error.hidden = true;

    error.setAttribute(
        'role',
        'alert'
    );

    // Form buttons
    const buttons = createElement(
        'div',
        'button-group'
    );

    const submit = actionButton(
        'Confirm update'
    );

    submit.type = 'submit';

    const cancel = actionButton(
        'Cancel',
        'secondary-button'
    );

    cancel.addEventListener('click', () => {

        container.replaceChildren();
    });

    buttons.append(
        submit,
        cancel
    );

    form.append(
        error,
        buttons
    );

    // Require explicit confirmation before closure
    if (confirmation) {

        submit.disabled = true;

        confirmation.addEventListener(
            'change',
            () => {

                submit.disabled =
                    !confirmation.checked;
            }
        );
    }

    // Submit lifecycle transition
    form.addEventListener(
        'submit',
        async event => {

            event.preventDefault();

            if (
                ticketOperationPending ||
                (
                    confirmation &&
                    !confirmation.checked
                )
            ) {
                return;
            }

            error.hidden = true;

            const data = {
                state: action.target
            };

            if (noteInput) {

                data.note = noteInput.value;
            }

            if (confirmation) {

                data.confirmed =
                    confirmation.checked;
            }

            try {

                await executeTicketOperation(
                    request.id,
                    'state',
                    data
                );

            } catch (err) {

                error.textContent =
                    err.message;

                error.hidden = false;
            }
        }
    );

    return form;
}

// =========================================
// Ticket operation locking
// =========================================

// Lock current workspace and queue during
// a write operation. Preserve original
// disabled states so failed operations can
// be corrected and retried.
function lockTicketControls() {

    const controls = Array.from(
        document.querySelectorAll(

            '.workspace-panel button, ' +
            '.workspace-panel textarea, ' +
            '.workspace-panel input, ' +
            '.agent-card-content, ' +
            '.pin-button, ' +
            '.state-counter, ' +
            '#refreshButton, ' +
            '#agentSearch, ' +
            '#assignmentFilter, ' +
            '#stateFilter, ' +
            '#clearFiltersButton, ' +
            '#agentEmptyState button'
        )
    );

    const original = controls.map(
        control => control.disabled
    );

    controls.forEach(control => {

        control.disabled = true;
    });

    return () => {

        controls.forEach((control, i) => {

            control.disabled = original[i];
        });
    };
}

// =========================================
// Execute assignment or lifecycle operation
// =========================================

async function executeTicketOperation(
    requestId,
    operation,
    data
) {

    if (
        ticketOperationPending ||
        pinOperationPending ||
        document.getElementById(
            'refreshButton'
        ).disabled
    ) {
        return;
    }

    ticketOperationPending = true;

    const unlock = lockTicketControls();

    // Invalidate older dashboard responses
    dashboardLoadVersion++;

    showAgentMessage('agentError', '');
    showAgentMessage('agentMessage', '');

    try {

        const result = await apiRequest(

            `/requests/${requestId}/${operation}`,

            'PATCH',

            data
        );

        const updated = result.request;

        // Update local request information
        allAgentRequests = allAgentRequests.map(
            item => item.id === requestId
                ? updated
                : item
        );

        queueRequests = queueRequests.map(
            item => item.id === requestId
                ? updated
                : item
        );

        // Backend automatically unpins closed tickets
        if (updated.state === 'Closed') {

            pinnedRequests.delete(requestId);
        }

        showAgentMessage(
            'agentMessage',
            result.message
        );

        // Render mutation response immediately
        renderStateCounters();
        renderAgentQueue();

        // Reconcile with authoritative database state
        await loadAgentDashboard();

    } catch (err) {

        if (err.status === 401) {

            window.location.replace('/');
        }

        throw err;

    } finally {

        ticketOperationPending = false;

        unlock();

        document.getElementById(
            'refreshButton'
        ).disabled = false;
    }
}

// =========================================
// Internal work notes
// =========================================

function createWorkNotesSection(request) {

    const section = createElement(
        'section',
        'work-notes-section'
    );

    const header = createElement(
        'div',
        'work-notes-header'
    );

    const title = createElement(
        'h3',
        'workspace-section-title',
        'Work notes'
    );

    const count = createElement(
        'span',
        'work-notes-count',
        ''
    );

    const group = createElement(
        'div',
        'work-notes-heading-group'
    );

    group.append(
        title,
        count
    );

    header.append(

        group,

        createElement(
            'span',
            'internal-notes-label',
            'Internal only'
        )
    );

    section.append(header);

    // Container for existing notes
    const list = createElement(
        'div',
        'work-notes-list'
    );

    // Only non-closed tickets accept work notes
    if (request.state !== 'Closed') {

        section.append(
            createWorkNoteForm(
                request,
                list,
                count
            )
        );

    } else {

        section.append(
            createElement(
                'p',
                'read-only-message',
                'Closed request — existing work notes are available for reference.'
            )
        );
    }

    section.append(list);

    // Retrieve existing notes
    loadWorkNotes(
        request.id,
        list,
        count
    );

    return section;
}

// =========================================
// Work note creation form
// =========================================

function createWorkNoteForm(
    request,
    list,
    count
) {

    const form = createElement(
        'form',
        'work-note-form'
    );

    const input = document.createElement(
        'textarea'
    );

    input.rows = 4;
    input.maxLength = 5000;
    input.required = true;

    input.setAttribute(
        'aria-label',
        'Internal work note'
    );

    input.placeholder =
        'Document troubleshooting steps, findings or next steps...';

    // Character counter
    const counter = createElement(
        'span',
        'work-note-character-count',
        '0 / 5000'
    );

    const submit = actionButton(
        '+ Add work note'
    );

    submit.type = 'submit';
    submit.disabled = true;

    const footer = createElement(
        'div',
        'work-note-form-footer'
    );

    footer.append(
        counter,
        submit
    );

    // Inline error feedback
    const error = createElement(
        'div',
        'error-message'
    );

    error.hidden = true;

    error.setAttribute(
        'role',
        'alert'
    );

    // Inline success feedback
    const success = createElement(
        'div',
        'work-note-success'
    );

    success.hidden = true;

    success.setAttribute(
        'role',
        'status'
    );

    form.append(

        createElement(
            'p',
            'work-note-privacy-notice',
            'Work notes are only visible to IT agents.'
        ),

        input,
        error,
        success,
        footer
    );

    // Update counter and button availability
    function updateInput() {

        counter.textContent =
            `${input.value.length} / 5000`;

        submit.disabled =
            ticketOperationPending ||
            !input.value.trim() ||
            input.value.length > 5000;
    }

    input.addEventListener('input', () => {

        updateInput();

        error.hidden = true;
        success.hidden = true;
    });

    // Submit internal work note
    form.addEventListener(
        'submit',
        async event => {

            event.preventDefault();

            if (
                ticketOperationPending ||
                pinOperationPending ||
                document.getElementById(
                    'refreshButton'
                ).disabled ||
                !input.value.trim()
            ) {
                return;
            }

            ticketOperationPending = true;

            const unlock = lockTicketControls();

            dashboardLoadVersion++;

            error.hidden = true;
            success.hidden = true;

            submit.textContent =
                'Adding note...';

            try {

                const result = await apiRequest(

                    `/requests/${request.id}/work-notes`,

                    'POST',

                    {
                        note: input.value
                    }
                );

                // Clear submitted draft
                input.value = '';

                success.textContent =
                    result.message;

                success.hidden = false;

                // Retrieve saved notes
                await loadWorkNotes(
                    request.id,
                    list,
                    count
                );

                // Refresh last-updated timestamp
                await refreshWorkNoteRequest(
                    request.id
                );

            } catch (err) {

                if (err.status === 401) {

                    window.location.replace('/');
                }

                error.textContent =
                    err.message;

                error.hidden = false;

            } finally {

                ticketOperationPending = false;

                unlock();

                document.getElementById(
                    'refreshButton'
                ).disabled = false;

                submit.textContent =
                    '+ Add work note';

                updateInput();
            }
        }
    );

    return form;
}

// =========================================
// Refresh request metadata after work note
// =========================================

async function refreshWorkNoteRequest(requestId) {

    try {

        const { request } = await apiRequest(
            `/requests/${requestId}`
        );

        // Update only the affected timestamp
        // without overwriting lifecycle information
        const update = item =>
            item.id === requestId
                ? {
                    ...item,
                    updated_at: request.updated_at
                }
                : item;

        allAgentRequests =
            allAgentRequests.map(update);

        queueRequests =
            queueRequests.map(update);

        const timestamp = document.getElementById(
            `workspaceUpdatedAt-${requestId}`
        );

        if (timestamp) {

            timestamp.textContent =
                formatDate(request.updated_at);
        }

    } catch (err) {

        if (err.status === 401) {

            window.location.replace('/');

        } else {

            // The note was already saved successfully
            console.error(
                'Note saved; unable to refresh request timestamp:',
                err
            );
        }
    }
}

// =========================================
// Retrieve internal work notes
// =========================================

async function loadWorkNotes(
    requestId,
    container,
    count
) {

    container.replaceChildren(

        createElement(
            'p',
            'muted',
            'Loading work notes...'
        )
    );

    try {

        const { workNotes } = await apiRequest(
            `/requests/${requestId}/work-notes`
        );

        count.textContent =
            `(${workNotes.length})`;

        renderWorkNotes(
            workNotes,
            container
        );

    } catch (err) {

        if (err.status === 401) {

            window.location.replace('/');

            return;
        }

        count.textContent = '';

        const retry = actionButton(
            'Retry',
            'secondary-button'
        );

        retry.addEventListener('click', () => {

            loadWorkNotes(
                requestId,
                container,
                count
            );
        });

        container.replaceChildren(

            createElement(
                'p',
                'error-message',
                'Unable to retrieve work notes.'
            ),

            retry
        );
    }
}

// =========================================
// Render internal work notes
// =========================================

function renderWorkNotes(notes, container) {

    container.replaceChildren();

    // Empty state
    if (!notes.length) {

        const empty = createElement(
            'div',
            'work-notes-empty'
        );

        empty.append(

            createElement(
                'strong',
                '',
                'No work notes yet.'
            ),

            createElement(
                'p',
                '',
                'Internal troubleshooting notes will appear here.'
            )
        );

        container.append(empty);

        return;
    }

    // Render notes in API-provided order
    for (const note of notes) {

        const card = createElement(
            'article',
            'work-note-card'
        );

        const header = createElement(
            'div',
            'work-note-card-header'
        );

        // Author initials
        const initials = note.author_name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(name => name[0])
            .join('')
            .toUpperCase();

        const avatar = createElement(
            'span',
            'work-note-avatar',
            initials
        );

        avatar.setAttribute(
            'aria-hidden',
            'true'
        );

        // Author and timestamp
        const author = createElement(
            'div',
            'work-note-author-details'
        );

        author.append(

            createElement(
                'span',
                'work-note-author',
                note.author_name
            ),

            createElement(
                'span',
                'work-note-date',
                formatDate(note.created_at)
            )
        );

        header.append(
            avatar,
            author
        );

        // Note content
        card.append(

            header,

            createElement(
                'p',
                'work-note-content',
                note.note
            )
        );

        container.append(card);
    }
}

// =========================================
// Request lifecycle activity history
// =========================================

function createAgentHistorySection(requestId) {

    const section = createElement(
        'section',
        'agent-history-section'
    );

    const container = createElement(
        'div',
        'agent-history-container'
    );

    section.append(

        createElement(
            'h3',
            'workspace-section-title',
            'Activity history'
        ),

        container
    );

    // Retrieve lifecycle history
    loadAgentHistory(
        requestId,
        container
    );

    return section;
}

// =========================================
// Retrieve activity history
// =========================================

async function loadAgentHistory(
    requestId,
    container
) {

    container.replaceChildren(

        createElement(
            'p',
            'muted',
            'Loading activity history...'
        )
    );

    try {

        const { history } = await apiRequest(
            `/requests/${requestId}/history`
        );

        container.replaceChildren(
            createAgentHistoryTimeline(history)
        );

    } catch (err) {

        if (err.status === 401) {

            window.location.replace('/');

            return;
        }

        const retry = actionButton(
            'Retry',
            'secondary-button'
        );

        retry.addEventListener('click', () => {

            loadAgentHistory(
                requestId,
                container
            );
        });

        container.replaceChildren(

            createElement(
                'p',
                'error-message',
                'Unable to load activity history.'
            ),

            retry
        );
    }
}

// =========================================
// Render activity history timeline
// =========================================

function createAgentHistoryTimeline(history) {

    const list = createElement(
        'ol',
        'history-list'
    );

    if (!history.length) {

        list.append(
            createElement(
                'li',
                'muted',
                'No activity has been recorded.'
            )
        );
    }

    for (const entry of history) {

        const item = createElement(
            'li',
            'history-item'
        );

        const transition = entry.previous_state
            ? `${entry.previous_state} → ${entry.new_state}`
            : 'Request submitted';

        item.append(

            createElement(
                'div',
                'history-transition',
                transition
            ),

            createElement(
                'div',
                'history-meta',
                `${entry.changed_by_name} · ${entry.changed_by_role}`
            ),

            createElement(
                'div',
                'history-meta',
                formatDate(entry.changed_at)
            )
        );

        // Display transition notes when available
        if (entry.note) {

            item.append(
                createElement(
                    'p',
                    'history-note',
                    entry.note
                )
            );
        }

        list.append(item);
    }

    return list;
}

// =========================================
// Clear dashboard filters
// =========================================

async function clearAgentFilters() {

    if (ticketOperationPending) {
        return;
    }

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

        if (ticketOperationPending) {
            return;
        }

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
        relocateSelectedWorkspace
    );

    // Initial dashboard data retrieval
    await loadAgentDashboard();
}

initializeAgent();