# HRFlow – Human Resource Management System

HRFlow is a web-based Human Resource Management System built to simplify employee administration, departmental organisation, attendance tracking, leave management and internal communication.

The application provides role-based access for Administrators, HR Managers and Employees, ensuring that users can access features and information according to their responsibilities.

## Features

### 1. Authentication and Authorisation

- Employee registration and login.
- Secure password hashing using bcrypt.
- Database-backed session management.
- Randomly generated session tokens.
- Hashed session tokens stored in the database.
- HTTP-only session cookies.
- Role-based access control.
- Protected API endpoints.
- Account activation and deactivation.
- Automatic invalidation of sessions belonging to deactivated accounts.
- Mandatory password change for newly provisioned employee accounts.
- Authenticated password change with current-password verification.

### 2. Employee Management

- Create, view and update employee records.
- Search employees by name or email.
- Filter employees by department and status.
- Assign employees to departments.
- Activate and deactivate employee records.
- View employee details and related information.
- Create employee login accounts.
- Generate temporary passwords for newly created employee accounts.
- Provision login accounts for existing employee records that do not yet have accounts.
- Display generated credentials to authorised administrators and HR Managers.

Newly provisioned employee accounts are required to change their temporary password after their first login.

### 3. Department Management

- Create, view, update and delete departments.
- Assign department heads.
- Organise departments using parent-child relationships.
- Assign employees to departments.
- View department details and employee counts.
- Prevent deletion of departments containing employees or child departments.
- Validate department hierarchy changes to prevent circular relationships.

### 4. Attendance Management

- Employee clock-in and clock-out.
- Prevent duplicate active attendance sessions.
- View personal attendance history.
- Administrators and HR Managers can view organisational attendance records.
- Filter attendance records.
- View attendance statistics, including employees present, absent and currently clocked in.

### 5. Leave Management

- Employees can submit leave requests.
- Supported leave types include annual, sick, personal, maternity, paternity, unpaid and other leave.
- Employees can view their leave history.
- Administrators and HR Managers can approve or reject requests.
- Review notes and reviewer information are recorded.
- Validate leave dates and prevent overlapping pending or approved requests.
- Prevent employees from reviewing their own leave requests.

### 6. Internal Messaging

- Direct employee-to-employee conversations.
- Employee-to-department conversations.
- Department-to-department conversations.
- Persistent message history.
- Conversation access based on employee or department participation.
- Private direct conversations are not automatically visible to other department members.

### 7. Role-Aware Dashboard

- Different dashboard experiences for Administrators, HR Managers and Employees.
- Workforce attendance statistics for authorised management users.
- Personal attendance information for employees.
- Navigation based on application modules.
- Employee and department management interfaces.
- Loading, empty and error states for key application views.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack application framework |
| React | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| Prisma ORM 6 | Database access |
| MongoDB Atlas | Database |
| bcryptjs | Password hashing |
| Zod | Request validation |
| Lucide React | Icons |

## User Roles

| Role | Access |
|---|---|
| ADMIN | Administrative access to employee, department, attendance, leave and messaging features |
| HR_MANAGER | HR and workforce management operations |
| EMPLOYEE | Personal attendance, leave requests, employee directory and authorised messaging |

Access to protected resources is checked on the server rather than relying only on frontend navigation.

## Project Structure

```text
hrflow/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── attendance/
│   │   │   ├── auth/
│   │   │   │   ├── register/
│   │   │   │   ├── login/
│   │   │   │   ├── logout/
│   │   │   │   ├── me/
│   │   │   │   └── change-password/
│   │   │   ├── conversations/
│   │   │   ├── departments/
│   │   │   ├── employees/
│   │   │   │   └── [id]/
│   │   │   │       └── account/
│   │   │   └── leave/
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   └── change-password/
│   │   ├── (dashboard)/
│   │   │   ├── attendance/
│   │   │   ├── dashboard/
│   │   │   ├── departments/
│   │   │   ├── employees/
│   │   │   ├── leave/
│   │   │   └── messages/
│   │   └── page.tsx
│   ├── components/
│   └── lib/
│       ├── auth.ts
│       ├── permissions.ts
│       ├── prisma.ts
│       └── validations/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

Ensure you have the following installed:

- Node.js (version 20.9 or later; Node.js 24 was used during development).
- npm.
- A MongoDB Atlas database or compatible MongoDB deployment.
- Git.

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd hrflow
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with the actual repository URL.

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

Add your MongoDB connection string:

```env
DATABASE_URL="your-mongodb-connection-string"
```

Never commit your actual `.env` file or database credentials.

### 4. Generate the Prisma Client

```bash
npx prisma generate
```

### 5. Configure the database

For a fresh database, apply the Prisma schema:

```bash
npx prisma db push
```

**Important MongoDB index configuration**

The Employee model uses an optional, unique `userId` field to link employee profiles to User accounts.

MongoDB's default unique index behaviour can prevent multiple employee records without linked user accounts. HRFlow therefore uses a partial unique index for this field.

After applying the schema, connect to the `hrflow` database using `mongosh` and run:

```javascript
db.Employee.dropIndex("Employee_userId_key");

