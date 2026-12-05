let requesterUser = null;
let allRequests = [];
let selectedTab = 'Open';
let searchTerm = '';

// Create DOM elements without injecting HTML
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

// Convert SQLite UTC timestamps to local browser time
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

// Generate the CSS class associated with a state
function getStateClass(state) {

    return 'state-' +
        state.toLowerCase().replace(/\s+/g, '-');
}

// Display or hide a feedback message
function showMessage(id, message) {

    const element = document.getElementById(id);

    element.textContent = message || '';
    element.hidden = !message;
}

// Handle dashboard errors
function handleDashboardError(error) {

    if (error.status === 401) {
        window.location.replace('/');
        return;
    }

    showMessage('dashboardError', error.message);
}

// Retrieve all requests belonging to the current user
async function loadRequests() {

    try {

        showMessage('dashboardError', '');

        const result = await apiRequest('/requests');

        allRequests = result.requests;

        updateRequestCounts();
        renderRequests();

    } catch (error) {

        handleDashboardError(error);
    }
}

// Calculate Open and Closed totals
function updateRequestCounts() {

    const openCount = allRequests.filter(
        request => request.state !== 'Closed'
    ).length;

    const closedCount = allRequests.filter(
        request => request.state === 'Closed'
    ).length;

    document.getElementById(
        'openCount'
    ).textContent = openCount;

    document.getElementById(
        'closedCount'
    ).textContent = closedCount;
}

// Change the active navigation section
function selectTab(tab) {

    selectedTab = tab;

    const openTab = document.getElementById('openTab');

    const closedTab = document.getElementById(
        'closedTab'
    );

    openTab.classList.toggle(
        'active',
        tab === 'Open'
    );

    closedTab.classList.toggle(
        'active',
        tab === 'Closed'
    );

    openTab.setAttribute(
        'aria-pressed',
        String(tab === 'Open')
    );

    closedTab.setAttribute(
        'aria-pressed',
        String(tab === 'Closed')
    );

    document.getElementById(
        'requestListDescription'
    ).textContent = tab === 'Open'
        ? 'Your active requests and requests awaiting confirmation.'
        : 'Your completed and closed service requests.';

    renderRequests();
}

// Display an appropriate empty state
function createEmptyState(hasSearch) {

    const container = createElement(
        'div',
        'empty-state'
    );

    // Create a decorative SVG icon
    const iconContainer = createElement(
        'div',
        'empty-state-icon'
    );

    iconContainer.setAttribute(
        'aria-hidden',
        'true'
    );

    // These SVG strings contain only static markup
    if (hasSearch) {

        iconContainer.innerHTML = `
            <svg
                width="38"
                height="38"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round">

                <circle cx="10" cy="10" r="6"/>
                <path d="m14.5 14.5 5 5"/>
                <path d="m8 8 4 4"/>
                <path d="m12 8-4 4"/>

            </svg>
        `;

    } else {

        iconContainer.innerHTML = `
            <svg
                width="38"
                height="38"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round">

                <path d="M4 4h16l3 10v5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-5z"/>

                <path d="M1 14h6l2 3h6l2-3h6"/>

            </svg>
        `;
    }

    container.append(iconContainer);

    let heading;
    let description;

    // Search returned no results
    if (hasSearch) {

        heading = 'No matching requests';

        description =
            'We couldn\'t find a request matching that number. ' +
            'Try searching for a different request number.';

    // No open requests
    } else if (selectedTab === 'Open') {

        heading = 'Looks like you have no tickets here.';

        description =
            'You\'re all caught up! Any new or active ' +
            'service requests will appear here.';

    // No closed requests
    } else {

        heading = 'Looks like you have no tickets here.';

        description =
            'Once your service requests are closed, ' +
            'you\'ll find them here.';
    }

    container.append(
        createElement('h3', '', heading),
        createElement('p', '', description)
    );

    // Allow students to quickly clear a search
    if (hasSearch) {

        const clearButton = createElement(
            'button',
            'secondary-button',
            'Clear search'
        );

        clearButton.addEventListener('click', () => {

            searchTerm = '';

            document.getElementById(
                'requestSearch'
            ).value = '';

            renderRequests();
        });

        container.append(clearButton);
    }

    return container;
}

// Display requests matching the selected tab and search
function renderRequests() {

    const container = document.getElementById(
        'requestList'
    );

    container.replaceChildren();

    // Filter requests by Open or Closed
    const tabRequests = allRequests.filter(
        request => selectedTab === 'Open'
            ? request.state !== 'Closed'
            : request.state === 'Closed'
    );

    // Further filter by request number
    const visibleRequests = tabRequests.filter(
        request => request.request_number
            .toLowerCase()
            .includes(searchTerm.toLowerCase())
    );

    // No requests to display
    if (visibleRequests.length === 0) {

        container.append(
            createEmptyState(
                searchTerm.length > 0 &&
                tabRequests.length > 0
            )
        );

        return;
    }

    // Display matching requests
    for (const request of visibleRequests) {

        container.append(
            createRequestCard(request)
        );
    }
}

