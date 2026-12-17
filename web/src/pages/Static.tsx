import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, FileText, Home, Shield } from "lucide-react";
import { Button, Card, PageHeader } from "../components/ui";
import { Markdown } from "../components/Markdown";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <PageHeader eyebrow="About" title="About Arduino Academy" subtitle="A full-stack learning platform for electronics, Arduino, embedded systems and the Internet of Things." />
      <div className="space-y-5 text-sm text-body/90">
        <Card className="p-5">
          <h2 className="mb-2 text-base font-bold">What this platform is</h2>
          <p>Arduino Academy is an interactive course platform. It combines lessons, quizzes, a component knowledge base, a visual circuit laboratory, a breadboard trainer, an Arduino code editor, a challenge arena, projects, troubleshooting tools, an AI assistant and an admin dashboard.</p>
          <p className="mt-2">Every feature on this site talks to a real backend API and a real database. There are no fake buttons or hardcoded progress: quiz scores, XP, streaks, badges, saved circuits, code projects and troubleshooting cases are all stored on the server.</p>
        </Card>
        <Card className="p-5">
          <h2 className="mb-2 text-base font-bold">What you can do here</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Follow a 7-level curriculum from electronics basics to IoT.</li>
            <li>Build and validate circuits in the Circuit Lab, and simulate simple LED and buzzer circuits.</li>
            <li>Practice on an interactive breadboard trainer.</li>
            <li>Write Arduino sketches in a Monaco editor with syntax highlighting and auto-indent.</li>
            <li>Take quizzes and challenges and earn XP, streaks and badges.</li>
            <li>Read a component knowledge base with datasheet links and practical experiments.</li>
            <li>Use the Troubleshooting Centre and the AI assistant.</li>
            <li>Track your progress on the dashboard and leaderboard.</li>
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="mb-2 text-base font-bold">Honest limits</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>The circuit simulator supports LED, resistor, push-button, buzzer and digital-pin circuits only. It does not simulate sensors, motors, displays, timing or code.</li>
            <li>The Code Lab does not compile or flash firmware. Download the .ino file and use the Arduino IDE.</li>
            <li>The AI assistant answers from the platform knowledge base (and an optional LLM if configured). It cannot test your hardware and does not replace a datasheet.</li>
            <li>Email delivery is not configured in this build. Verification and password-reset links are shown on screen.</li>
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="mb-2 text-base font-bold">Technology</h2>
          <p>Frontend: React, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide, React Router, Zustand, Monaco Editor, Recharts. Backend: Bun, Express, TypeScript, SQLite (documented as swappable for PostgreSQL). Authentication uses JWT and argon2id password hashing. Realtime updates use WebSockets.</p>
        </Card>
      </div>
    </div>
  );
}

