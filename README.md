<img width="135" height="50" alt="02da955c-dcb3-428b-8dea-20ef324eddc5" src="https://github.com/user-attachments/assets/818ce4df-2e47-4ee4-b363-5052ed8e42b8" />

# HelpMe - IT Ticket Management Application
Creating this repository to demonstrate my approach to a Campus Ticket Tracker Application assignment!

## Background
The goal of this assignment is to design and build a campus ticket tracker application for students to use to log and track IT issues on campus. The application should have two access points, one as a student and the other as a agent who would have to fulfill the request.

## How does the Ticket Application work?

### Web-browser application

In order for this application to have the widest reach, it was built as a browser-based web application and is currently live on this url -> https://helpme-it-ticket-tracker.duckdns.org/

It should be accessible through any web browser.

### How do you access the application?

This application has two primary user point of views. One is as a student who logs requests, and the other as the agents who work on these requests. You can log into either of the below accounts to see both student and agent experiences:

Sample Student Login -> 

Email: requester1@example.com
Password: Test123!

Sample Service Desk Agent Login -> 

Email: agent1@example.com 
Password: Test123!

A **HelpMe API** was created to access and manage application ticket data at the database level. See the API reference section lower down to learn about the functionalities this API offers.

### How to execute locally?

To run this application, ensure you have to Node.js 24 and npm installed and follow the below instructions:

1. Clone the repository.
2. Run `npm ci` to install the required dependencies.
3. Create a `.env` file using `.env.example` as a template and replace the session secret with a unique value.
4. Run `npm run seed` to initialize the database with sample data.
5. Run `npm start` to start the application.
6. Access the application at `http://localhost:3000`.

## System Architecture Overview

This application was designed using a **modular monolith** architecture approach. This design methodology was chosen as given the small timeframe, the different aspects of the application could be designed and built independently in modules but would be simple to deploy and host as a monolith codebase. A full-stack Javascript tech stack was chosen to keep a simple application build.

A particular emphasis was placed on the front-end UI so that it gave users both a good experience on browsers on a computer/laptop as well as mobile devices.

The breakdown of modules was as follows:

1. Database
   1.  Hosted on SQLite
3. Backend Services
   1.  Server hosted on Node.js
   2.  API built with Express.js
4. Front-End User Interface
   1.  Combination of HTML, CSS and JavaScript
  
### Mapping System behavior

From the stated requirements, the intended system behavior for ticket was mapped out into the following flow diagram and was utilized to help build the functions that allow this functionality.

<img width="705" height="529" alt="Screenshot 2026-12-06 1056567" src="https://github.com/user-attachments/assets/9aaa912e-a3a7-4e0f-bbca-2a88b4b7f48b" />

The following assumptions were made:

- Agents can close a resolved request after receiving confirmation from the requester.
- Reopened requests retain their existing agent assignment.
- Closed requests cannot undergo further lifecycle changes.

### Creating the REST API

The below flow diagram was created to help map out the required behaviour and error handling for the HelpMe API built with Express.js

<img width="666" height="703" alt="Screenshot 2026-12-06 112810" src="https://github.com/user-attachments/assets/951504ef-3f54-4630-b321-6e49f393d5c3" />

To access the API, use `https://helpme-it-ticket-tracker.duckdns.org` followed by the appropriate endpoint. Authenticate using `POST /api/auth/login` with a valid user's email and password, enable cookie handling in your API client, use JSON for request bodies, and include the `Origin` header with the hosted application's URL for all POST, PATCH, PUT and DELETE requests.

| Endpoint | Description |
| --- | --- |
| `GET /api/health` | Checks if the API server is running. |
| `POST /api/auth/login` | Authenticates a user and creates a session. |
| `GET /api/auth/me` | Retrieves the logged-in user's details. |
| `POST /api/auth/logout` | Ends the current user session. |
| `GET /api/requests` | Retrieves accessible service requests, with state filtering for agents. |
| `POST /api/requests` | Creates a new service request. |
| `GET /api/requests/:id` | Retrieves a specific service request. |
| `PATCH /api/requests/:id/assign` | Assigns a request to the logged-in agent. |
| `PATCH /api/requests/:id/state` | Validates and updates a request's lifecycle state. |
| `GET /api/requests/:id/history` | Retrieves the state transition history of a request. |
| `GET /api/requests/pins` | Retrieves an agent's personally pinned requests. |
| `PUT /api/requests/:id/pin` | Adds a request to an agent's personal pins. |
| `DELETE /api/requests/:id/pin` | Removes a request from an agent's personal pins. |
| `GET /api/requests/:id/work-notes` | Retrieves internal agent Work Notes for a request. |
| `POST /api/requests/:id/work-notes` | Adds an internal Work Note to a request. |


### Database

The following database schema was designed to ensure the right tables were being created to achieve the stated requirements.

<img width="708" height="482" alt="Screenshot 2026-12-06 042834" src="https://github.com/user-attachments/assets/2b6a57a7-3c6a-4508-a5f2-4f3c8cbfc208" />

### Test Automation Coverage

The automated test suite focuses on:

1. An API test suite that focuses on validating the stated endpoints and error handling
2. A End-to-end test suite with happy path UI test cases to validate functionality and end to end scenarios

Additional features, such as personal pinning and internal Work Notes, were covered through manual functional testing but are not currently included in the automated test suite.

The automated tests run locally and do not interact with the AWS-hosted application and are not yet configured to be run automatically or on any deployments.

To run the tests locally, do the following: 

- `npx playwright install chromium` - Install the test browser.
- `npm test` - Execute all 31 automated tests.
- `npm run test:api` - Execute API tests.
- `npm run test:ui` - Execute UI tests.
- `npm run test:report` - View the test execution report.

The tests use a separate application instance and an in-memory SQLite database to avoid affecting application data.

## AI Usage

AI in the form of ChatGPT was utilized to help scale this application in the small timeframe. Tasks such as building out the front end HTML, CSS and creating reusable functions were given to the AI agent to help speed up development. Any tasks delegated to the AI were tied back to our clearly defined design choices, were rigorously overviewed to ensure no AI errors or misinterpretations, the code output met proper development standards and was tested to ensure it achieved the outlined requirements.

## Future Improvement

Despite the progress made on this assignment, this application still has a lot of room for improvement:
1. The login and account functionality is required to give the best experience
2. Tickets can not be cancelled (an oversight identified at the end)
3. The dashboards can not be filtered by date or time period, so all tickets will just persist on the student or agent view
4. Agent ability to edit ticket values and have more fields would be necessary for this app to be useful to them
5. Refactoring larger frontend JavaScript files into smaller modules




