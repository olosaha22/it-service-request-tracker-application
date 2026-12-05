const AppError = require('../utils/AppError');

// Define all permitted lifecycle transitions
const TRANSITIONS = {
    'New': {
        'In Progress': {
            roles: ['Agent'],
            requiresNote: false
        }
    },

    'In Progress': {
        'On Hold': {
            roles: ['Agent'],
            requiresNote: true,
            noteLabel: 'Hold reason'
        },
        'Resolved': {
            roles: ['Agent'],
            requiresNote: true,
            noteLabel: 'Resolution notes'
        }
    },

    'On Hold': {
        'In Progress': {
            roles: ['Agent'],
            requiresNote: false
        }
    },

    'Resolved': {
        'Closed': {
            roles: ['Requester', 'Agent'],
            requiresNote: false,
            requiresConfirmation: true
        },
        'In Progress': {
            roles: ['Requester'],
            requiresNote: true,
            noteLabel: 'Reopen reason'
        }
    },

    'Closed': {}
};

// Validate a proposed state transition
function validateTransition(request, user, data) {

    const {
        state,
        note,
        confirmed
    } = data || {};

    // Closed is a terminal state
    if (request.state === 'Closed') {
        throw new AppError(
            'Closed requests cannot be modified.',
            400
        );
    }

    if (typeof state !== 'string') {
        throw new AppError(
            'A valid target state is required.',
            400
        );
    }

    // Retrieve the permitted transitions
    const allowedTransitions = TRANSITIONS[request.state];

    // Reject unsupported transitions
    if (
        !allowedTransitions ||
        !Object.hasOwn(allowedTransitions, state)
    ) {
        throw new AppError(
            `Invalid state transition from ${request.state} to ${state}.`,
            400
        );
    }

    const rule = allowedTransitions[state];

    // Verify role permissions
    if (!rule.roles.includes(user.role)) {
        throw new AppError(
            'You do not have permission to perform this transition.',
            403
        );
    }

    // Verify requester ownership
    if (
        user.role === 'Requester' &&
        request.requester_id !== user.id
    ) {
        throw new AppError(
            'You do not own this request.',
            403
        );
    }

    // Validate optional and mandatory notes
    if (
        note !== undefined &&
        note !== null &&
        typeof note !== 'string'
    ) {
        throw new AppError(
            'Notes must be provided as text.',
            400
        );
    }

    const cleanNote = typeof note === 'string'
        ? note.trim()
        : '';

    if (rule.requiresNote && !cleanNote) {
        throw new AppError(
            `${rule.noteLabel} required.`,
            400
        );
    }

    if (cleanNote.length > 5000) {
        throw new AppError(
            'Notes must not exceed 5000 characters.',
            400
        );
    }

    // Require explicit confirmation before closure
    if (rule.requiresConfirmation && confirmed !== true) {
        throw new AppError(
            'Requester confirmation is required before closing.',
            400
        );
    }

    let historyNote = cleanNote || null;

    // Preserve confirmation in the audit history
    if (rule.requiresConfirmation) {

        const confirmationNote = user.role === 'Requester'
            ? 'Requester confirmed the issue is fixed.'
            : 'Agent confirmed that the requester verified the issue is fixed.';

        historyNote = cleanNote
            ? `${confirmationNote} ${cleanNote}`
            : confirmationNote;
    }

    return {
        newState: state,
        note: historyNote
    };
}

module.exports = {
    validateTransition
};