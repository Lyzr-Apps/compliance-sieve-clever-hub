import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import {
  FileText,
  Upload,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronRight,
  Download,
  RefreshCw,
  Filter,
  FileCheck,
  Database,
  BarChart,
  Settings,
  Home as HomeIcon,
  Loader2
} from 'lucide-react'

// Agent IDs from workflow_state.json
const AGENT_IDS = {
  constraintExtraction: '69694d88a5272eccb326b5ad',
  ruleTranslation: '69694da49ea90559bbf3d87e',
  gapAnalysis: '69694dc1a5272eccb326b5b3',
  universeSimulation: '69694de8a5272eccb326b5b4',
  reportGeneration: '69694e229ea90559bbf3d88b'
}

// TypeScript interfaces based on ACTUAL response schemas

// Constraint Extraction Agent Response
interface ExtractedConstraint {
  constraint_id: string
  text: string
  interpretations: {
    neutral: string
    conservative: string
    liberal: string
  }
  category: string
}

interface ConstraintExtractionResult {
  extracted_constraints: ExtractedConstraint[]
  document_metadata: {
    total_constraints_found: number
    ambiguous_constraints: number
    document_sections_analyzed: string[]
  }
}

// Rule Translation Agent Response
interface TranslatedRule {
  rule_id: string
  constraint_id: string
  rule_name: string
  rule_type: string
  sql_snippet: string
  python_code: string
  description: string
}

interface RuleTranslationResult {
  translated_rules: TranslatedRule[]
  translation_summary: {
    total_rules_generated: number
    pre_trade_rules: number
    post_trade_rules: number
    warnings: string[]
  }
}

// Gap Analysis Agent Response
interface GapAnalysisItem {
  constraint_id: string
  constraint_name: string
  pdf_value: string
  db_value: string
  status: 'matched' | 'missing' | 'mismatch' | 'partial'
  recommendation: string
}

interface GapAnalysisResult {
  gap_analysis_results: GapAnalysisItem[]
  summary_statistics: {
    total_constraints_analyzed: number
    matched_count: number
    missing_config_count: number
    partial_match_count: number
    mismatch_count: number
    compliance_score: number
  }
  what_if_scenarios: any[]
}

// Universe Simulation Agent Response
interface FunnelStage {
  stage_number: number
  rule_name: string
  constraint_description: string
  assets_before_filter: number
  assets_after_filter: number
  assets_removed: number
  reduction_percentage: number
  sample_removed_assets: {
    asset_id: string
    asset_name: string
    reason_excluded: string
  }[]
}

interface UniverseSimulationResult {
  simulation_metadata: {
    total_assets_initial: number
    total_assets_final: number
    total_reduction_percentage: number
    filters_applied: number
  }
  funnel_stages: FunnelStage[]
  final_universe: {
    total_securities: number
    breakdown_by_asset_class: {
      equity: number
      fixed_income: number
      alternatives: number
      cash: number
    }
    breakdown_by_region: {
      north_america: number
      europe: number
      asia_pacific: number
      emerging_markets: number
    }
  }
  visualization_data: {
    funnel_chart_data: {
      stage: string
      count: number
      percentage: number
    }[]
  }
}

// Report Generation Agent Response
interface ReportGenerationResult {
  response: string
  action_taken?: string
  data?: any
  suggestions?: string[]
}

// App state types
type Screen = 'dashboard' | 'extraction' | 'rules' | 'simulation' | 'report'

interface AppState {
  currentScreen: Screen
  uploadedFile: File | null
  selectedInterpretations: Record<string, 'neutral' | 'conservative' | 'liberal'>
  constraintData: NormalizedAgentResponse | null
  ruleData: NormalizedAgentResponse | null
  gapData: NormalizedAgentResponse | null
  simulationData: NormalizedAgentResponse | null
  reportData: NormalizedAgentResponse | null
  loading: boolean
  error: string | null
}

// Sample mandate data for dashboard
const sampleMandates = [
  {
    id: 'M001',
    clientName: 'ABC Pension Fund',
    lastVerified: '2026-01-10',
    status: 'compliant' as const,
    complianceScore: 98
  },
  {
    id: 'M002',
    clientName: 'XYZ Endowment',
    lastVerified: '2026-01-08',
    status: 'attention' as const,
    complianceScore: 85
  },
  {
    id: 'M003',
    clientName: 'Global REIT Fund',
    lastVerified: '2026-01-05',
    status: 'compliant' as const,
    complianceScore: 100
  }
]

