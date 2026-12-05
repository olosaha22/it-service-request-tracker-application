async function initializeRequester() {

    const user = await initializeDashboard();

    if (!user) {
        return;
    }

    // Requester-specific functionality goes here
}

initializeRequester();