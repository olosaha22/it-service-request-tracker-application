const workNoteRepository =
    require('../repositories/workNoteRepository');

const requestRepository =
    require('../repositories/requestRepository');

const AppError = require('../utils/AppError');

// Verify agent permissions
function requireAgent(user) {

    if (!user || user.role !== 'Agent') {

        throw new AppError(
            'Only agents can access internal work notes.',
            403
        );
    }
}

// Validate and retrieve the associated request
function getRequest(id) {

    if (!Number.isSafeInteger(id) || id <= 0) {

        throw new AppError(
            'Invalid request ID.',
            400
        );
    }

    const request = requestRepository.findById(id);

    if (!request) {

        throw new AppError(
            'Request not found.',
            404
        );
    }

    return request;
}

// Retrieve internal work notes
function getWorkNotes(user, id) {

    requireAgent(user);

    const request = getRequest(id);

    return workNoteRepository.findByRequest(
        request.id
    );
}

// Create an internal work note
function createWorkNote(user, id, data) {

    requireAgent(user);

    const request = getRequest(id);

    // Closed requests are read-only
    if (request.state === 'Closed') {

        throw new AppError(
            'Work notes cannot be added to closed requests.',
            400
        );
    }

    const { note } = data || {};

    // Validate the note
    if (
        typeof note !== 'string' ||
        !note.trim()
    ) {

        throw new AppError(
            'Work note is required.',
            400
        );
    }

    const cleanNote = note.trim();

    if (cleanNote.length > 5000) {

        throw new AppError(
            'Work notes cannot exceed 5000 characters.',
            400
        );
    }

    return workNoteRepository.create({

        requestId: request.id,

        authorId: user.id,

        note: cleanNote
    });
}

module.exports = {
    getWorkNotes,
    createWorkNote
};