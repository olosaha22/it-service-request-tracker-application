const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/userRepository');

// Authenticate a user using email and password
async function authenticate(email, password) {

    const user = userRepository.findByEmail(email);

    // Check whether the user exists
    if (!user) {
        return null;
    }

    // Compare submitted password against stored hash
    const passwordMatches = await bcrypt.compare(
        password,
        user.password_hash
    );

    // Reject invalid passwords
    if (!passwordMatches) {
        return null;
    }

    // Return authenticated user without sensitive data
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    };
}

module.exports = {
    authenticate
};