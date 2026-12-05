// Verify the user's authentication and dashboard role
async function initializeDashboard() {

    try {

        const result = await apiRequest('/auth/me');

        const user = result.user;

        const requiredRole =
            document.body.dataset.role;

        // Redirect users to the correct dashboard
        if (user.role !== requiredRole) {

            const destination =
                user.role === 'Agent'
                    ? '/agent.html'
                    : '/requester.html';

            window.location.replace(destination);

            return null;
        }

        // Display authenticated user information
        document.getElementById(
            'userName'
        ).textContent = user.name;

        // Register logout functionality
        document.getElementById(
            'logoutButton'
        ).addEventListener('click', logout);

        // Reveal the authenticated dashboard
        document.body.hidden = false;

        return user;

    } catch (error) {

        if (error.status === 401) {

            window.location.replace('/');

        } else {

            document.body.hidden = false;

            document.querySelector('main')
                .textContent =
                'Unable to load the dashboard. Please refresh.';

            console.error(error);
        }

        return null;
    }
}

// Terminate the authenticated session
async function logout() {

    try {

        await apiRequest(
            '/auth/logout',
            'POST'
        );

        window.location.replace('/');

    } catch (error) {

        if (error.status === 401) {

            window.location.replace('/');

        } else {

            alert('Unable to sign out. Please try again.');
        }
    }
}