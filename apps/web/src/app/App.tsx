import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { LoadingState } from '../components/AsyncState'
import { AppShell } from '../components/AppShell'

const HomePage = lazy(() => import('../features/home/HomePage').then((module) => ({ default: module.HomePage })))
const LearnCatalogPage = lazy(() => import('../features/learn/LearnCatalogPage').then((module) => ({ default: module.LearnCatalogPage })))
const ChallengeWorkspacePage = lazy(() => import('../features/workspace/ChallengeWorkspacePage').then((module) => ({ default: module.ChallengeWorkspacePage })))
const LearnModuleCompletePage = lazy(() => import('../features/completion/LearnModuleCompletePage').then((module) => ({ default: module.LearnModuleCompletePage })))
const ModeModuleCompletePage = lazy(() => import('../features/completion/ModeModuleCompletePage').then((module) => ({ default: module.ModeModuleCompletePage })))
const ProfilePage = lazy(() => import('../features/profile/ProfilePage').then((module) => ({ default: module.ProfilePage })))
const ModeCatalogPage = lazy(() => import('../features/modes/ModeCatalogPage').then((module) => ({ default: module.ModeCatalogPage })))
const ModeChallengePage = lazy(() => import('../features/modes/ModeCatalogPage').then((module) => ({ default: module.ModeChallengePage })))
const ProjectsCatalogPage = lazy(() => import('../features/projects/ProjectsCatalogPage').then((module) => ({ default: module.ProjectsCatalogPage })))
const ProjectWorkspacePage = lazy(() => import('../features/projects-v2/ProjectWorkspacePage').then((module) => ({ default: module.ProjectWorkspacePage })))
const InterviewInterimPage = lazy(() => import('../features/interview/InterviewInterimPage').then((module) => ({ default: module.InterviewInterimPage })))
const InterviewRedirectPage = lazy(() => import('../features/interview/InterviewRedirectPage').then((module) => ({ default: module.InterviewRedirectPage })))
const KnowledgeQuizPage = lazy(() => import('../features/knowledge/KnowledgeQuizPage').then((module) => ({ default: module.KnowledgeQuizPage })))
const AdminContentListPage = lazy(() => import('../features/admin/AdminContentListPage').then((module) => ({ default: module.AdminContentListPage })))
const AdminContentEditorPage = lazy(() => import('../features/admin/AdminContentEditorPage').then((module) => ({ default: module.AdminContentEditorPage })))


export function App() {
  return (
    <Suspense fallback={<div className="workspace-loading"><LoadingState /></div>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/admin" element={<Navigate to="/admin/content" replace />} />
        <Route path="/admin/content" element={<AdminContentListPage />} />
        <Route path="/admin/content/generate" element={<AdminContentListPage />} />
        <Route path="/admin/content/:id" element={<AdminContentEditorPage />} />
        <Route path="/admin/taxonomy" element={<AdminContentListPage />} />

        <Route path="/learn" element={<LearnCatalogPage />} />
        <Route path="/learn/:trackId/:sectionId/complete" element={<LearnModuleCompletePage />} />
        <Route path="/learn/:trackId/:sectionId" element={<LearnCatalogPage />} />
        <Route path="/learn/:trackId/:sectionId/:challengeId" element={
          <AppShell>
            <ChallengeWorkspacePage />
          </AppShell>
        } />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/progress" element={<Navigate to="/profile" replace />} />
        <Route path="/projects" element={<ProjectsCatalogPage />} />
        <Route path="/projects/v2/:projectId" element={
          <AppShell>
            <ProjectWorkspacePage />
          </AppShell>
        } />
        <Route path="/projects/:itemId/complete" element={<ModeModuleCompletePage mode="project" />} />
        <Route path="/projects/:challengeId" element={
          <AppShell>
            <ModeChallengePage mode="project" />
          </AppShell>
        } />
        <Route path="/interview" element={<InterviewInterimPage />} />
        <Route path="/interview/:itemId/complete" element={<InterviewRedirectPage />} />
        <Route path="/interview/:challengeId" element={<InterviewRedirectPage />} />
        <Route path="/knowledge" element={<ModeCatalogPage mode="knowledge" />} />
        <Route path="/knowledge/:itemId/complete" element={<ModeModuleCompletePage mode="knowledge" />} />
        <Route path="/knowledge/quiz/:quizId" element={<KnowledgeQuizPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
