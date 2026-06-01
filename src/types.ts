/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Stakeholder {
  name: string;
  role: string;
  avatarSeed?: string;
  involvement: string;
}

export interface Topic {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  presenter: string; // Refers to a Stakeholder name or general tag
  breakdown?: string[];
  requiredMaterials?: string[];
}

export interface MeetingAgenda {
  meetingTitle: string;
  meetingDescription: string;
  stakeholders: Stakeholder[];
  totalDurationMinutes: number;
  topics: Topic[];
  suggestedFormat: string;
}

export interface AppFile {
  name: string;
  size: number;
  type: string;
  content?: string; // If text-based
  base64?: string; // If image-based or binary
  lastModified: number;
}

export interface AgendaRisk {
  topicId?: string;
  topicTitle: string;
  severity: "low" | "medium" | "critical";
  conflictType: string;
  description: string;
  suggestion: string;
}

export interface AgendaRiskAssessment {
  overallRiskScore: string;
  summary: string;
  risks: AgendaRisk[];
  tips: string[];
}
