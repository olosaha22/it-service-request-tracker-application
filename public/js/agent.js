async function initializeAgent() {

    const user = await initializeDashboard();

    if (!user) {
        return;
    }

    // Agent-specific functionality goes here
}

initializeAgent();