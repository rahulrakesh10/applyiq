# ApplyIQ - AI Job Application Assistant

ApplyIQ is a premium, full-stack AI-powered job application assistant designed to maximize your job search metrics. It provides real-time ATS scoring, resume tailoring, automated cold outreach email generation, and a centralized Kanban application status tracker.

---

## Technical Stack
- **Frontend**: Vite + React + TypeScript + Vanilla CSS (Glassmorphism & animated dark mode)
- **Backend**: Node.js + Express + TypeScript + Prisma ORM
- **Database**: PostgreSQL (Dockerized locally)
- **AI Integration**: Google Gemini API (`gemini-2.5-flash` model via `@google/genai` SDK)

---

## Project Structure
```text
applyiq/
├── docker-compose.yml       # Local PostgreSQL database configuration
├── client/                  # Vite + React frontend application
│   └── src/
│       ├── App.tsx          # Main entry and authentication router
│       ├── index.css        # Core custom design system stylesheet
│       ├── pages/           # Kanban board, Resume manager, details
│       └── utils/           # api.ts handler with auth header injection
└── server/                  # Express + Prisma backend application
    ├── prisma/
    │   └── schema.prisma    # Normalized database schema definitions
    └── src/
        ├── index.ts         # Main Express entrypoint
        ├── controllers/     # Authentication, Resume, Application, Email logic
        ├── services/        # Gemini LLM integration service
        └── middleware/      # JWT auth guard
```

---

## Getting Started

Follow these steps to run ApplyIQ on your local machine:

### 1. Configure the Workspace
Set your IDE or editor active workspace to the project directory:
```bash
/Users/rahulrakesh/.gemini/antigravity/scratch/applyiq
```

### 2. Configure Environment Variables

Create and configure the `.env` settings at both the root level (for Docker Compose database configuration) and the `server/` directory (for application settings):

- **Root Environment (Database)**:
  ```bash
  cp .env.example .env
  ```
  Ensure you update the database credentials if necessary (defaults to standard `postgres` password).

- **Server Environment (API)**:
  ```bash
  cd server
  cp .env.example .env
  ```
  Ensure you update the `GEMINI_API_KEY` and `JWT_SECRET` inside `server/.env`:
  ```env
  PORT=5000
  DATABASE_URL=postgresql://postgres:postgres@localhost:5432/applyiq?schema=public
  JWT_SECRET=your_custom_jwt_secret_here
  GEMINI_API_KEY=your_gemini_api_key_here
  ```

---

### 3. Spin Up the Local Database

Ensure you have copied the root `.env` file, then run the Docker Compose service from the project root to start PostgreSQL:
```bash
docker-compose up -d
```

### 4. Run Database Migrations
Generate Prisma database client types and execute the migration schemas:
```bash
cd server
npm run prisma:generate
npm run prisma:migrate
```

### 5. Launch the Servers

- **Backend (Express)**:
  ```bash
  cd server
  npm run dev
  ```
  The API will be available at [http://localhost:5000](http://localhost:5000).

- **Frontend (Vite + React)**:
  ```bash
  cd client
  npm run dev
  ```
  The application UI will run at [http://localhost:5173](http://localhost:5173).

---

## Verification & Features Testing

Once both services are running:
1. Open the UI, click **Sign Up** to create a user account.
2. Navigate to **Resumes** tab and upload a `.txt` resume or paste your text.
3. On the **Applications** dashboard, click **Add Application** to create a job tracking card (paste the job description).
4. Click on your newly created card to access **AI Tools**:
   - **ATS Score**: Computes a match score and highlights missing keywords.
   - **Tailor Resume**: Generates an optimized resume view with a color-coded line-by-line diff.
   - **Outreach Emails**: Generates a custom subject line and body for Recruiter, Peer, or Follow-up emails.