// Construct the summary and expandable area
function createRequestCard(request) {

    const card = createElement(
        'details',
        'request-card'
    );

    const summary = createElement('summary');

    // Request number and state
    const topRow = createElement(
        'div',
        'request-summary-top'
    );

    topRow.append(
        createElement(
            'span',
            'request-number',
            request.request_number
        ),

        createElement(
            'span',
            `state-badge ${getStateClass(request.state)}`,
            request.state
        )
    );

    // Request title
    const titleRow = createElement(
        'div',
        'request-title-row'
    );

    const expandIcon = createElement(
        'span',
        'expand-icon',
        '⌄'
    );

    expandIcon.setAttribute('aria-hidden', 'true');

    titleRow.append(
        createElement(
            'h3',
            'request-title',
            request.title
        ),
        expandIcon
    );

    // Category, priority and date
    const metadata = createElement(
        'div',
        'request-meta'
    );

    metadata.append(
        createElement(
            'span',
            '',
            request.category
        ),

        createElement(
            'span',
            request.priority === 'High'
                ? 'priority-high'
                : '',
            `${request.priority} priority`
        ),

        createElement(
            'span',
            'request-date',
            formatDate(request.created_at)
        )
    );

    summary.append(topRow, titleRow, metadata);

    const details = createElement(
        'div',
        'request-details'
    );

    card.append(summary, details);

    // Retrieve details and history when expanded
    let loaded = false;
    let loading = false;

    card.addEventListener('toggle', async () => {

        if (!card.open || loaded || loading) {
            return;
        }

        loading = true;

        details.textContent = 'Loading request details...';

        try {

            await loadRequestDetails(
                request.id,
                details
            );

            loaded = true;

        } catch (error) {

            details.replaceChildren(
                createElement(
                    'p',
                    'error-message',
                    error.message
                )
            );

            if (error.status === 401) {
                window.location.replace('/');
            }

        } finally {

            loading = false;
        }
    });

    return card;
}

