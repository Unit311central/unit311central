"use client";

import dynamic from "next/dynamic";

import WorkspaceLoadingFallback from "./WorkspaceLoadingFallback";

function lazyWorkspace(
  // Workspace props vary widely; dynamic() erases the specific prop type at the boundary.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loader: () => Promise<{ default: React.ComponentType<any> }>,
) {
  return dynamic(loader, {
    loading: () => <WorkspaceLoadingFallback />,
    ssr: false,
  });
}

export const AbhiEventsWorkspace = lazyWorkspace(() => import("./AbhiEventsWorkspace"));
export const AbhiCalendarEventsWorkspace = lazyWorkspace(
  () => import("./AbhiCalendarEventsWorkspace"),
);
export const AbhiEventManagementWorkspace = lazyWorkspace(
  () => import("./AbhiEventManagementWorkspace"),
);
export const AbhiComplianceTrainingWorkspace = lazyWorkspace(
  () => import("./AbhiComplianceTrainingWorkspace"),
);
export const AbhiNewsletterWorkspace = lazyWorkspace(() => import("./AbhiNewsletterWorkspace"));
export const AbhiMailingListWorkspace = lazyWorkspace(() => import("./AbhiMailingListWorkspace"));
export const AbhiUkPavilionWorkspace = lazyWorkspace(() => import("./AbhiUkPavilionWorkspace"));
export const AbhiProgrammesWorkspace = lazyWorkspace(() => import("./AbhiProgrammesWorkspace"));
export const AssetManagementWorkspace = lazyWorkspace(() => import("./AssetManagementWorkspace"));
export const InventoryManagementWorkspace = lazyWorkspace(() => import("./InventoryManagementWorkspace"));
export const ProcurementWorkspace = lazyWorkspace(() => import("./ProcurementWorkspace"));
export const BoardPackCustomizerWorkspace = lazyWorkspace(() => import("./BoardPackCustomizerWorkspace"));
export const RiskRegisterWorkspace = lazyWorkspace(() => import("./RiskRegisterWorkspace"));
export const BoardMeetingsWorkspace = lazyWorkspace(() => import("./BoardMeetingsWorkspace"));
export const BoardGovernanceWorkspace = lazyWorkspace(() => import("./BoardGovernanceWorkspace"));
export const ClientManagementWorkspace = lazyWorkspace(() => import("./ClientManagementWorkspace"));
export const ClientsDashboardWorkspace = lazyWorkspace(() => import("./ClientsDashboardWorkspace"));
export const MemberIntelligenceWorkspace = lazyWorkspace(
  () => import("@/components/abhi/MemberIntelligenceWorkspace"),
);
export const RegulatoryIntelligenceWorkspace = lazyWorkspace(
  () => import("@/components/abhi/RegulatoryIntelligenceWorkspace"),
);
export const ClientOnboardingWorkspace = lazyWorkspace(() => import("./ClientOnboardingWorkspace"));
export const CalendarWorkspace = lazyWorkspace(() => import("./CalendarWorkspace"));
export const CompetitorsWorkspace = lazyWorkspace(() => import("./CompetitorsWorkspace"));
export const CrmWorkspace = lazyWorkspace(() => import("./CrmWorkspace"));
export const CrmQuestionsTestWorkspace = lazyWorkspace(() => import("./CrmQuestionsTestWorkspace"));
export const SalesQuotesWorkspace = lazyWorkspace(() => import("./SalesQuotesWorkspace"));
export const MeetingsWorkspace = lazyWorkspace(() => import("./MeetingsWorkspace"));
export const ConnectionsWorkspace = lazyWorkspace(() => import("./ConnectionsWorkspace"));
export const FileRepositoryWorkspace = lazyWorkspace(() => import("./FileRepositoryWorkspace"));
export const Unit311DetailsWorkspace = lazyWorkspace(() => import("./Unit311DetailsWorkspace"));
export const InterfaceWorxInformationRepositoryWorkspace = lazyWorkspace(
  () => import("./InterfaceWorxInformationRepositoryWorkspace"),
);
export const CorporateInformationWorkspace = lazyWorkspace(() => import("./CorporateInformationWorkspace"));
export const CorporateDashboardWorkspace = lazyWorkspace(() => import("./CorporateDashboardWorkspace"));
export const ModuleGoLiveWorkspace = lazyWorkspace(() => import("./ModuleGoLiveWorkspace"));
export const CapTableWorkspace = lazyWorkspace(() => import("./CapTableWorkspace"));
export const ClientFilesExplorerWorkspace = lazyWorkspace(() => import("./ClientFilesExplorerWorkspace"));
export const AccountsPayableWorkspace = lazyWorkspace(() => import("./AccountsPayableWorkspace"));
export const AccountsReceivableWorkspace = lazyWorkspace(() => import("./AccountsReceivableWorkspace"));
export const ExpensesHubWorkspace = lazyWorkspace(() => import("./ExpensesHubWorkspace"));
export const ExpensesWorkspace = ExpensesHubWorkspace;
export const FinancialReportsWorkspace = lazyWorkspace(() => import("./FinancialReportsWorkspace"));
export const FinancialsWorkspace = lazyWorkspace(() => import("./FinancialsWorkspace"));
export const GeneralLedgerWorkspace = lazyWorkspace(() => import("./GeneralLedgerWorkspace"));
export const GrantsWorkspace = lazyWorkspace(() => import("./GrantsWorkspace"));
export const HrWorkspace = lazyWorkspace(() => import("./HrWorkspace"));
export const LeaveManagementWorkspace = lazyWorkspace(() => import("./LeaveManagementWorkspace"));
export const OrgChartWorkspace = lazyWorkspace(() => import("./OrgChartWorkspace"));
export const PerformanceHubWorkspace = lazyWorkspace(() => import("./PerformanceHubWorkspace"));
export const PayrollWorkspace = lazyWorkspace(() => import("./PayrollWorkspace"));
export const RecruitmentWorkspace = lazyWorkspace(() => import("./RecruitmentWorkspace"));
export const HrReportsWorkspace = lazyWorkspace(() => import("./HrReportsWorkspace"));
export const FleetWorkspace = lazyWorkspace(() => import("./FleetWorkspace"));
export const InfoEmailWorkspace = lazyWorkspace(() => import("./InfoEmailWorkspace"));
export const HomeExecutiveAssistantPanel = lazyWorkspace(() => import("./HomeExecutiveAssistantPanel"));
export const ExecutiveAssistantWorkspace = lazyWorkspace(() => import("./ExecutiveAssistantWorkspace"));
export const ProfileWorkspace = lazyWorkspace(() => import("./ProfileWorkspace"));
export const AppearanceSettingsWorkspace = lazyWorkspace(() => import("./AppearanceSettingsWorkspace"));
export const ProductivityDashboardWorkspace = lazyWorkspace(() => import("./ProductivityDashboardWorkspace"));
export const QmsTrainingWorkspace = lazyWorkspace(() => import("./QmsTrainingWorkspace"));
export const QualityManagementWorkspace = lazyWorkspace(() => import("./QualityManagementWorkspace"));
export const DocumentControlWorkspace = lazyWorkspace(() => import("./DocumentControlWorkspace"));
export const CapaWorkspace = lazyWorkspace(() => import("./CapaWorkspace"));
export const InternalAuditsWorkspace = lazyWorkspace(() => import("./InternalAuditsWorkspace"));
export const ManagementReviewWorkspace = lazyWorkspace(() => import("./ManagementReviewWorkspace"));
export const TqmsReportsWorkspace = lazyWorkspace(() => import("./TqmsReportsWorkspace"));
export const TrainingDashboardWorkspace = lazyWorkspace(() => import("./TrainingDashboardWorkspace"));
export const CourseBuilderWorkspace = lazyWorkspace(() => import("./CourseBuilderWorkspace"));
export const StaffTrainingWorkspace = lazyWorkspace(() => import("./StaffTrainingWorkspace"));
export const ExternalTrainingWorkspace = lazyWorkspace(() => import("./ExternalTrainingWorkspace"));
export const InternalDesignMockups = lazyWorkspace(() => import("./InternalDesignMockups"));
export const SectorWorkspace = lazyWorkspace(() => import("./SectorWorkspace"));
export const ProjectsWorkspace = lazyWorkspace(() => import("./ProjectsWorkspace"));
export const LogisticsWorkspace = lazyWorkspace(() => import("./LogisticsWorkspace"));
export const CommunicationsWorkspace = lazyWorkspace(() => import("./CommunicationsWorkspace"));
export const MessagingWorkspace = lazyWorkspace(() => import("./MessagingWorkspace"));
export const SocialWorkspace = lazyWorkspace(() => import("./SocialWorkspace"));
export const SettingsWorkspace = lazyWorkspace(() => import("./SettingsWorkspace"));
export const BillingWorkspace = lazyWorkspace(() => import("./BillingWorkspace"));
export const PlatformBillingWorkspace = lazyWorkspace(() => import("./PlatformBillingWorkspace"));
export const RecentMissionsPanel = lazyWorkspace(() => import("./RecentMissionsPanel"));
export const RepresentativesWorkspace = lazyWorkspace(() => import("./RepresentativesWorkspace"));
export const StrategyWorkspace = lazyWorkspace(() => import("./StrategyWorkspace"));
export const PotentialClientsWorkspace = lazyWorkspace(() => import("./PotentialClientsWorkspace"));
export const WiseWorkspace = lazyWorkspace(() => import("./WiseWorkspace"));
export const WhiteboardWorkspace = lazyWorkspace(() => import("./WhiteboardWorkspace"));
export const TestingWeatherPanel = lazyWorkspace(() => import("./TestingWeatherPanel"));
export const SupportWorkspace = lazyWorkspace(() => import("./SupportWorkspace"));
export const WhatsAppIntegrationWorkspace = lazyWorkspace(
  () => import("./WhatsAppIntegrationWorkspace"),
);
export const ExternalUsersWorkspace = lazyWorkspace(() => import("./ExternalUsersWorkspace"));
export const UserManagementWorkspace = lazyWorkspace(() => import("./UserManagementWorkspace"));
export const EngineeringDashboardWorkspace = lazyWorkspace(() => import("./EngineeringDashboardWorkspace"));
export const EngineeringResourcesWorkspace = lazyWorkspace(() => import("./EngineeringResourcesWorkspace"));
export const EngineeringCapacityWorkspace = lazyWorkspace(() => import("./EngineeringCapacityWorkspace"));
export const EngineeringSopWorkspace = lazyWorkspace(() => import("./EngineeringSopWorkspace"));
export const EngineeringSopRouter = lazyWorkspace(() => import("./EngineeringSopRouter"));
export const EngineeringTechnicalFilesWorkspace = lazyWorkspace(
  () => import("./EngineeringTechnicalFilesWorkspace"),
);
export const TechnologyDashboardWorkspace = lazyWorkspace(() => import("./TechnologyDashboardWorkspace"));
export const TechnologyArchitectureWorkspace = lazyWorkspace(
  () => import("./TechnologyArchitectureWorkspace"),
);
export const TechnologySoftwareWorkspace = lazyWorkspace(() => import("./TechnologySoftwareWorkspace"));
export const SoftwareSaasDashboardWorkspace = lazyWorkspace(
  () => import("./SoftwareSaasDashboardWorkspace"),
);
export const TechnologyPlaceholderWorkspace = lazyWorkspace(() => import("./TechnologyPlaceholderWorkspace"));
export const TelecommunicationsWorkspace = lazyWorkspace(() => import("./TelecommunicationsWorkspace"));
export const ExternalClientAccessWorkspace = lazyWorkspace(() => import("./ExternalClientAccessWorkspace"));
export const WebsiteManagementWorkspace = lazyWorkspace(() => import("./WebsiteManagementWorkspace"));
export const IntegrationsWorkspace = lazyWorkspace(() => import("./IntegrationsWorkspace"));
export const Unit311SupportWorkspace = lazyWorkspace(() => import("./Unit311SupportWorkspace"));
export const Unit311PlatformSupportWorkspace = lazyWorkspace(
  () => import("./Unit311PlatformSupportWorkspace"),
);
export const PlatformAnalyticsWorkspace = lazyWorkspace(() => import("./PlatformAnalyticsWorkspace"));
export const WebsiteAnalyticsWorkspace = lazyWorkspace(() => import("./WebsiteAnalyticsWorkspace"));
export const SystemHealthWorkspace = lazyWorkspace(() => import("./SystemHealthWorkspace"));
export const RealtimeVideoPipelineWorkspace = lazyWorkspace(
  () => import("./RealtimeVideoPipelineWorkspace"),
);
export const SaecFeedbackWorkspace = lazyWorkspace(() => import("./SaecFeedbackWorkspace"));
export const WebODMWorkspace = lazyWorkspace(() => import("./WebODMWorkspace"));
export const ManagementWorkspace = lazyWorkspace(
  () => import("@/components/central-capabilities/ManagementWorkspace"),
);
export const ContentStudioWorkspace = lazyWorkspace(
  () => import("@/components/central-capabilities/ContentStudioWorkspace"),
);
export const InternalWorkPackagesWorkspace = lazyWorkspace(
  () => import("./InternalWorkPackagesWorkspace"),
);