export function DocsPage() {
  const md = `# Arduino Academy — API reference

The backend exposes a REST API under \`/api\`. All responses are JSON. Authentication uses a Bearer token in the \`Authorization\` header.

## Authentication
- \`POST /api/auth/register\` — create account
- \`POST /api/auth/login\` — log in, returns a token
- \`GET /api/auth/me\` — current user
- \`POST /api/auth/logout\` — end session
- \`POST /api/auth/verify-email\` — verify email with token
- \`POST /api/auth/forgot-password\` — request a reset link
- \`POST /api/auth/reset-password\` — reset password with token
- \`GET /api/auth/google\` — Google OAuth (only if configured)

## Learning
- \`GET /api/paths\`, \`GET /api/courses\`, \`GET /api/courses/:id\`, \`GET /api/lessons/:id\`, \`POST /api/lessons/:id/access\`
- \`GET /api/quizzes\`, \`GET /api/quizzes/:id\` (slug or id; \`assessment\` aliases the skill assessment), \`POST /api/quizzes/:id/submit\`
- \`GET /api/quiz-attempts/:id\`

## Projects and components
- \`GET /api/projects\`, \`GET /api/projects/:id\`, \`POST /api/projects/save\`, \`DELETE /api/projects/:id/save\`
- \`GET /api/components\`, \`GET /api/components/:id\`, \`GET /api/components/categories\`

## Circuits and code
- \`GET /api/circuit-components\`, \`POST /api/circuits/validate\`, \`GET /api/circuits/mine\`, \`POST /api/circuits\`, \`GET/PUT/DELETE /api/circuits/:id\`
- \`GET /api/code-projects/mine\`, \`POST /api/code-projects\`, \`GET/PUT/DELETE /api/code-projects/:id\`

## AI and troubleshooting
- \`POST /api/ai/ask\`, \`POST /api/ai/explain-code\`
- \`GET /api/troubleshooting/categories\`, \`POST /api/troubleshooting/analyze\`, \`GET/PATCH/DELETE /api/troubleshooting/history/:id\`

## Challenges and gamification
- \`GET /api/challenges\`, \`GET /api/challenges/:slug\`, \`POST /api/challenges/:slug/submit\`
- \`GET /api/achievements\`, \`GET /api/leaderboards\`, \`GET /api/stats\`

## Profile and activity
- \`GET/PUT /api/users/profile\`, \`POST /api/activity/ping\`, \`GET /api/testimonials\`, \`POST /api/testimonials\`

## Admin (staff only)
- \`GET /api/admin/stats\`, \`/admin/users\`, \`/admin/students/progress\`
- Courses, modules, lessons, quizzes, questions, projects, components, testimonials, settings and image upload under \`/api/admin/*\`.

A full written reference is in \`docs/API.md\` in the repository.
`;
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <PageHeader eyebrow="Documentation" title="API and platform documentation" subtitle="Reference for the backend REST API and the features of the platform." />
      <Card className="p-5">
        <Markdown text={md} />
      </Card>
      <div className="mt-5">
        <Link to="/">
          <Button variant="secondary"><ArrowLeft className="h-4 w-4" /> Back to home</Button>
        </Link>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const md = `# Privacy policy

Arduino Academy stores only the information needed to run the learning platform.

## What we store
- Account details: name, email, password hash (argon2id), avatar URL and role.
- Learning data: lesson progress, quiz attempts and answers, project status, saved circuits, saved code projects, troubleshooting cases, XP, streaks, badges.
- Activity data: daily learning time in seconds, used for streaks and the dashboard.
- Optional content: testimonials you submit, bio and interests you add to your profile.

## What we do not do
- We do not sell your data.
- We do not track you across other websites.
- We do not read the content of uploaded images beyond storing them.

## Cookies and tokens
- Authentication uses a token stored in your browser (localStorage). No third-party tracking cookies are used.

## Data deletion
- Ask an administrator to delete your account. All related learning data is removed with it.

## Contact
- For privacy questions, contact the platform administrator.
`;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageHeader eyebrow="Legal" title="Privacy policy" />
      <Card className="p-5">
        <Markdown text={md} />
      </Card>
    </div>
  );
}

export function TermsPage() {
  const md = `# Terms of service

By using Arduino Academy you agree to the following.

## Use of the platform
- The platform is provided for learning electronics, Arduino, embedded systems and IoT.
- Do not attempt to access other users' data or admin functions without permission.
- Do not upload harmful content or abuse the upload feature.

## Content
- Lessons, quizzes, projects and component data are provided for educational use.
- Always check manufacturer datasheets before powering real hardware. The platform is not responsible for damage to hardware.

## Accounts
- You are responsible for keeping your password safe.
- Administrators may remove accounts that break these terms.

## Limitation of liability
- The platform is provided as-is, without warranty. Simulations and AI answers are guidance, not guarantees.

## Changes
- These terms may change. Continued use means you accept the new terms.
`;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageHeader eyebrow="Legal" title="Terms of service" />
      <Card className="p-5">
        <Markdown text={md} />
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <div className="mb-4 text-6xl font-extrabold text-electric-400">404</div>
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">The page you are looking for does not exist or has moved.</p>
      <div className="mt-5 flex justify-center gap-2">
        <Link to="/">
          <Button><Home className="h-4 w-4" /> Go home</Button>
        </Link>
        <Link to="/courses">
          <Button variant="secondary"><BookOpen className="h-4 w-4" /> Browse courses</Button>
        </Link>
      </div>
    </div>
  );
}