// Retrieve an individual request and its history
async function loadRequestDetails(id, container) {

    const [requestResult, historyResult] =
        await Promise.all([
            apiRequest(`/requests/${id}`),
            apiRequest(`/requests/${id}/history`)
        ]);

    const request = requestResult.request;
    const history = historyResult.history;

    container.replaceChildren();

    // Description
    container.append(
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

    // Additional request information
    const detailGrid = createElement(
        'div',
        'detail-grid'
    );

    const fields = [
        ['Requester', request.requester_name],
        ['Assigned agent', request.agent_name || 'Unassigned'],
        ['Created', formatDate(request.created_at)],
        ['Last updated', formatDate(request.updated_at)]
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

        detailGrid.append(field);
    }

    container.append(
        detailGrid,
        createElement('hr', 'section-divider'),
        createElement('h3', '', 'Request activity'),
        createHistoryTimeline(history)
    );

    // Resolved requests can be closed or reopened
    if (request.state === 'Resolved') {

        container.append(
            createResolutionPanel(request)
        );
    }
}

// Construct the request history timeline
function createHistoryTimeline(history) {

    const list = createElement(
        'ol',
        'history-list'
    );

    if (history.length === 0) {

        list.append(
            createElement(
                'li',
                'muted',
                'No activity recorded.'
            )
        );

        return list;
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
                `${entry.changed_by_name} · ${formatDate(entry.changed_at)}`
            )
        );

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

// Construct actions available for resolved requests
function createResolutionPanel(request) {

    const panel = createElement(
        'section',
        'resolution-panel'
    );

    panel.append(
        createElement(
            'h3',
            '',
            'Has your issue been fixed?'
        ),

        createElement(
            'p',
            'muted',
            'Confirm the resolution or reopen your request if the issue persists.'
        )
    );

    // Explicit requester confirmation
    const confirmationLabel = createElement(
        'label',
        'confirmation-label'
    );

    const confirmation = document.createElement(
        'input'
    );

    confirmation.type = 'checkbox';

    confirmationLabel.append(
        confirmation,

        createElement(
            'span',
            '',
            'I confirm that my issue has been fixed.'
        )
    );

    const buttons = createElement(
        'div',
        'button-group'
    );

    const closeButton = createElement(
        'button',
        'primary-button',
        'Confirm & close'
    );

    closeButton.disabled = true;

    confirmation.addEventListener('change', () => {

        closeButton.disabled = !confirmation.checked;
    });

    const reopenButton = createElement(
        'button',
        'secondary-button',
        'Reopen request'
    );

    buttons.append(closeButton, reopenButton);

    // Reopen reason
    const reopenForm = createElement(
        'div',
        'reopen-form'
    );

    reopenForm.hidden = true;

    const reasonLabel = createElement(
        'label',
        'detail-heading',
        'Why are you reopening this request?'
    );

    const reason = document.createElement('textarea');

    reason.id = `reopenReason-${request.id}`;
    reason.rows = 3;
    reason.maxLength = 5000;
    reason.placeholder = 'Describe the remaining issue';

    reasonLabel.htmlFor = reason.id;

    const submitReopen = createElement(
        'button',
        'primary-button',
        'Submit reopen request'
    );

    reopenForm.append(
        reasonLabel,
        reason,
        submitReopen
    );

    const errorMessage = createElement(
        'p',
        'error-message'
    );

    errorMessage.hidden = true;
    errorMessage.setAttribute('role', 'alert');

    panel.append(
        confirmationLabel,
        buttons,
        reopenForm,
        errorMessage
    );

    let busy = false;

    // Shared transition handler
    async function submitTransition(data) {

        if (busy) {
            return;
        }

        busy = true;

        errorMessage.hidden = true;

        confirmation.disabled = true;
        closeButton.disabled = true;
        reopenButton.disabled = true;
        submitReopen.disabled = true;

        try {

            await apiRequest(
                `/requests/${request.id}/state`,
                'PATCH',
                data
            );

            showMessage(
                'dashboardMessage',
                data.state === 'Closed'
                    ? `${request.request_number} has been closed.`
                    : `${request.request_number} has been reopened.`
            );

            await loadRequests();

        } catch (error) {

            if (error.status === 401) {

                window.location.replace('/');

            } else {

                errorMessage.textContent = error.message;
                errorMessage.hidden = false;
            }

        } finally {

            busy = false;

            confirmation.disabled = false;
            closeButton.disabled = !confirmation.checked;
            reopenButton.disabled = false;
            submitReopen.disabled = false;
        }
    }

    // Close the request
    closeButton.addEventListener('click', () => {

        submitTransition({
            state: 'Closed',
            confirmed: confirmation.checked
        });
    });

    // Reveal the reopen reason field
    reopenButton.addEventListener('click', () => {

        reopenForm.hidden = !reopenForm.hidden;

        if (!reopenForm.hidden) {
            reason.focus();
        }
    });

    // Reopen the request
    submitReopen.addEventListener('click', () => {

        submitTransition({
            state: 'In Progress',
            note: reason.value
        });
    });

    return panel;
}

// Display or hide the request creation form
function toggleCreateRequestForm(show) {

    const panel = document.getElementById(
        'createRequestPanel'
    );

    panel.hidden = !show;

    showMessage('createRequestError', '');

    if (show) {

        document.getElementById(
            'requestTitle'
        ).focus();
    }
}

// Submit a new service request
async function submitNewRequest(event) {

    event.preventDefault();

    const form = event.currentTarget;

    const submitButton = document.getElementById(
        'submitRequestButton'
    );

    showMessage('createRequestError', '');
    showMessage('dashboardMessage', '');

    submitButton.disabled = true;
    submitButton.textContent = 'Submitting...';

    // Convert the form fields into a JavaScript object
    const formData = new FormData(form);

    const requestData = Object.fromEntries(formData);

    try {

        const result = await apiRequest(
            '/requests',
            'POST',
            requestData
        );

        form.reset();

        toggleCreateRequestForm(false);

        selectedTab = 'Open';

        searchTerm = '';

        document.getElementById(
            'requestSearch'
        ).value = '';

        showMessage(
            'dashboardMessage',
            `${result.request.request_number} was submitted successfully.`
        );

        await loadRequests();

        selectTab('Open');

    } catch (error) {

        if (error.status === 401) {

            window.location.replace('/');

        } else {

            showMessage(
                'createRequestError',
                error.message
            );
        }

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = 'Submit request';
    }
}
// Initialize the authenticated requester dashboard
async function initializeRequester() {

    requesterUser = await initializeDashboard();

    if (!requesterUser) {
        return;
    }

    document.getElementById(
        'welcomeMessage'
    ).textContent = `Welcome back, ${requesterUser.name}.`;

    // Navigation
    document.getElementById(
        'openTab'
    ).addEventListener('click', () => {
        selectTab('Open');
    });

    document.getElementById(
        'closedTab'
    ).addEventListener('click', () => {
        selectTab('Closed');
    });

    // Request creation controls
    document.getElementById(
        'newRequestButton'
    ).addEventListener('click', () => {
        toggleCreateRequestForm(true);
    });

    document.getElementById(
        'cancelRequestButton'
    ).addEventListener('click', () => {
        toggleCreateRequestForm(false);
    });

    // Close the new request panel using the X button
    document.getElementById(
        'closeRequestButton'
    ).addEventListener('click', () => {

        toggleCreateRequestForm(false);
    });

    document.getElementById(
        'createRequestForm'
    ).addEventListener('submit', submitNewRequest);

    // Filter requests as the user types
    document.getElementById(
        'requestSearch'
    ).addEventListener('input', (event) => {

        searchTerm = event.target.value.trim();

        renderRequests();
    });

    // Open requests are shown by default
    await loadRequests();
}

initializeRequester();