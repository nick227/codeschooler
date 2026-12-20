import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { LoadingState } from '../components/AsyncState'
import { AppShell } from '../components/AppShell'
import { RequireCapability } from '../features/admin/AdminNav'

const HomePage = lazy(() => import('../features/home/HomePage').then((module) => ({ default: module.HomePage })))
const LearnCatalogPage = lazy(() => import('../features/learn/LearnCatalogPage').then((module) => ({ default: module.LearnCatalogPage })))
const ChallengeWorkspacePage = lazy(() => import('../features/workspace/ChallengeWorkspacePage').then((module) => ({ default: module.ChallengeWorkspacePage })))
const LearnModuleCompletePage = lazy(() => import('../features/completion/LearnModuleCompletePage').then((module) => ({ default: module.LearnModuleCompletePage })))
const ModeModuleCompletePage = lazy(() => import('../features/completion/ModeModuleCompletePage').then((module) => ({ default: module.ModeModuleCompletePage })))
const ProfilePage = lazy(() => import('../features/profile/ProfilePage').then((module) => ({ default: module.ProfilePage })))
const ProfileView = lazy(() => import('../features/profile/ProfileView').then((module) => ({ default: module.ProfileView })))
const CommunityPage = lazy(() => import('../features/community/CommunityPage').then((module) => ({ default: module.CommunityPage })))
const ModeCatalogPage = lazy(() => import('../features/modes/ModeCatalogPage').then((module) => ({ default: module.ModeCatalogPage })))
const ProjectsCatalogPage = lazy(() => import('../features/projects/ProjectsCatalogPage').then((module) => ({ default: module.ProjectsCatalogPage })))
const ProjectIntroPage = lazy(() => import('../features/projects-v2/ProjectIntroPage').then((module) => ({ default: module.ProjectIntroPage })))
const ProjectWorkspacePage = lazy(() => import('../features/projects-v2/ProjectWorkspacePage').then((module) => ({ default: module.ProjectWorkspacePage })))
const InterviewCatalogPage = lazy(() => import('../features/interview/InterviewCatalogPage').then((module) => ({ default: module.InterviewCatalogPage })))
const InterviewSetupPage = lazy(() => import('../features/interview/InterviewSetupPage').then((module) => ({ default: module.InterviewSetupPage })))
const InterviewRoomPage = lazy(() => import('../features/interview/InterviewRoomPage').then((module) => ({ default: module.InterviewRoomPage })))
const InterviewReviewPage = lazy(() => import('../features/interview/InterviewReviewPage').then((module) => ({ default: module.InterviewReviewPage })))
const ResumeConsultationPage = lazy(() => import('../features/interview/resume/ResumeConsultationPage').then((module) => ({ default: module.ResumeConsultationPage })))
const InterviewHistoryPage = lazy(() => import('../features/interview/InterviewHistoryPage').then((module) => ({ default: module.InterviewHistoryPage })))
const LegacyRedirectPage = lazy(() => import('../features/legacy/LegacyRedirectPage').then((module) => ({ default: module.LegacyRedirectPage })))
const KnowledgeQuizPage = lazy(() => import('../features/knowledge/KnowledgeQuizPage').then((module) => ({ default: module.KnowledgeQuizPage })))
const KnowledgeLessonPage = lazy(() => import('../features/knowledge/KnowledgeLessonPage').then((module) => ({ default: module.KnowledgeLessonPage })))
const AdminContentListPage = lazy(() => import('../features/admin/AdminContentListPage').then((module) => ({ default: module.AdminContentListPage })))
const AdminContentEditorPage = lazy(() => import('../features/admin/AdminContentEditorPage').then((module) => ({ default: module.AdminContentEditorPage })))
const AdminAuditPage = lazy(() => import('../features/admin/AdminAuditPage').then((module) => ({ default: module.AdminAuditPage })))
const AdminAiUsagePage = lazy(() => import('../features/admin/AdminAiUsagePage').then((module) => ({ default: module.AdminAiUsagePage })))


export function App() {
  return (
    <AppShell>
      <Suspense fallback={<div className="workspace-loading"><LoadingState /></div>}>
        <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/admin" element={<Navigate to="/admin/content" replace />} />
        <Route path="/admin/content" element={<RequireCapability capability="content-studio"><AdminContentListPage /></RequireCapability>} />
        <Route path="/admin/content/generate" element={<RequireCapability capability="content-studio"><AdminContentListPage /></RequireCapability>} />
        <Route path="/admin/content/:id" element={<RequireCapability capability="content-studio"><AdminContentEditorPage /></RequireCapability>} />
        <Route path="/admin/taxonomy" element={<RequireCapability capability="content-studio"><AdminContentListPage /></RequireCapability>} />
        <Route path="/admin/audit" element={<RequireCapability capability="audit-log"><AdminAuditPage /></RequireCapability>} />
        <Route path="/admin/ai" element={<RequireCapability capability="ai-usage"><AdminAiUsagePage /></RequireCapability>} />

        <Route path="/learn" element={<LearnCatalogPage />} />
        <Route path="/learn/:trackId/:sectionId/complete" element={<LearnModuleCompletePage />} />
        <Route path="/learn/:trackId/:sectionId" element={<LearnCatalogPage />} />
        <Route path="/learn/:trackId/:sectionId/:challengeId" element={<ChallengeWorkspacePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/progress" element={<Navigate to="/profile" replace />} />
        <Route path="/projects" element={<ProjectsCatalogPage />} />
        <Route path="/projects/v2/:projectId" element={<ProjectIntroPage />} />
        <Route path="/projects/v2/:projectId/workspace" element={<ProjectWorkspacePage />} />
        <Route path="/projects/:itemId/complete" element={<LegacyRedirectPage source="projects" fallback={<ModeModuleCompletePage mode="project" />} />} />
        <Route path="/projects/:challengeId" element={<LegacyRedirectPage source="projects" />} />
        <Route path="/interview" element={<InterviewCatalogPage />} />
        <Route path="/interview/setup/:collectionId" element={<InterviewSetupPage />} />
        <Route path="/interview/room/:sessionId" element={<InterviewRoomPage />} />
        <Route path="/interview/review/:sessionId" element={<InterviewReviewPage />} />
        <Route path="/interview/history" element={<InterviewHistoryPage />} />
        <Route path="/interview/resume" element={<ResumeConsultationPage />} />
        <Route path="/interview/:itemId/complete" element={<LegacyRedirectPage source="interview" />} />
        <Route path="/interview/:challengeId" element={<LegacyRedirectPage source="interview" />} />
        <Route path="/knowledge" element={<ModeCatalogPage mode="knowledge" />} />
        <Route path="/knowledge/:itemId/complete" element={<ModeModuleCompletePage mode="knowledge" />} />
        <Route path="/knowledge/quiz/:quizId" element={<KnowledgeQuizPage />} />
        <Route path="/knowledge/lessons/:lessonId" element={<KnowledgeLessonPage />} />
        <Route path="/:username" element={<ProfileView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </AppShell>
  )
}
