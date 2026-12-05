// Shared REST API communication helper

async function apiRequest(
    endpoint,
    method = 'GET',
    data = undefined
) {

    const options = {
        method: method,

        credentials: 'same-origin',

        headers: {
            'Accept': 'application/json'
        }
    };

    // Include a JSON body when required
    if (data !== undefined) {

        options.headers['Content-Type'] =
            'application/json';

        options.body = JSON.stringify(data);
    }

    // Send the HTTP request
    const response = await fetch(
        `/api${endpoint}`,
        options
    );

    const result = await response.json();

    // Convert unsuccessful responses into errors
    if (!response.ok) {

        const error = new Error(
            result.error || 'Request failed.'
        );

        error.status = response.status;

        throw error;
    }

    return result;
}