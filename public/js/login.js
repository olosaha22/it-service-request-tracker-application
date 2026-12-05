const loginForm = document.getElementById(
    'loginForm'
);

const loginError = document.getElementById(
    'loginError'
);

const loginButton = document.getElementById(
    'loginButton'
);

// Redirect users to their role-specific dashboard
function redirectToDashboard(user) {

    if (user.role === 'Requester') {

        window.location.replace('/requester.html');

    } else if (user.role === 'Agent') {

        window.location.replace('/agent.html');

    } else {

        throw new Error('Unsupported user role.');
    }
}

// Handle login form submission
loginForm.addEventListener(
    'submit',
    async (event) => {

        // Prevent traditional form submission
        event.preventDefault();

        loginError.hidden = true;

        loginButton.disabled = true;
        loginButton.textContent = 'Signing in...';

        const email = document
            .getElementById('email')
            .value.trim();

        const password = document
            .getElementById('password')
            .value;

        try {

            const result = await apiRequest(
                '/auth/login',
                'POST',
                {
                    email,
                    password
                }
            );

            redirectToDashboard(result.user);

        } catch (error) {

            loginError.textContent = error.message;
            loginError.hidden = false;

        } finally {

            loginButton.disabled = false;
            loginButton.textContent = 'Sign in →';
        }
    }
);

// Redirect users who are already authenticated
async function checkExistingSession() {

    try {

        const result = await apiRequest('/auth/me');

        redirectToDashboard(result.user);

    } catch (error) {

        // An unauthenticated user can remain here
        if (error.status !== 401) {
            console.error(error);
        }
    }
}

checkExistingSession();