export const SalesManagementWorkspace = lazyWorkspace(
  () => import("./sales-management/SalesManagementWorkspace"),
);
export const SaecInstallationsDashboardWorkspace = lazyWorkspace(
  () => import("@/components/saec/installations/SaecInstallationsDashboardWorkspace"),
);
export const SaecInstallationsElevatorsWorkspace = lazyWorkspace(
  () => import("@/components/saec/installations/SaecInstallationsElevatorsWorkspace"),
);
export const SaecInstallationsEscalatorsWorkspace = lazyWorkspace(
  () => import("@/components/saec/installations/SaecInstallationsEscalatorsWorkspace"),
);
export const WolfEstateDashboard = lazyWorkspace(
  () => import("@/components/wolf/WolfEstateDashboard"),
);
export const WolfStableManagementWorkspace = lazyWorkspace(
  () => import("@/components/wolf/stable/WolfStableManagementWorkspace"),
);
export const WolfSafariParksWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfSafariParksWorkspace"),
);
export const WolfAnimalsSummaryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfAnimalsSummaryWorkspace"),
);
export const WolfContainmentSummaryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfContainmentSummaryWorkspace"),
);
export const WolfEnvironmentSummaryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfEnvironmentSummaryWorkspace"),
);
export const WolfDroneSummaryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfDroneSummaryWorkspace"),
);
export const WolfFleetSummaryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfFleetSummaryWorkspace"),
);
export const WolfAiWildlifeVisionDemo = lazyWorkspace(
  () => import("@/components/wolf/WolfAiWildlifeVisionDemo"),
);
export const WolfTestGroundWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfTestGroundWorkspace"),
);
export const WolfGroundWebRtcWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfGroundWebRtcWorkspace"),
);
export const WolfPhoneLinkWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfPhoneLinkWorkspace"),
);
export const WolfGuardDirectoryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfGuardDirectoryWorkspace"),
);
export const WolfPhoneAssetRegistryWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfPhoneAssetRegistryWorkspace"),
);
export const WolfVeterinaryConnectionWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfVeterinaryConnectionWorkspace"),
);
export const WolfCourseResponsesWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfCourseResponsesWorkspace"),
);
export const WolfPlantationChallengeWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfPlantationChallengeWorkspace"),
);
export const WolfSkyWorkspace = lazyWorkspace(
  () => import("@/components/wolf/WolfSkyWorkspace"),
);
export const WolfSharkWorkspace = lazyWorkspace(
  () => import("@/components/wolf/shark/WolfSharkWorkspace"),
);
export const PailexViewHost = lazyWorkspace(
  () => import("@/components/pailex/PailexViewHost"),
);
export const TelemetryDashboard = lazyWorkspace(() => import("@/components/telemetry/TelemetryDashboard"));
