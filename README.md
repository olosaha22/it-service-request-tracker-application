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

This application has two primary user point of views. One is as a student who logs requests, and the other as the agents who work on these requests. You can log into either of the below accounts to see both student and agent expeirences:

Sample Student Login -> 

Email: requester1@example.com
Password: Test123!

Sample Service Desk Agent Login -> 

Email: agent1@example.com 
Password: Test123!

A **HelpMe API** was created to access and manage application ticket data at the database level. See the API reference section lower down to learn about the functionalities this API offers.

## Design Considerations

This application was designed using a **modular monolith** architecture approach. This design methodology was chosen as given the small timeframe, the different aspects of the application could be designed and built independently in modules but would be simple to deploy and host as a monolith codebase. A full-stack Javascript tech stack was chosen to keep a simple application build.

The breakdown of modules was as follows:

1. Database
   1.  Hosted on SQLite
3. Backend Services
   1.  Server hosted on Node.js
   2.  API built with Express.js
4. Front-End User Interface
   1.  Combination of HTML, CSS and JavaScript
  
## Requirements



### Database

The following database schema was desinged to capture the major requirements from the assignment.

<img width="708" height="482" alt="Screenshot 2026-12-06 042834" src="https://github.com/user-attachments/assets/2b6a57a7-3c6a-4508-a5f2-4f3c8cbfc208" />






