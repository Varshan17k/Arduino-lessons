import React, { Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { LearnRedirect, ProtectedRoute } from "./components/Layout";
import { AppShell } from "./components/Layout";
import { PageLoader } from "./components/ui";
import Home from "./pages/Home";
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from "./pages/Auth";
import { CoursesPage, CourseDetailPage } from "./pages/Courses";
import LessonPage from "./pages/Lesson";
import DashboardPage from "./pages/Dashboard";
import { QuizArenaPage, QuizPlayPage, AttemptReviewPage } from "./pages/QuizArena";
import { ProjectsPage, ProjectDetailPage } from "./pages/Projects";
import { ComponentsPage, ComponentDetailPage } from "./pages/Components";
import { ChallengesPage, ChallengePlayPage } from "./pages/Challenges";
import LeaderboardPage from "./pages/Leaderboard";
import ProfilePage from "./pages/Profile";
import AssistantPage from "./pages/Assistant";
import TroubleshootingPage from "./pages/Troubleshooting";
import BreadboardPage from "./pages/Breadboard";
import { AboutPage, DocsPage, PrivacyPage, TermsPage, NotFoundPage } from "./pages/Static";

const CircuitLabPage = React.lazy(() => import("./pages/CircuitLab").then((m) => ({ default: (m as any).default })));
const CodeLabPage = React.lazy(() => import("./pages/CodeLab").then((m) => ({ default: (m as any).default })));
const AdminPage = React.lazy(() => import("./pages/Admin").then((m) => ({ default: (m as any).default })));

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route path="/learn" element={<LearnRedirect />} />
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/:id" element={<CourseDetailPage />} />
        <Route path="/lessons/:id" element={<LessonPage />} />

        <Route path="/quizzes" element={<QuizArenaPage />} />
        <Route path="/quizzes/:id" element={<QuizPlayPage />} />
        <Route path="/quiz-attempts/:id" element={<AttemptReviewPage />} />

        <Route path="/challenges" element={<ChallengesPage />} />
        <Route path="/challenges/:slug" element={<ChallengePlayPage />} />

        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />

        <Route path="/components" element={<ComponentsPage />} />
        <Route path="/components/:id" element={<ComponentDetailPage />} />

        <Route path="/circuit-lab" element={<Lazy><CircuitLabPage /></Lazy>} />
        <Route path="/breadboard" element={<BreadboardPage />} />
        <Route path="/code-lab" element={<Lazy><CodeLabPage /></Lazy>} />

        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/troubleshooting" element={<TroubleshootingPage />} />

        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

        <Route path="/admin" element={<ProtectedRoute roles={["admin", "instructor"]}><Lazy><AdminPage /></Lazy></ProtectedRoute>} />

        <Route path="/about" element={<AboutPage />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
  );
}
