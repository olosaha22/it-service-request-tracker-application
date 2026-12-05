const workNoteService =
    require('../services/workNoteService');

// Retrieve internal work notes
function getWorkNotes(req, res, next) {

    try {

        const workNotes =
            workNoteService.getWorkNotes(
                req.user,
                Number(req.params.id)
            );

        return res.status(200).json({
            workNotes: workNotes
        });

    } catch (err) {

        next(err);
    }
}

// Create an internal work note
function createWorkNote(req, res, next) {

    try {

        const workNote =
            workNoteService.createWorkNote(
                req.user,
                Number(req.params.id),
                req.body
            );

        return res.status(201).json({

            message: 'Work note added successfully.',

            workNote: workNote
        });

    } catch (err) {

        next(err);
    }
}

module.exports = {
    getWorkNotes,
    createWorkNote
};