// Sub-components defined outside Home() to prevent re-creation

function Sidebar({ currentScreen, onNavigate }: { currentScreen: Screen; onNavigate: (screen: Screen) => void }) {
  const menuItems = [
    { id: 'dashboard' as Screen, label: 'Dashboard', icon: HomeIcon },
    { id: 'extraction' as Screen, label: 'Guidelines', icon: FileText },
    { id: 'rules' as Screen, label: 'Rules', icon: Settings },
    { id: 'simulation' as Screen, label: 'Analysis', icon: Filter },
    { id: 'report' as Screen, label: 'Reports', icon: BarChart }
  ]

  return (
    <div className="w-64 bg-[#1a237e] text-white min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-xl font-bold">GSAM Compliance</h1>
        <p className="text-xs text-blue-200 mt-1">Investment Guidelines</p>
      </div>

      <nav className="space-y-2">
        {menuItems.map(item => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                currentScreen === item.id
                  ? 'bg-blue-600 text-white'
                  : 'text-blue-100 hover:bg-blue-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

function ProgressStepper({ currentStep }: { currentStep: number }) {
  const steps = [
    'Upload',
    'Extract',
    'Translate',
    'Analyze',
    'Report'
  ]

  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {steps.map((step, idx) => (
        <div key={step} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
                idx < currentStep
                  ? 'bg-[#4caf50] text-white'
                  : idx === currentStep
                  ? 'bg-[#1a237e] text-white'
                  : 'bg-gray-300 text-gray-600'
              }`}
            >
              {idx < currentStep ? <CheckCircle className="w-5 h-5" /> : idx + 1}
            </div>
            <span className="text-xs mt-1 text-gray-600">{step}</span>
          </div>
          {idx < steps.length - 1 && (
            <div
              className={`h-0.5 w-16 mx-2 ${
                idx < currentStep ? 'bg-[#4caf50]' : 'bg-gray-300'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  )
}

function DashboardScreen({ onUpload }: { onUpload: (file: File) => void }) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUpload(e.target.files[0])
    }
  }

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold text-gray-800 mb-6">Mandate Dashboard</h2>

      <div className="grid grid-cols-2 gap-8">
        {/* Left: Mandate Cards */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Active Mandates</h3>
          {sampleMandates.map(mandate => (
            <Card key={mandate.id} className="border-l-4 border-l-[#1a237e]">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{mandate.clientName}</CardTitle>
                    <CardDescription className="text-sm">ID: {mandate.id}</CardDescription>
                  </div>
                  <Badge
                    variant={mandate.status === 'compliant' ? 'default' : 'destructive'}
                    className={mandate.status === 'compliant' ? 'bg-[#4caf50]' : 'bg-[#f44336]'}
                  >
                    {mandate.status === 'compliant' ? 'Compliant' : 'Needs Attention'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Last Verified:</span>
                    <span className="font-medium">{mandate.lastVerified}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Compliance Score:</span>
                      <span className="font-semibold text-[#1a237e]">{mandate.complianceScore}%</span>
                    </div>
                    <Progress value={mandate.complianceScore} className="h-2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Right: Upload Zone */}
        <div>
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Upload New Guidelines</h3>
          <Card className="border-2 border-dashed border-gray-300 bg-gray-50">
            <CardContent className="flex flex-col items-center justify-center p-12">
              <Upload className="w-16 h-16 text-gray-400 mb-4" />
              <h4 className="text-lg font-semibold text-gray-700 mb-2">Drag & Drop PDF</h4>
              <p className="text-sm text-gray-500 mb-6 text-center">
                Upload investment guideline documents for compliance analysis
              </p>
              <label htmlFor="file-upload">
                <Button className="bg-[#1a237e] hover:bg-[#0d1556] cursor-pointer">
                  <Upload className="w-4 h-4 mr-2" />
                  Select PDF File
                </Button>
                <input
                  id="file-upload"
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
              <p className="text-xs text-gray-400 mt-4">Supported: PDF files only</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function ConstraintExtractionScreen({
  data,
  loading,
  error,
  selectedInterpretations,
  onExtract,
  onInterpretationChange,
  onGenerateRules
}: {
  data: NormalizedAgentResponse | null
  loading: boolean
  error: string | null
  selectedInterpretations: Record<string, 'neutral' | 'conservative' | 'liberal'>
  onExtract: () => void
  onInterpretationChange: (constraintId: string, interpretation: 'neutral' | 'conservative' | 'liberal') => void
  onGenerateRules: () => void
}) {
  const result = data?.result as ConstraintExtractionResult | undefined

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold text-gray-800 mb-2">Constraint Extraction</h2>
      <p className="text-gray-600 mb-6">Extract and interpret investment constraints from uploaded documents</p>

      <ProgressStepper currentStep={1} />

      {!data && (
        <Card className="mb-6">
          <CardContent className="p-8 text-center">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Ready to Extract Constraints</h3>
            <p className="text-gray-600 mb-6">Click the button below to analyze the uploaded PDF</p>
            <Button
              onClick={onExtract}
              disabled={loading}
              className="bg-[#1a237e] hover:bg-[#0d1556]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Extracting...
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4 mr-2" />
                  Extract Constraints
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="mb-6 border-[#f44336]">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-[#f44336] mt-0.5" />
              <div>
                <h4 className="font-semibold text-[#f44336] mb-1">Extraction Error</h4>
                <p className="text-sm text-gray-600">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {data?.status === 'error' && (
        <Card className="mb-6 border-[#f44336]">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#f44336] mt-0.5" />
              <div>
                <h4 className="font-semibold text-[#f44336] mb-1">Agent Error</h4>
                <p className="text-sm text-gray-600">{data.message || 'Unknown error occurred'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {data?.status === 'success' && result && (
        <>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Document Analysis Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-3xl font-bold text-[#1a237e]">
                    {result.document_metadata.total_constraints_found}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Total Constraints</div>
                </div>
                <div className="text-center p-4 bg-yellow-50 rounded-lg">
                  <div className="text-3xl font-bold text-yellow-700">
                    {result.document_metadata.ambiguous_constraints}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Ambiguous</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-3xl font-bold text-[#4caf50]">
                    {result.document_metadata.document_sections_analyzed?.length || 0}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Sections Analyzed</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4 mb-6">
            <h3 className="text-xl font-semibold text-gray-800">Extracted Constraints</h3>
            {result.extracted_constraints?.length > 0 ? (
              result.extracted_constraints.map((constraint: any, idx: number) => (
                <Card key={idx} className="border-l-4 border-l-[#1a237e]">
                  <CardHeader>
                    <CardTitle className="text-lg">Constraint {idx + 1}</CardTitle>
                    <CardDescription>{constraint.text || constraint.description || 'No description'}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm font-semibold text-gray-700 mb-2 block">
                          Select Interpretation:
                        </label>
                        <div className="grid grid-cols-3 gap-3">
                          {['neutral', 'conservative', 'liberal'].map(interp => (
                            <button
                              key={interp}
                              onClick={() => onInterpretationChange(
                                constraint.constraint_id || `constraint-${idx}`,
                                interp as 'neutral' | 'conservative' | 'liberal'
                              )}
                              className={`p-3 border-2 rounded-lg text-sm transition-all ${
                                selectedInterpretations[constraint.constraint_id || `constraint-${idx}`] === interp
                                  ? 'border-[#1a237e] bg-blue-50'
                                  : 'border-gray-300 hover:border-gray-400'
                              }`}
                            >
                              <div className="font-semibold capitalize mb-1">{interp}</div>
                              <div className="text-xs text-gray-600">
                                {constraint.interpretations?.[interp] || `${interp} interpretation`}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card>
                <CardContent className="p-6 text-center text-gray-500">
                  No constraints extracted. The document may not contain parseable constraints.
                </CardContent>
              </Card>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              onClick={onGenerateRules}
              className="bg-[#4caf50] hover:bg-[#45a049]"
            >
              Generate Rules
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function RulesAndGapScreen({
  ruleData,
  gapData,
  ruleLoading,
  gapLoading,
  error,
  onRunGapAnalysis,
  onSimulateUniverse
}: {
  ruleData: NormalizedAgentResponse | null
  gapData: NormalizedAgentResponse | null
  ruleLoading: boolean
  gapLoading: boolean
  error: string | null
  onRunGapAnalysis: () => void
  onSimulateUniverse: () => void
}) {
  const ruleResult = ruleData?.result as RuleTranslationResult | undefined
  const gapResult = gapData?.result as GapAnalysisResult | undefined

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold text-gray-800 mb-2">Rules & Gap Analysis</h2>
      <p className="text-gray-600 mb-6">Sentinel-compatible rules and compliance gap identification</p>

      <ProgressStepper currentStep={2} />

      {error && (
        <Card className="mb-6 border-[#f44336]">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-[#f44336] mt-0.5" />
              <div>
                <h4 className="font-semibold text-[#f44336] mb-1">Error</h4>
                <p className="text-sm text-gray-600">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-6 mb-6">
        {/* Left: Rules */}
        <div>
          <h3 className="text-xl font-semibold text-gray-800 mb-4">Generated Rules</h3>

          {ruleData?.status === 'success' && ruleResult && (
            <>
              <Card className="mb-4">
                <CardHeader>
                  <CardTitle className="text-lg">Translation Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <div className="text-gray-600">Total Rules</div>
                      <div className="text-2xl font-bold text-[#1a237e]">
                        {ruleResult.translation_summary.total_rules_generated}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-600">Pre-Trade</div>
                      <div className="text-2xl font-bold text-blue-600">
                        {ruleResult.translation_summary.pre_trade_rules}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-600">Post-Trade</div>
                      <div className="text-2xl font-bold text-green-600">
                        {ruleResult.translation_summary.post_trade_rules}
                      </div>
                    </div>
                  </div>
                  {ruleResult.translation_summary.warnings?.length > 0 && (
                    <div className="mt-4 p-3 bg-yellow-50 rounded-lg">
                      <div className="text-sm font-semibold text-yellow-800 mb-1">Warnings:</div>
                      <ul className="text-xs text-yellow-700 space-y-1">
                        {ruleResult.translation_summary.warnings.map((warning, idx) => (
                          <li key={idx}>• {warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>

              <ScrollArea className="h-96">
                <div className="space-y-3">
                  {ruleResult.translated_rules?.length > 0 ? (
                    ruleResult.translated_rules.map((rule: any, idx: number) => (
                      <Card key={idx} className="border-l-4 border-l-blue-500">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">{rule.rule_name || `Rule ${idx + 1}`}</CardTitle>
                          <CardDescription className="text-xs">
                            Type: {rule.rule_type || 'N/A'}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            <p className="text-sm text-gray-700">{rule.description || 'No description'}</p>
                            {rule.sql_snippet && (
                              <details className="text-xs">
                                <summary className="cursor-pointer font-semibold text-gray-600">
                                  SQL Code
                                </summary>
                                <pre className="mt-2 p-2 bg-gray-900 text-green-400 rounded overflow-x-auto">
                                  {rule.sql_snippet}
                                </pre>
                              </details>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card>
                      <CardContent className="p-6 text-center text-gray-500">
                        No rules generated
                      </CardContent>
                    </Card>
                  )}
                </div>
              </ScrollArea>
            </>
          )}

          {ruleData?.status === 'error' && (
            <Card className="border-[#f44336]">
              <CardContent className="p-6 text-center">
                <AlertCircle className="w-12 h-12 text-[#f44336] mx-auto mb-3" />
                <p className="text-sm text-gray-600">{ruleData.message || 'Failed to generate rules'}</p>
              </CardContent>
            </Card>
          )}

          {ruleLoading && (
            <Card>
              <CardContent className="p-8 text-center">
                <Loader2 className="w-12 h-12 text-[#1a237e] mx-auto mb-3 animate-spin" />
                <p className="text-sm text-gray-600">Generating rules...</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Gap Analysis */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold text-gray-800">Gap Analysis</h3>
            {!gapData && !gapLoading && (
              <Button
                onClick={onRunGapAnalysis}
                className="bg-[#1a237e] hover:bg-[#0d1556]"
                size="sm"
              >
                <Database className="w-4 h-4 mr-2" />
                Run Analysis
              </Button>
            )}
          </div>

          {gapData?.status === 'success' && gapResult && (
            <>
              <Card className="mb-4">
                <CardHeader>
                  <CardTitle className="text-lg">Summary Statistics</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Compliance Score</span>
                      <span className="text-2xl font-bold text-[#1a237e]">
                        {gapResult.summary_statistics.compliance_score}%
                      </span>
                    </div>
                    <Progress value={gapResult.summary_statistics.compliance_score} className="h-2" />
                    <div className="grid grid-cols-2 gap-2 text-xs mt-4">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-[#4caf50]" />
                        <span>Matched: {gapResult.summary_statistics.matched_count}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-[#f44336]" />
                        <span>Missing: {gapResult.summary_statistics.missing_config_count}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-yellow-500" />
                        <span>Partial: {gapResult.summary_statistics.partial_match_count}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-orange-500" />
                        <span>Mismatch: {gapResult.summary_statistics.mismatch_count}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Constraint</TableHead>
                      <TableHead>PDF</TableHead>
                      <TableHead>DB</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gapResult.gap_analysis_results?.length > 0 ? (
                      gapResult.gap_analysis_results.map((item: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium text-xs">
                            {item.constraint_name || item.constraint_id || 'N/A'}
                          </TableCell>
                          <TableCell className="text-xs">{item.pdf_value || 'N/A'}</TableCell>
                          <TableCell className="text-xs">{item.db_value || 'N/A'}</TableCell>
                          <TableCell>
                            <Badge
                              variant={item.status === 'matched' ? 'default' : 'destructive'}
                              className={
                                item.status === 'matched'
                                  ? 'bg-[#4caf50]'
                                  : item.status === 'missing'
                                  ? 'bg-[#f44336]'
                                  : item.status === 'partial'
                                  ? 'bg-yellow-500'
                                  : 'bg-orange-500'
                              }
                            >
                              {item.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-gray-500">
                          No gap analysis results
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </>
          )}

          {gapData?.status === 'error' && (
            <Card className="border-[#f44336]">
              <CardContent className="p-6 text-center">
                <AlertCircle className="w-12 h-12 text-[#f44336] mx-auto mb-3" />
                <p className="text-sm text-gray-600">{gapData.message || 'Gap analysis failed'}</p>
              </CardContent>
            </Card>
          )}

          {gapLoading && (
            <Card>
              <CardContent className="p-8 text-center">
                <Loader2 className="w-12 h-12 text-[#1a237e] mx-auto mb-3 animate-spin" />
                <p className="text-sm text-gray-600">Running gap analysis...</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {gapData?.status === 'success' && (
        <div className="flex justify-end">
          <Button
            onClick={onSimulateUniverse}
            className="bg-[#4caf50] hover:bg-[#45a049]"
          >
            Simulate Universe
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      )}
    </div>
  )
}

function UniverseSimulationScreen({
  data,
  loading,
  error,
  onSimulate,
  onGenerateReport
}: {
  data: NormalizedAgentResponse | null
  loading: boolean
  error: string | null
  onSimulate: () => void
  onGenerateReport: () => void
}) {
  const result = data?.result as UniverseSimulationResult | undefined

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold text-gray-800 mb-2">Universe Simulation</h2>
      <p className="text-gray-600 mb-6">Visualize filtering cascade and final investment universe</p>

      <ProgressStepper currentStep={3} />

      {!data && (
        <Card className="mb-6">
          <CardContent className="p-8 text-center">
            <Filter className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Ready to Simulate</h3>
            <p className="text-gray-600 mb-6">Run universe simulation to see filtering results</p>
            <Button
              onClick={onSimulate}
              disabled={loading}
              className="bg-[#1a237e] hover:bg-[#0d1556]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Simulating...
                </>
              ) : (
                <>
                  <Filter className="w-4 h-4 mr-2" />
                  Simulate Universe
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="mb-6 border-[#f44336]">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-[#f44336] mt-0.5" />
              <div>
                <h4 className="font-semibold text-[#f44336] mb-1">Simulation Error</h4>
                <p className="text-sm text-gray-600">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {data?.status === 'success' && result && (
        <>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Simulation Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-3xl font-bold text-[#1a237e]">
                    {result.simulation_metadata.total_assets_initial.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Initial Assets</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-3xl font-bold text-[#4caf50]">
                    {result.simulation_metadata.total_assets_final.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Final Assets</div>
                </div>
                <div className="text-center p-4 bg-red-50 rounded-lg">
                  <div className="text-3xl font-bold text-[#f44336]">
                    {result.simulation_metadata.total_reduction_percentage.toFixed(1)}%
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Reduction</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-3xl font-bold text-purple-700">
                    {result.simulation_metadata.filters_applied}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Filters Applied</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Funnel Visualization */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Funnel Visualization</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {result.visualization_data.funnel_chart_data.map((stage, idx) => {
                  const maxWidth = 100
                  const width = stage.percentage
                  return (
                    <div key={idx} className="flex items-center gap-4">
                      <div className="w-48 text-sm font-medium text-gray-700 truncate">
                        {stage.stage}
                      </div>
                      <div className="flex-1">
                        <div className="relative h-12 bg-gray-100 rounded-lg overflow-hidden">
                          <div
                            className="absolute h-full bg-gradient-to-r from-[#1a237e] to-[#4caf50] flex items-center justify-end pr-4 transition-all"
                            style={{ width: `${width}%` }}
                          >
                            <span className="text-white font-semibold text-sm">
                              {stage.count.toLocaleString()} ({stage.percentage.toFixed(1)}%)
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* Filter Breakdown */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Filter Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {result.funnel_stages.map((stage, idx) => (
                    <Card key={idx} className="border-l-4 border-l-orange-500">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg">
                              Stage {stage.stage_number}: {stage.rule_name}
                            </CardTitle>
                            <CardDescription className="text-sm">
                              {stage.constraint_description}
                            </CardDescription>
                          </div>
                          <Badge className="bg-red-100 text-red-800">
                            -{stage.reduction_percentage.toFixed(1)}%
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-3 gap-2 text-sm mb-3">
                          <div>
                            <div className="text-gray-600">Before</div>
                            <div className="font-bold text-blue-600">
                              {stage.assets_before_filter.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-gray-600">After</div>
                            <div className="font-bold text-green-600">
                              {stage.assets_after_filter.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-gray-600">Removed</div>
                            <div className="font-bold text-red-600">
                              {stage.assets_removed.toLocaleString()}
                            </div>
                          </div>
                        </div>
                        {stage.sample_removed_assets?.length > 0 && (
                          <details className="text-xs">
                            <summary className="cursor-pointer font-semibold text-gray-600 mb-2">
                              Sample Removed Assets ({stage.sample_removed_assets.length})
                            </summary>
                            <div className="space-y-2 pl-4">
                              {stage.sample_removed_assets.map((asset, aIdx) => (
                                <div key={aIdx} className="border-l-2 border-gray-300 pl-3">
                                  <div className="font-semibold">{asset.asset_name}</div>
                                  <div className="text-gray-600">ID: {asset.asset_id}</div>
                                  <div className="text-red-600 italic">{asset.reason_excluded}</div>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Final Universe Breakdown */}
          <div className="grid grid-cols-2 gap-6 mb-6">
            <Card>
              <CardHeader>
                <CardTitle>Final Universe - Asset Class</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(result.final_universe.breakdown_by_asset_class).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="text-sm capitalize">{key.replace('_', ' ')}</span>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={(value / result.final_universe.total_securities) * 100}
                          className="w-32 h-2"
                        />
                        <span className="text-sm font-semibold w-12 text-right">{value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Final Universe - Region</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(result.final_universe.breakdown_by_region).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="text-sm capitalize">{key.replace('_', ' ')}</span>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={(value / result.final_universe.total_securities) * 100}
                          className="w-32 h-2"
                        />
                        <span className="text-sm font-semibold w-12 text-right">{value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={onGenerateReport}
              className="bg-[#4caf50] hover:bg-[#45a049]"
            >
              Generate Report
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function ComplianceReportScreen({
  data,
  loading,
  error,
  onGenerate,
  onNewAnalysis
}: {
  data: NormalizedAgentResponse | null
  loading: boolean
  error: string | null
  onGenerate: () => void
  onNewAnalysis: () => void
}) {
  const result = data?.result as ReportGenerationResult | undefined

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold text-gray-800 mb-2">Compliance Report</h2>
      <p className="text-gray-600 mb-6">Comprehensive investment guidelines compliance analysis</p>

      <ProgressStepper currentStep={4} />

      {!data && (
        <Card className="mb-6">
          <CardContent className="p-8 text-center">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Ready to Generate Report</h3>
            <p className="text-gray-600 mb-6">Compile all analysis into a comprehensive report</p>
            <Button
              onClick={onGenerate}
              disabled={loading}
              className="bg-[#1a237e] hover:bg-[#0d1556]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4 mr-2" />
                  Generate Report
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="mb-6 border-[#f44336]">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-[#f44336] mt-0.5" />
              <div>
                <h4 className="font-semibold text-[#f44336] mb-1">Report Generation Error</h4>
                <p className="text-sm text-gray-600">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {data?.status === 'success' && result && (
        <>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Report Preview</CardTitle>
              <CardDescription>Generated on {new Date().toLocaleDateString()}</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96 pr-4">
                <div className="prose prose-sm max-w-none">
                  <div className="whitespace-pre-wrap text-gray-700">
                    {result.response || 'Report content generated successfully'}
                  </div>

                  {result.data && (
                    <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                      <h4 className="font-semibold mb-2">Additional Data:</h4>
                      <pre className="text-xs overflow-x-auto">
                        {JSON.stringify(result.data, null, 2)}
                      </pre>
                    </div>
                  )}

                  {result.suggestions && result.suggestions.length > 0 && (
                    <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                      <h4 className="font-semibold mb-2 text-[#1a237e]">Recommendations:</h4>
                      <ul className="space-y-1">
                        {result.suggestions.map((suggestion, idx) => (
                          <li key={idx} className="text-sm text-gray-700">• {suggestion}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <div className="flex gap-4 justify-end">
            <Button
              onClick={onNewAnalysis}
              variant="outline"
              className="border-[#1a237e] text-[#1a237e]"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              New Analysis
            </Button>
            <Button className="bg-[#4caf50] hover:bg-[#45a049]">
              <Download className="w-4 h-4 mr-2" />
              Download PDF
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

// Main Component
export default function Home() {
  const [state, setState] = useState<AppState>({
    currentScreen: 'dashboard',
    uploadedFile: null,
    selectedInterpretations: {},
    constraintData: null,
    ruleData: null,
    gapData: null,
    simulationData: null,
    reportData: null,
    loading: false,
    error: null
  })

  const handleFileUpload = (file: File) => {
    setState(prev => ({ ...prev, uploadedFile: file, currentScreen: 'extraction', error: null }))
  }

  const handleExtractConstraints = async () => {
    setState(prev => ({ ...prev, loading: true, error: null }))
    try {
      const result = await callAIAgent(
        `Extract investment constraints from the uploaded PDF document. Analyze the document for compliance requirements, credit ratings, country restrictions, asset limits, and other investment guidelines.`,
        AGENT_IDS.constraintExtraction
      )

      if (result.success) {
        setState(prev => ({ ...prev, constraintData: result.response, loading: false }))
      } else {
        setState(prev => ({ ...prev, error: result.error || 'Failed to extract constraints', loading: false }))
      }
    } catch (err) {
      setState(prev => ({ ...prev, error: 'Network error during extraction', loading: false }))
    }
  }

  const handleInterpretationChange = (constraintId: string, interpretation: 'neutral' | 'conservative' | 'liberal') => {
    setState(prev => ({
      ...prev,
      selectedInterpretations: {
        ...prev.selectedInterpretations,
        [constraintId]: interpretation
      }
    }))
  }

  const handleGenerateRules = async () => {
    setState(prev => ({ ...prev, loading: true, error: null, currentScreen: 'rules' }))
    try {
      const constraintResult = state.constraintData?.result as ConstraintExtractionResult
      const interpretationsText = JSON.stringify({
        constraints: constraintResult?.extracted_constraints,
        selected_interpretations: state.selectedInterpretations
      })

      const result = await callAIAgent(
        `Translate the following investment constraints into Sentinel-compatible rules:\n${interpretationsText}`,
        AGENT_IDS.ruleTranslation
      )

      if (result.success) {
        setState(prev => ({ ...prev, ruleData: result.response, loading: false }))
      } else {
        setState(prev => ({ ...prev, error: result.error || 'Failed to generate rules', loading: false }))
      }
    } catch (err) {
      setState(prev => ({ ...prev, error: 'Network error during rule generation', loading: false }))
    }
  }

  const handleRunGapAnalysis = async () => {
    setState(prev => ({ ...prev, loading: true, error: null }))
    try {
      const ruleResult = state.ruleData?.result as RuleTranslationResult
      const analysisInput = JSON.stringify({
        translated_rules: ruleResult?.translated_rules
      })

      const result = await callAIAgent(
        `Perform gap analysis comparing PDF constraints against database configuration:\n${analysisInput}`,
        AGENT_IDS.gapAnalysis
      )

      if (result.success) {
        setState(prev => ({ ...prev, gapData: result.response, loading: false }))
      } else {
        setState(prev => ({ ...prev, error: result.error || 'Failed to run gap analysis', loading: false }))
      }
    } catch (err) {
      setState(prev => ({ ...prev, error: 'Network error during gap analysis', loading: false }))
    }
  }

  const handleSimulateUniverse = async () => {
    setState(prev => ({ ...prev, loading: true, error: null, currentScreen: 'simulation' }))
    try {
      const result = await callAIAgent(
        `Simulate universe filtering based on the compliance rules and show the funnel visualization`,
        AGENT_IDS.universeSimulation
      )

      if (result.success) {
        setState(prev => ({ ...prev, simulationData: result.response, loading: false }))
      } else {
        setState(prev => ({ ...prev, error: result.error || 'Failed to simulate universe', loading: false }))
      }
    } catch (err) {
      setState(prev => ({ ...prev, error: 'Network error during simulation', loading: false }))
    }
  }

  const handleGenerateReport = async () => {
    setState(prev => ({ ...prev, loading: true, error: null, currentScreen: 'report' }))
    try {
      const allData = {
        constraints: state.constraintData?.result,
        rules: state.ruleData?.result,
        gap_analysis: state.gapData?.result,
        simulation: state.simulationData?.result
      }

      const result = await callAIAgent(
        `Generate a comprehensive compliance report based on the following analysis:\n${JSON.stringify(allData, null, 2)}`,
        AGENT_IDS.reportGeneration
      )

      if (result.success) {
        setState(prev => ({ ...prev, reportData: result.response, loading: false }))
      } else {
        setState(prev => ({ ...prev, error: result.error || 'Failed to generate report', loading: false }))
      }
    } catch (err) {
      setState(prev => ({ ...prev, error: 'Network error during report generation', loading: false }))
    }
  }

  const handleNewAnalysis = () => {
    setState({
      currentScreen: 'dashboard',
      uploadedFile: null,
      selectedInterpretations: {},
      constraintData: null,
      ruleData: null,
      gapData: null,
      simulationData: null,
      reportData: null,
      loading: false,
      error: null
    })
  }

  const handleNavigate = (screen: Screen) => {
    setState(prev => ({ ...prev, currentScreen: screen }))
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      <Sidebar currentScreen={state.currentScreen} onNavigate={handleNavigate} />

      <main className="flex-1">
        {state.currentScreen === 'dashboard' && (
          <DashboardScreen onUpload={handleFileUpload} />
        )}

        {state.currentScreen === 'extraction' && (
          <ConstraintExtractionScreen
            data={state.constraintData}
            loading={state.loading}
            error={state.error}
            selectedInterpretations={state.selectedInterpretations}
            onExtract={handleExtractConstraints}
            onInterpretationChange={handleInterpretationChange}
            onGenerateRules={handleGenerateRules}
          />
        )}

        {state.currentScreen === 'rules' && (
          <RulesAndGapScreen
            ruleData={state.ruleData}
            gapData={state.gapData}
            ruleLoading={state.loading}
            gapLoading={state.loading}
            error={state.error}
            onRunGapAnalysis={handleRunGapAnalysis}
            onSimulateUniverse={handleSimulateUniverse}
          />
        )}

        {state.currentScreen === 'simulation' && (
          <UniverseSimulationScreen
            data={state.simulationData}
            loading={state.loading}
            error={state.error}
            onSimulate={handleSimulateUniverse}
            onGenerateReport={handleGenerateReport}
          />
        )}

        {state.currentScreen === 'report' && (
          <ComplianceReportScreen
            data={state.reportData}
            loading={state.loading}
            error={state.error}
            onGenerate={handleGenerateReport}
            onNewAnalysis={handleNewAnalysis}
          />
        )}
      </main>
    </div>
  )
}
