export type QuestionType =
  | "mcq"
  | "multi"
  | "tf"
  | "fill"
  | "match"
  | "identify"
  | "output"
  | "error"
  | "pin"
  | "troubleshoot";

export type Difficulty = "Beginner" | "Intermediate" | "Advanced" | "Expert";

export interface QuestionInput {
  type: QuestionType;
  prompt: string;
  options?: string[];
  /** mcq/output/error/identify/pin/troubleshoot: index. multi: indices. tf: boolean. fill: accepted strings. match: array of right-side indices. */
  answer?: number | number[] | boolean | string | string[];
  pairs?: [string, string][];
  code?: string;
  explanation: string;
  why?: string[];
  difficulty?: Difficulty;
  points?: number;
}

export interface LessonInput {
  title: string;
  summary: string;
  duration: number;
  sections: { heading: string; body: string }[];
  code?: { language?: string; source: string; lines?: { line: string; text: string }[] };
  expectedOutput?: string;
  activity?: string;
  quiz?: QuestionInput[];
  simulated?: string;
}

export interface ComponentInput {
  slug: string;
  name: string;
  category: string;
  partNumber: string;
  description: string;
  datasheetUrl: string;
  interface: string;
  voltage: string;
  boards: string[];
  specs: Record<string, string>;
  pins: { name: string; role: string }[];
  what: string;
  why: string;
  how: string;
  inside: string;
  symbol: string;
  applications: string[];
  advantages: string[];
  limitations: string[];
  mistakes: string[];
  experiment: string;
  circuit?: string;
  exampleCode?: string;
  quiz: QuestionInput[];
  simulate?: "supported" | "partial" | "display-only";
}

export interface ProjectInput {
  slug: string;
  title: string;
  description: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  category: string;
  data: ProjectData;
}

export interface ProjectData {
  overview: string;
  problem: string;
  objectives: string[];
  components: { name: string; qty: number; spec: string }[];
  circuitDiagram: string;
  diagram?: string;
  pinTable: { componentPin: string; boardPin: string; note: string }[];
  steps: string[];
  sourceCode: string;
  codeExplanation: string;
  expectedOutput: string;
  testing: string[];
  commonErrors: { error: string; fix: string }[];
  applications: string[];
  futureImprovements: string[];
  quiz?: QuestionInput[];
}

export interface ChallengeInput {
  slug: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  type: "quiz" | "circuit" | "code" | "pin";
  xp: number;
  data: any;
}