db.Employee.createIndex(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      userId: { $type: "objectId" }
    },
    name: "Employee_userId_key"
  }
);
```

This allows multiple employee records without linked accounts while maintaining uniqueness for actual user references.

Avoid running `prisma db push` again without checking that this custom index remains in place. Recreate it if necessary.

### 6. Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Authentication and Account Setup

### Employee Registration

Employees can register through the application.

Public registration automatically assigns the `EMPLOYEE` role. Users cannot select or assign themselves administrative roles through public registration.

### Administrator Account

An administrator account must be provisioned through a controlled administrative process.

Any temporary administrator setup endpoint or setup secret used during development must be removed before deploying or publishing the application.

### Employee Account Provisioning

HR Managers and Administrators can create employee records through the employee management interface.

When a new employee is created, HRFlow:

1. Creates the employee's User account.
2. Creates the associated Employee profile.
3. Generates a temporary password.
4. Returns the temporary credentials to the authorised administrator or HR Manager for secure sharing.

Existing employee records without linked login accounts can also have accounts provisioned through the employee management interface.

### Mandatory Password Change

Newly provisioned employee accounts are marked as requiring a password change.

After their first successful login:

1. The employee is redirected to the password change page.
2. The employee provides the temporary password.
3. The employee enters and confirms a new password.
4. HRFlow verifies the current password before updating the account.
5. The temporary-password requirement is cleared.
6. The employee can access the dashboard.

The temporary password should be shared securely and must not be reused as the employee's permanent password.

## API Overview

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/auth/register` | POST | Register an employee account |
| `/api/auth/login` | POST | Authenticate a user |
| `/api/auth/logout` | POST | End the current session |
| `/api/auth/me` | GET | Retrieve the authenticated user |
| `/api/auth/change-password` | POST | Change the authenticated user's password |
| `/api/employees` | GET, POST | Retrieve and create employees |
| `/api/employees/[id]` | GET, PUT, PATCH | Retrieve, update and change employee status |
| `/api/employees/[id]/account` | POST | Provision a login account for an existing employee |
| `/api/employees/directory` | GET | Retrieve active colleagues and departments |
| `/api/departments` | GET, POST | Retrieve and create departments |
| `/api/departments/[id]` | GET, PUT, DELETE | Retrieve, update and delete departments |
| `/api/attendance` | GET | Retrieve organisational attendance |
| `/api/attendance/clock-in` | POST | Clock in |
| `/api/attendance/clock-out` | POST | Clock out |
| `/api/attendance/me` | GET | Retrieve personal attendance history |
| `/api/attendance/stats` | GET | Retrieve attendance statistics |
| `/api/leave` | GET, POST | Retrieve and submit leave requests |
| `/api/leave/[id]` | PATCH | Review a leave request |
| `/api/conversations` | GET, POST | Retrieve and create conversations |
| `/api/conversations/[id]/messages` | GET, POST | Retrieve and send messages |

Protected endpoints validate the current session and the user's permissions before processing requests.

## Security Considerations

- Passwords are hashed with bcrypt before storage.
- Session tokens are randomly generated.
- Only hashed session tokens are stored in the database.
- Authentication cookies are HTTP-only.
- Cookies use secure settings in production.
- Zod validates incoming request data.
- Role-based permissions are enforced on the server.
- Public registration cannot assign administrative roles.
- Newly provisioned employee accounts must change their temporary passwords.
- Current-password verification is required when changing passwords.
- Employee and department communication access is checked against conversation participants.
- Inactive accounts cannot continue using existing sessions.
- Deactivating an employee account invalidates its associated sessions.

## Important Implementation Decisions

### Employee Accounts and Employee Records

An Employee record represents an organisation's employee information. A User record represents an account that can authenticate.

The optional relationship between them allows HR to maintain employee records even before login access is provisioned.

New employee creation provisions a linked login account automatically. Existing employee records without accounts can be provisioned separately.

### Temporary Passwords

Temporary passwords are generated when HR or an Administrator provisions an employee account.

The credentials are returned to the authorised user for secure delivery to the employee. Newly provisioned accounts are required to change their password before accessing the dashboard.

### Department Hierarchy

Departments support parent-child relationships. Hierarchy updates validate parent relationships to prevent circular structures.

### Attendance

Attendance records are associated with the authenticated employee profile. Employees cannot submit attendance records for other employees through the personal clock-in and clock-out endpoints.

### Messaging Privacy

Conversation membership determines access. Being a member of a department does not automatically grant access to private direct conversations between other employees.

### Session Management

HRFlow uses database-backed sessions with randomly generated tokens. The raw session token is stored in an HTTP-only cookie, while its hash is stored in MongoDB.

Sessions are checked during authentication, and expired or inactive-account sessions are rejected.

## Development and Production

Run the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

Start the production server after building:

```bash
npm start
```

## Future Improvements

Potential improvements include:

- Real-time messaging using WebSockets.
- In-app notifications.
- Secure message attachment uploads and downloads.
- Employee profile image uploads.
- Audit logs for sensitive administrative operations.
- More advanced attendance analytics and reporting.
- Automated testing and CI/CD integration.
- Progressive Web App support.

## Author

**HRFlow – Human Resource Management System**

Developed as part of the BRTGC Engineering Internship assessment.

## License

This project was developed for educational and assessment purposes.
