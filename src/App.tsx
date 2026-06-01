/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, useMemo, DragEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import { 
  Upload, 
  FileText, 
  Image as ImageIcon, 
  Trash2, 
  Play, 
  Pause, 
  RotateCcw, 
  SkipForward, 
  SkipBack, 
  Search, 
  Filter, 
  Calendar, 
  Clock, 
  Users, 
  BookOpen, 
  Download, 
  Copy, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileCode,
  MessageSquare,
  Send,
  Share2
} from 'lucide-react';
import { sampleAgenda } from './data/sampleAgenda';
import { MeetingAgenda, AppFile, Topic, Stakeholder, AgendaRisk, AgendaRiskAssessment } from './types';

export default function App() {
  // Application state
  const [agenda, setAgenda] = useState<MeetingAgenda>(sampleAgenda);
  const [uploadedFiles, setUploadedFiles] = useState<AppFile[]>([]);
  const [manualNotes, setManualNotes] = useState<string>("");
  const [additionalInstructions, setAdditionalInstructions] = useState<string>("");
  const [startTime, setStartTime] = useState<string>("09:00");

  // Risk Assessment state
  const [riskAssessment, setRiskAssessment] = useState<AgendaRiskAssessment | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [assessmentError, setAssessmentError] = useState<string | null>(null);

  // Coach Marjan Chat state
  const [marjanQuestion, setMarjanQuestion] = useState("");
  const [marjanAnswer, setMarjanAnswer] = useState<string | null>(null);
  const [marjanLoading, setMarjanLoading] = useState(false);
  const [marjanError, setMarjanError] = useState<string | null>(null);
  
  // Searching & Filtering Topics
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPresenterFilter, setSelectedPresenterFilter] = useState("all");
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>("intro-alignment");

  // Loading state
  const [isLoading, setIsLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Simulation run state (Practice Facilitator)
  const [isSimulating, setIsSimulating] = useState(false);
  const [currentTopicIndex, setCurrentTopicIndex] = useState(0);
  const [simRemainingSeconds, setSimRemainingSeconds] = useState(0);
  const [timerIsActive, setTimerIsActive] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Status message rotation helper
  const loadingPhases = [
    "Reading document files...",
    "Extracting meeting stakeholders...",
    "Defining core outcomes & goals...",
    "Drafting action-driven talking points...",
    "Computing optimal session offsets...",
    "Formatting responsive agenda visualizers..."
  ];

  // Drag and drop target state
  const [isDragging, setIsDragging] = useState(false);

  // Notification Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Trigger copy toast
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Check for shared agendas in URL query parameters on mount
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const sharedData = urlParams.get('shared');
      if (sharedData) {
        const decodeShared = (str: string) => {
          const binary = atob(str);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const decoder = new TextDecoder('utf-8');
          const jsonStr = decoder.decode(bytes);
          return JSON.parse(jsonStr);
        };

        const decoded = decodeShared(sharedData);
        if (decoded && decoded.agenda && decoded.agenda.meetingTitle) {
          setAgenda(decoded.agenda);
          if (decoded.metadata && decoded.metadata.startTime) {
            setStartTime(decoded.metadata.startTime);
          }
          if (decoded.agenda.topics && decoded.agenda.topics.length > 0) {
            setExpandedTopicId(decoded.agenda.topics[0].id || decoded.agenda.topics[0].title);
          }
          triggerToast("Shared agenda blueprint loaded!");
          
          // Clear query param so the user doesn't get re-loaded with stale data on next manual refresh
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    } catch (e) {
      console.error("Failed to parse shared agenda from URL parameter:", e);
    }
  }, []);

  // Convert files to text/base64 upon drop or select
  const handleFileSelection = async (files: FileList) => {
    setErrorMessage(null);
    const loadedFiles: AppFile[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isImage = file.type.startsWith("image/");
      const isText = file.type === "text/plain" || 
                     file.type === "text/markdown" || 
                     file.type === "application/json" || 
                     file.name.endsWith(".md") || 
                     file.name.endsWith(".csv") ||
                     file.name.endsWith(".txt");

      if (!isImage && !isText) {
        setErrorMessage(`File format not directly supported. You can copy/paste raw text into the input box below for files like PDFs or Word docs.`);
        continue;
      }

      await new Promise<void>((resolve) => {
        const reader = new FileReader();

        if (isText) {
          reader.onload = (e) => {
            loadedFiles.push({
              name: file.name,
              size: file.size,
              type: file.type || "text/plain",
              content: e.target?.result as string,
              lastModified: file.lastModified
            });
            resolve();
          };
          reader.readAsText(file);
        } else if (isImage) {
          reader.onload = (e) => {
            loadedFiles.push({
              name: file.name,
              size: file.size,
              type: file.type,
              base64: e.target?.result as string,
              lastModified: file.lastModified
            });
            resolve();
          };
          reader.readAsDataURL(file);
        }
      });
    }

    setUploadedFiles(prev => [...prev, ...loadedFiles]);
    triggerToast(`Added ${loadedFiles.length} file(s) successfully!`);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileSelection(e.dataTransfer.files);
    }
  };

  const deleteFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, idx) => idx !== index));
    triggerToast("File removed");
  };

  // Compile full text input to send to backend helper
  const getAggregatedInputText = () => {
    let combined = "";
    if (manualNotes.trim()) {
      combined += `USER SCRATCHPAD & NOTES:\n${manualNotes}\n\n`;
    }
    uploadedFiles.forEach(file => {
      if (file.content) {
        combined += `FILE CONTENT [${file.name}]:\n${file.content}\n\n`;
      }
    });
    return combined;
  };

  // Submit parsed items to server to fetch Gemini built agenda
  const generateAgenda = async () => {
    const textData = getAggregatedInputText().trim();
    const images = uploadedFiles
      .filter(f => f.base64)
      .map(f => ({ mimeType: f.type, base64: f.base64 }));

    if (!textData && images.length === 0) {
      setErrorMessage("Please write some notes, paste transcripts, or upload at least one document file/image.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    let phaseIndex = 0;
    setLoadingPhase(loadingPhases[0]);

    // Periodically shift subtle progress indicators
    const interval = setInterval(() => {
      phaseIndex = (phaseIndex + 1) % loadingPhases.length;
      setLoadingPhase(loadingPhases[phaseIndex]);
    }, 2500);

    try {
      const response = await fetch("/api/generate-agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textData,
          filesInfo: uploadedFiles.map(f => ({ name: f.name, type: f.type })),
          images: images,
          additionalInstructions: additionalInstructions
        })
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error || "Failed to organize agenda. Please try again.");
      }

      const generated: MeetingAgenda = await response.json();
      setAgenda(generated);
      setRiskAssessment(null); // Clear assessment for new agenda
      
      // Select the first topic as default expanded node
      if (generated.topics && generated.topics.length > 0) {
        setExpandedTopicId(generated.topics[0].id);
      }
      
      // Stop any running simulations
      setIsSimulating(false);
      setTimerIsActive(false);

      triggerToast("Agendify complete! Your meeting timeline is generated.");
    } catch (e: any) {
      console.error(e);
      setErrorMessage(e.message || "Something went wrong while communicating with Gemini.");
    } finally {
      clearInterval(interval);
      setIsLoading(false);
    }
  };

  // Run LLM Risk Assessment on the current meeting composition and metrics
  const runRiskAssessment = async () => {
    setIsAssessing(true);
    setAssessmentError(null);
    try {
      const response = await fetch("/api/assess-agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agenda })
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error || "Failed to analyze risk elements.");
      }

      const assessment: AgendaRiskAssessment = await response.json();
      setRiskAssessment(assessment);
      triggerToast("Risk analysis complete! Summary has been compiled below.");
    } catch (e: any) {
      console.error(e);
      setAssessmentError(e.message || "Failed to communicate with the risk auditor.");
    } finally {
      setIsAssessing(false);
    }
  };

  // Run instant 24/7 custom coach Q&A with Coach Marjan
  const askCoachMarjan = async () => {
    if (!marjanQuestion.trim()) return;
    setMarjanLoading(true);
    setMarjanError(null);
    setMarjanAnswer(null);
    try {
      const response = await fetch("/api/ask-marjan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          question: marjanQuestion, 
          agenda 
        })
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error || "Instant Coach could not respond at this time. Try again.");
      }

      const result = await response.json();
      setMarjanAnswer(result.reply);
      triggerToast("Marjan (مرجان) responded instantly!");
    } catch (e: any) {
      console.error(e);
      setMarjanError(e.message || "Failed to establish dynamic connection to Coach Marjan.");
    } finally {
      setMarjanLoading(false);
    }
  };


  // Calculate timelines dynamically based on starting user hours clock
  const topicsWithTimestamps = useMemo(() => {
    let currentTotalMinutes = 0;
    const [startHour, startMin] = startTime.split(":").map(Number);

    return agenda.topics.map((topic) => {
      const itemStartTotal = startHour * 60 + startMin + currentTotalMinutes;
      const itemEndTotal = itemStartTotal + topic.durationMinutes;

      const formatClockTime = (totalMin: number) => {
        const hrs = Math.floor(totalMin / 60) % 24;
        const mins = totalMin % 60;
        const ampm = hrs >= 12 ? 'PM' : 'AM';
        const displayHrs = hrs % 12 === 0 ? 12 : hrs % 12;
        const displayMins = mins.toString().padStart(2, "0");
        return `${displayHrs}:${displayMins} ${ampm}`;
      };

      currentTotalMinutes += topic.durationMinutes;

      return {
        ...topic,
        startClock: formatClockTime(itemStartTotal),
        endClock: formatClockTime(itemEndTotal),
        rawStartMinutes: itemStartTotal
      };
    });
  }, [agenda.topics, startTime]);

  // Compute Presenter Roster counts
  const presenterMeetingShare = useMemo(() => {
    const totalMin = agenda.totalDurationMinutes || 1;
    const shareMap: Record<string, number> = {};
    agenda.topics.forEach(t => {
      shareMap[t.presenter] = (shareMap[t.presenter] || 0) + t.durationMinutes;
    });
    return shareMap;
  }, [agenda.topics, agenda.totalDurationMinutes]);

  // Handle Search and presenter queries
  const filteredTimeline = useMemo(() => {
    return topicsWithTimestamps.filter((t) => {
      const matchSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (t.breakdown && t.breakdown.some(b => b.toLowerCase().includes(searchQuery.toLowerCase())));
      
      const matchPresenter = selectedPresenterFilter === "all" || t.presenter === selectedPresenterFilter;
      return matchSearch && matchPresenter;
    });
  }, [topicsWithTimestamps, searchQuery, selectedPresenterFilter]);

  // Export Agenda to Copy-friendly plain Markdown document
  const copyAgendaMarkdown = () => {
    let md = `# Meeting Record: ${agenda.meetingTitle}\n\n`;
    md += `**Suggested Format:** ${agenda.suggestedFormat}\n`;
    md += `**Total Duration:** ${agenda.totalDurationMinutes} minutes\n\n`;
    md += `## Objective Details\n${agenda.meetingDescription}\n\n`;
    
    md += `## Stakeholder Registry\n`;
    agenda.stakeholders.forEach(s => {
      md += `- **${s.name}** (${s.role}): ${s.involvement}\n`;
    });
    md += `\n`;

    md += `## Meeting Schedule (Start: ${startTime})\n\n`;
    md += `| Time Slot | Session Title | Presenter / Lead | Minutes | Talking Points |\n`;
    md += `| --- | --- | --- | --- | --- |\n`;
    
    topicsWithTimestamps.forEach(t => {
      const points = t.breakdown ? t.breakdown.join("; ") : "N/A";
      md += `| ${t.startClock} - ${t.endClock} | ${t.title} | ${t.presenter} | ${t.durationMinutes} min | ${points} |\n`;
    });

    navigator.clipboard.writeText(md);
    triggerToast("Copied Markdown format directly to clipboard!");
  };

  // Download Markdown file directly helper
  const downloadMarkdownFile = () => {
    let md = `# ${agenda.meetingTitle}\n\n`;
    md += `> **Format:** ${agenda.suggestedFormat} | **Timer Block:** ${agenda.totalDurationMinutes} mins\n\n`;
    md += `## Objectives\n${agenda.meetingDescription}\n\n`;
    
    md += `## Required Stakeholders\n`;
    agenda.stakeholders.forEach(s => {
      md += `### ${s.name} - *${s.role}*\n`;
      md += `> Involvement rationale: ${s.involvement}\n\n`;
    });

    md += `## Interactive Action Agenda\n\n`;
    topicsWithTimestamps.forEach((t, i) => {
      md += `### [${i + 1}] ${t.title} (${t.durationMinutes}m)\n`;
      md += `* **Session Duration Time:** ${t.startClock} - ${t.endClock}\n`;
      md += `* **Assigned Facilitator:** ${t.presenter}\n`;
      md += `* **Objectives Description:** ${t.description}\n`;
      if (t.breakdown && t.breakdown.length > 0) {
        md += `* **Talking points Breakdown:**\n`;
        t.breakdown.forEach(b => {
          md += `  - [ ] ${b}\n`;
        });
      }
      if (t.requiredMaterials && t.requiredMaterials.length > 0) {
        md += `* **Prerequisite Materials:**\n`;
        t.requiredMaterials.forEach(m => {
          md += `  - 🔗 ${m}\n`;
        });
      }
      md += `\n---\n\n`;
    });

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${agenda.meetingTitle.toLowerCase().replace(/\s+/g, "-")}-agenda.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast("Markdown document downloaded successfully.");
  };

  // Generate a unique shareable link (encodes agenda context to URL safely for off-grid sharing)
  const shareAgendaLink = async () => {
    try {
      const encodeShared = (data: any) => {
        const jsonStr = JSON.stringify(data);
        return btoa(encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (match, p1) => {
          return String.fromCharCode(parseInt(p1, 16));
        }));
      };

      const payload = {
        metadata: {
          startTime,
        },
        agenda,
      };

      const base64Encoded = encodeShared(payload);
      const shareUrl = `${window.location.origin}${window.location.pathname}?shared=${base64Encoded}`;

      if (navigator.share) {
        await navigator.share({
          title: `Agendify: ${agenda.meetingTitle}`,
          text: `Review the Agendify Meeting Blueprint for ${agenda.meetingTitle}`,
          url: shareUrl,
        });
        triggerToast("Agenda shared successfully!");
      } else {
        await navigator.clipboard.writeText(shareUrl);
        triggerToast("Sharable direct-link copied to clipboard!");
      }
    } catch (e: any) {
      console.error("Failed to generate and share direct-link:", e);
      triggerToast("Failed to copy share link.");
    }
  };

  // Download beautifully compiled formal PDF version of the agenda with jsPDF
  const downloadPDFFile = () => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      // Sanitization utility to make sure standard Helvetica font doesn't crash on multi-byte symbols or emoji glyphs
      const clean = (text: string): string => {
        if (!text) return "";
        let sanitized = text
          .replace(/[\u2018\u2019]/g, "'") // raw quotes
          .replace(/[\u201C\u201D]/g, '"') // smart quotes
          .replace(/[\u2013\u2014]/g, "-"); // em dashes

        // Convert common Arabic headings/keywords visually or transliterate for printable pdf font fallback
        const arabicMap: Record<string, string> = {
          "المدرب": "Coach",
          "مرجان": "Marjan",
          "مستشار": "Consultant",
          "اجتماع": "Meeting",
          "متصل": "Active",
          "لعبة كسر الجليد": "Icebreaker Game"
        };
        
        Object.keys(arabicMap).forEach(key => {
          sanitized = sanitized.replace(new RegExp(key, "g"), arabicMap[key]);
        });

        // Strip non-ASCII/non-Latin-1 chars to protect jsPDF font metrics (or leave normal latin letters)
        return sanitized.replace(/[^\x00-\x7F]/g, "").trim();
      };

      let y = 20;
      let pageNum = 1;

      // Helper to check for overflow and handle page increments with headers
      const checkSpace = (neededHeight: number) => {
        if (y + neededHeight > 270) {
          doc.addPage();
          pageNum++;
          y = 20;
          
          // Header Accent Banner on page change
          doc.setFillColor(39, 39, 42); // deep zinc-800
          doc.rect(20, y, 170, 3, "F");
          y += 8;

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          doc.setTextColor(113, 113, 122); // zinc-500
          doc.text(`MEETING BLUEPRINT: ${clean(agenda.meetingTitle).toUpperCase()}`, 20, y);
          doc.text(`PAGE ${pageNum}`, 190, y, { align: "right" });
          
          y += 3;
          doc.setDrawColor(228, 228, 231); // zinc-200
          doc.line(20, y, 190, y);
          y += 10;
        }
      };

      // --- DOCUMENT HEADER ---
      // Primary filled action title bar
      doc.setFillColor(24, 24, 27); // zinc-900 Slate
      doc.rect(20, y, 170, 10, "F");
      
      // Stamp Badge
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text("AGENDIFY MEETING COMPOSITION", 24, y + 6.5);
      
      doc.setFontSize(7.5);
      doc.text("24/7 FACILITATION ENGINE", 185, y + 6.5, { align: "right" });
      
      y += 18;

      // Formal Blueprint Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(24, 24, 27);
      const cleanTitle = clean(agenda.meetingTitle || "Meeting Agenda Blueprint");
      const titleLines = doc.splitTextToSize(cleanTitle, 170);
      doc.text(titleLines, 20, y);
      y += (titleLines.length * 8) + 4;

      // Thin divider
      doc.setDrawColor(228, 228, 231);
      doc.line(20, y, 190, y);
      y += 8;

      // Stats Section Card Box
      checkSpace(35);
      doc.setFillColor(244, 244, 245); // zinc-100/50 light bg
      doc.rect(20, y, 170, 24, "F");

      // Draw 3 Stat Blocks
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122); // zinc-500
      
      // Block 1
      doc.text("MEETING FORMAT", 25, y + 7);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(24, 24, 27);
      doc.text(clean(agenda.suggestedFormat), 25, y + 14);

      // Block 2
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122);
      doc.text("TOTAL ESTIMATED DURATION", 75, y + 7);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(24, 24, 27);
      doc.text(`${agenda.totalDurationMinutes} Minutes`, 75, y + 14);

      // Block 3
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122);
      doc.text("PLANNED START OFFSET", 135, y + 7);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(24, 24, 27);
      doc.text(startTime, 135, y + 14);

      y += 32;

      // SECTION 1: EXEC SUMMARY OBJECTIVES
      checkSpace(25);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(24, 24, 27);
      doc.text("1. Executive Intent & Objectives", 20, y);
      y += 5;
      doc.setDrawColor(228, 228, 231);
      doc.line(20, y, 190, y);
      y += 6;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(63, 63, 70); // zinc-700
      const cleanDesc = clean(agenda.meetingDescription);
      const descLines = doc.splitTextToSize(cleanDesc, 170);
      doc.text(descLines, 20, y);
      y += (descLines.length * 5) + 10;

      // SECTION 2: STAKEHOLDER MATRIX
      checkSpace(35);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(24, 24, 27);
      doc.text("2. Attendee Roster & Rationale", 20, y);
      y += 5;
      doc.setDrawColor(228, 228, 231);
      doc.line(20, y, 190, y);
      y += 7;

      agenda.stakeholders.forEach((s) => {
        const titleStr = `${clean(s.name)} - ${clean(s.role)}`;
        const contextStr = clean(s.involvement);
        const splitContext = doc.splitTextToSize(`Role rationale: ${contextStr}`, 160);
        
        const needed = 5 + (splitContext.length * 4.5) + 5;
        checkSpace(needed);

        // Name marker
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(24, 24, 27);
        doc.text(`* ${titleStr}`, 20, y);
        y += 5;

        // Details justification
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(82, 82, 91); // zinc-600
        doc.text(splitContext, 25, y);
        y += (splitContext.length * 4.5) + 3;
      });

      y += 8;

      // SECTION 3: SEQUENCE BLUEPRINT TIMELINE
      checkSpace(30);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(24, 24, 27);
      doc.text("3. Sequential Topic Roadmap & Timeline", 20, y);
      y += 5;
      doc.setDrawColor(228, 228, 231);
      doc.line(20, y, 190, y);
      y += 8;

      topicsWithTimestamps.forEach((topic, idx) => {
        const topicHeader = `[Slot ${idx + 1}] ${clean(topic.title)} (${topic.durationMinutes} min)`;
        const timeAndPresenter = `Timeline: ${topic.startClock} - ${topic.endClock}   |   Lead Presenter: ${clean(topic.presenter)}`;
        const cleanTopicDesc = clean(topic.description);
        
        const splitTopicTitle = doc.splitTextToSize(topicHeader, 170);
        const splitTopicDesc = doc.splitTextToSize(cleanTopicDesc, 165);
        
        // Compute space needed for block
        let blockHeight = (splitTopicTitle.length * 5) + 5 + 6; // Title & subtitle
        blockHeight += (splitTopicDesc.length * 4.5) + 4; // Description text
        
        if (topic.breakdown && topic.breakdown.length > 0) {
          blockHeight += 6; // Header Talking Points
          topic.breakdown.forEach((b) => {
            const splitPoint = doc.splitTextToSize(clean(b), 155);
            blockHeight += (splitPoint.length * 4.5) + 1.5;
          });
        }
        
        if (topic.requiredMaterials && topic.requiredMaterials.length > 0) {
          blockHeight += 6; // Header Prereqs
          topic.requiredMaterials.forEach((m) => {
            const splitMat = doc.splitTextToSize(clean(m), 155);
            blockHeight += (splitMat.length * 4.5) + 1.5;
          });
        }

        blockHeight += 8; // Margin separator spacing

        checkSpace(blockHeight);

        // Render Topic Card block
        // Subtle outline left border line
        doc.setDrawColor(39, 39, 42); // slate deep border accent
        doc.setLineWidth(0.7);
        doc.line(20, y, 20, y + blockHeight - 8);
        doc.setLineWidth(0.2); // reset default

        // Print header
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(24, 24, 27);
        doc.text(splitTopicTitle, 23, y);
        y += (splitTopicTitle.length * 5) + 1.5;

        // Print timeline presenter row
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(113, 113, 122); // zinc-500
        doc.text(timeAndPresenter, 23, y);
        y += 5;

        // Print theme summary
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(63, 63, 70); // zinc-700
        doc.text(splitTopicDesc, 23, y);
        y += (splitTopicDesc.length * 4.5) + 3;

        // Breakdown bullet checklist Talking Points
        if (topic.breakdown && topic.breakdown.length > 0) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(24, 24, 27);
          doc.text("Talking Points Checklist:", 23, y);
          y += 4.5;

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(82, 82, 91); // zinc-600
          topic.breakdown.forEach((point) => {
            const cleanPointText = `_ [ ]  ${clean(point)}`;
            const splitPoint = doc.splitTextToSize(cleanPointText, 155);
            doc.text(splitPoint, 26, y);
            y += (splitPoint.length * 4.5) + 1.5;
          });
          y += 1.5;
        }

        // Materials Bullet Checklist
        if (topic.requiredMaterials && topic.requiredMaterials.length > 0) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(24, 24, 27);
          doc.text("Required Reference Files / Materials:", 23, y);
          y += 4.5;

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(82, 82, 91);
          topic.requiredMaterials.forEach((material) => {
            const cleanMat = `- Reference: ${clean(material)}`;
            const splitMat = doc.splitTextToSize(cleanMat, 155);
            doc.text(splitMat, 26, y);
            y += (splitMat.length * 4.5) + 1.5;
          });
          y += 1.5;
        }

        // Space out items sequentially
        y += 5;
      });

      // --- ADD GLOBAL MULTI-PAGE STAMP FOOTER ---
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        
        // Line break
        doc.setDrawColor(228, 228, 231);
        doc.line(20, 282, 190, 282);

        // Footer info block
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(161, 161, 170); // zinc-405
        doc.text("Generated autonomously by Marjan (Agendify AI Blueprint Service)", 20, 287);
        doc.text(`Page ${i} of ${totalPages}`, 190, 287, { align: "right" });
      }

      // Download triggered
      doc.save(`${agenda.meetingTitle.toLowerCase().replace(/\s+/g, "-")}-agenda-blueprint.pdf`);
      triggerToast("PDF document downloaded successfully!");
    } catch (error: any) {
      console.error("PDF download failed:", error);
      triggerToast("Failed to compile PDF. Check browser console for details.");
    }
  };

  // Simulation controls (countdown timers, etc.)
  const startSimulation = () => {
    setIsSimulating(true);
    setCurrentTopicIndex(0);
    const firstMinutes = agenda.topics[0]?.durationMinutes || 5;
    setSimRemainingSeconds(firstMinutes * 60);
    setTimerIsActive(true);
    triggerToast("Facilitator Simulation started! Practice speaking to time limit limits.");
  };

  const stopSimulation = () => {
    setIsSimulating(false);
    setTimerIsActive(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const toggleSimulationTimerStatus = () => {
    setTimerIsActive(!timerIsActive);
  };

  const resetCurrentTopicTimer = () => {
    const defaultMins = agenda.topics[currentTopicIndex]?.durationMinutes || 5;
    setSimRemainingSeconds(defaultMins * 60);
  };

  const advanceSimulationTopic = (offset: number) => {
    const nextIdx = currentTopicIndex + offset;
    if (nextIdx >= 0 && nextIdx < agenda.topics.length) {
      setCurrentTopicIndex(nextIdx);
      const defaultMins = agenda.topics[nextIdx]?.durationMinutes || 5;
      setSimRemainingSeconds(defaultMins * 60);
    } else if (nextIdx >= agenda.topics.length) {
      triggerToast("Excellent! You've concluded the facilitated meeting agenda.");
      setIsSimulating(false);
      setTimerIsActive(false);
    }
  };

  // UseEffect to bridge countdown intervals on simulator modes
  useEffect(() => {
    if (timerIsActive && simRemainingSeconds > 0) {
      timerRef.current = setInterval(() => {
        setSimRemainingSeconds(prev => {
          if (prev <= 1) {
            // Auto advance or play chime visual/flash
            clearInterval(timerRef.current!);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerIsActive, simRemainingSeconds]);

  // Format countdown text helper
  const formatTimerText = (secNum: number) => {
    const hrs = Math.floor(secNum / 3600);
    const mins = Math.floor((secNum % 3600) / 60);
    const secs = secNum % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans selection:bg-zinc-900 selection:text-zinc-50 flex flex-col antialiased">
      
      {/* Toast Alert Indicator Popup */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 right-6 z-50 bg-zinc-900 text-zinc-100 px-4 py-2.5 rounded-lg shadow-xl text-sm font-medium flex items-center space-x-2.5 border border-zinc-800"
            id="notification-toast"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary header bar */}
      <header className="border-b border-zinc-200 bg-white sticky top-0 z-40 px-6 py-4 flex items-center justify-between" id="app-header">
        <div className="flex items-center space-x-3.5">
          <div className="w-9 h-9 bg-zinc-950 text-white rounded-lg flex items-center justify-center font-bold tracking-tight shadow-sm">
            <Sparkles className="w-5 h-5 text-zinc-100" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-900 flex items-center gap-1.5">
              <span>Agendify</span>
              <span className="text-xs bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-md font-mono font-medium">المدرب مرجان 🤖</span>
            </h1>
            <p className="text-[11px] text-zinc-500 font-mono">Facilitation Blueprint & 24/7 AI Consulting Engine</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="hidden md:flex items-center space-x-2 text-xs text-zinc-500 bg-zinc-100 px-2.5 py-1.5 rounded-md font-mono">
            <Clock className="w-3.5 h-3.5" />
            <span>UTC Clock Tracker</span>
          </div>
          <button 
            onClick={() => {
              setAgenda(sampleAgenda);
              if (sampleAgenda.topics.length > 0) setExpandedTopicId(sampleAgenda.topics[0].id);
              triggerToast("Reset state to demo Project Apollo model.");
            }}
            className="text-xs hover:bg-zinc-100 text-zinc-600 px-3 py-1.5 rounded-md border border-zinc-200 transition-colors cursor-pointer font-medium"
            id="reset-sample-btn"
          >
            Load Sample Agenda
          </button>
        </div>
      </header>

      {/* Split Dashboard Screen layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-y-auto" id="dashboard-container">
        
        {/* Left Control Panel: document uploads and metadata rules */}
        <aside className="lg:col-span-4 border-r border-zinc-200 bg-white p-6 flex flex-col space-y-6 overflow-y-auto" id="left-document-panel">
          
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-900">Document Portal</h2>
            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
              Upload notes drafts, text files, raw meeting brief files, or photos of whiteboard agendas. Gemini parses characters, structures objectives, and builds the visual roadmap.
            </p>
          </div>

          {/* Interactive Document Dropzone area & file manager */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">Ingest Data Inputs</h3>
            
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => document.getElementById("hidden-file-input")?.click()}
              className={`border-2 border-dashed rounded-xl p-5 text-center transition-all cursor-pointer ${
                isDragging 
                  ? "border-zinc-950 bg-zinc-50 scale-[0.99]" 
                  : "border-zinc-200 hover:border-zinc-400 bg-zinc-50/50"
              }`}
              id="file-dropzone-zone"
            >
              <input 
                type="file" 
                id="hidden-file-input" 
                className="hidden" 
                multiple 
                onChange={(e) => {
                  if (e.target.files) handleFileSelection(e.target.files);
                }}
              />
              <Upload className="w-7 h-7 mx-auto text-zinc-400 mb-2.5" />
              <p className="text-sm font-medium text-zinc-700">Drag files here or browse</p>
              <p className="text-[11px] text-zinc-400 mt-1 leading-normal font-mono">
                Supports .txt, .md, .csv, and images (.png, .jpg)
              </p>
            </div>

            {/* List current processed text/image docs */}
            {uploadedFiles.length > 0 && (
              <div className="rounded-xl border border-zinc-100 bg-zinc-50/40 divide-y divide-zinc-100 p-1.5 space-y-1 max-h-40 overflow-y-auto">
                {uploadedFiles.map((f, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 text-xs bg-white rounded-lg border border-zinc-100 hover:border-zinc-200 transition-colors">
                    <div className="flex items-center space-x-2 shrink overflow-hidden mr-2">
                      {f.base64 ? (
                        <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      )}
                      <span className="truncate font-medium text-zinc-700">{f.name}</span>
                      <span className="text-[10px] text-zinc-400 font-mono">({Math.round(f.size / 1024)} KB)</span>
                    </div>
                    <button 
                      onClick={() => deleteFile(idx)}
                      className="text-zinc-400 hover:text-red-500 p-1 rounded hover:bg-zinc-100 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* User manual notes paste block */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="manual-paste-notes" className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                Manual Notes draft or raw paste
              </label>
              {manualNotes && (
                <button 
                  onClick={() => setManualNotes("")}
                  className="text-[10px] text-zinc-400 hover:text-zinc-600 font-mono"
                >
                  Clear Notes
                </button>
              )}
            </div>
            <textarea
              id="manual-paste-notes"
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="Paste raw conversation transcripts, email instructions, scratchpad thoughts, or rough bulleted deliverables here to synthesize them into a meeting agenda..."
              className="w-full text-xs h-28 border border-zinc-200 rounded-lg p-3 bg-zinc-50/20 focus:outline-none focus:ring-1 focus:ring-zinc-950/20 focus:border-zinc-400 transition-all placeholder:text-zinc-400 leading-relaxed font-sans"
            />
          </div>

          {/* Additional guidance block */}
          <div className="space-y-2">
            <label htmlFor="additional-rules-input" className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono block">
              Directives / Custom Preferences
            </label>
            <input 
              id="additional-rules-input"
              type="text"
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="e.g., limit to 45 mins, assign Devon as lead presenter..."
              className="w-full text-xs border border-zinc-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-zinc-950/20 focus:border-zinc-400 transition-all"
            />
          </div>

          {/* Coach Marjan — 24/7 AI Facilitator Assistant */}
          <div className="border border-zinc-200 bg-zinc-50 rounded-2xl p-4 space-y-3 shadow-inner" id="coach-marjan-chat-panel">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[10px] font-bold text-emerald-600 font-mono tracking-wider uppercase">
                  متصل 24/7 Live
                </span>
              </div>
              <span className="text-[10px] text-zinc-400 font-mono">Answers Instantly | سريع الاستجابة</span>
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-zinc-800" />
                <span>المدرب مرجان | Coach Marjan</span>
              </h3>
              <p className="text-[11px] text-zinc-500 leading-normal">
                مستشارك الشخصي لتنظيم وتوجيه الاجتماعات على مدار الساعة دون أي تدخل.
                Your 24/7 expert facilitator who answers all planning questions immediately.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => {
                    setMarjanQuestion("اقترح لعبة كسر الجليد (Icebreaker) سريعة وممتعة لافتتاح جلستنا");
                    setMarjanAnswer(null);
                  }}
                  className="text-[10px] bg-white border border-zinc-200 hover:border-zinc-400 text-zinc-600 px-2.5 py-1 rounded-full whitespace-nowrap transition-all cursor-pointer"
                >
                  🧩 لعبة كسر الجليد
                </button>
                <button
                  onClick={() => {
                    setMarjanQuestion("How can we keep presenters aligned under strict time bounds?");
                    setMarjanAnswer(null);
                  }}
                  className="text-[10px] bg-white border border-zinc-200 hover:border-zinc-400 text-zinc-600 px-2.5 py-1 rounded-full whitespace-nowrap transition-all cursor-pointer"
                >
                  ⏱️ Time control
                </button>
                <button
                  onClick={() => {
                    setMarjanQuestion("هل هناك أي ضغط مهام على مقدمي العروض حالياً؟");
                    setMarjanAnswer(null);
                  }}
                  className="text-[10px] bg-white border border-zinc-200 hover:border-zinc-400 text-zinc-600 px-2.5 py-1 rounded-full whitespace-nowrap transition-all cursor-pointer"
                >
                  👥 العبء على الأعضاء
                </button>
              </div>

              <div className="relative flex items-center">
                <input
                  type="text"
                  value={marjanQuestion}
                  onChange={(e) => setMarjanQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      askCoachMarjan();
                    }
                  }}
                  placeholder="اسأل مرجان أي سؤال... Ask Marjan..."
                  className="w-full text-xs border border-zinc-200 rounded-xl pl-3 pr-10 py-2.5 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950/20 focus:border-zinc-400 transition-all font-sans"
                />
                <button
                  onClick={askCoachMarjan}
                  disabled={marjanLoading || !marjanQuestion.trim()}
                  id="send-marjan-btn"
                  className="absolute right-2 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Ask Marjan | اسأل مرجان"
                >
                  {marjanLoading ? (
                    <svg className="animate-spin h-3.5 w-3.5 text-zinc-500" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M14 2a10 10 0 00-10 10h2a8 8 0 018-8V2z" />
                    </svg>
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {marjanError && (
              <p className="text-[11px] text-red-600 font-medium px-2 py-1 bg-red-50 rounded-lg">
                {marjanError}
              </p>
            )}

            {marjanAnswer && (
              <div 
                className="bg-zinc-900 text-zinc-100 p-4 rounded-xl text-xs leading-relaxed space-y-1 border border-zinc-850 shadow-sm max-h-56 overflow-y-auto"
                dir={/[\u0600-\u06FF]/.test(marjanAnswer) ? "rtl" : "ltr"}
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5 mb-2">
                  <span className="font-bold text-[10px] text-yellow-400 font-mono tracking-wider uppercase">
                    إجابة مرجان | Marjan's Answer
                  </span>
                  <span className="text-[9px] text-zinc-400">24/7 Instant</span>
                </div>
                <div className="whitespace-pre-wrap font-normal select-text">
                  {marjanAnswer}
                </div>
              </div>
            )}
          </div>

          {/* Timeline Start Hour configure */}
          <div className="space-y-2">
            <label htmlFor="meeting-start-clock" className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono block">
              Meeting Planned Start Time
            </label>
            <div className="relative">
              <Clock className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400 pointer-events-none" />
              <input 
                id="meeting-start-clock"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value || "09:00")}
                className="w-full text-xs border border-zinc-200 rounded-lg pl-9 pr-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-400 transition-all font-mono"
              />
            </div>
          </div>

          {/* Error warning block */}
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-xs text-red-700 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {/* Generation Action button wrapper */}
          <div className="pt-2 mt-auto">
            <button 
              onClick={generateAgenda}
              disabled={isLoading || (!manualNotes.trim() && uploadedFiles.length === 0)}
              className="w-full bg-zinc-900 text-zinc-50 border border-zinc-800 rounded-xl py-3 px-4 font-medium text-sm flex items-center justify-center space-x-2 hover:bg-zinc-800 disabled:bg-zinc-100 disabled:border-zinc-200 disabled:text-zinc-400 disabled:cursor-not-allowed transition-all shadow-sm cursor-pointer"
              id="generate-agenda-btn"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-zinc-400 mr-2" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M14 2a10 10 0 00-10 10h2a8 8 0 018-8V2z" />
                  </svg>
                  <span>{loadingPhase}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Build Out Meeting Agenda</span>
                </>
              )}
            </button>
          </div>

        </aside>

        {/* Central Layout: Meeting Blueprint, Interactive Timeline & Simulation Board */}
        <main className="lg:col-span-8 p-6 lg:p-8 overflow-y-auto space-y-6 bg-zinc-50" id="central-view-workspace">
          
          {/* Active Facilitator Simulation banner overlay */}
          <AnimatePresence>
            {isSimulating && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.98, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -10 }}
                className="bg-zinc-900 text-white rounded-xl p-5 shadow-xl border border-zinc-800 flex flex-col md:flex-row items-center justify-between gap-4"
                id="simulator-dashboard-banner"
              >
                <div className="space-y-1 text-center md:text-left">
                  <div className="flex items-center justify-center md:justify-start space-x-2">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-xs uppercase font-mono tracking-widest text-zinc-400">Speaker Practice Run Mode</span>
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-100 max-w-md truncate">
                    Currently covering: {agenda.topics[currentTopicIndex]?.title}
                  </h3>
                  <p className="text-xs text-zinc-400 font-medium">
                    Presenter lead: <strong className="text-zinc-200">{agenda.topics[currentTopicIndex]?.presenter}</strong>
                  </p>
                </div>

                <div className="flex flex-col items-center shrink-0 space-y-2.5">
                  <div className="text-3xl font-mono font-bold tracking-tight text-yellow-300">
                    {formatTimerText(simRemainingSeconds)}
                  </div>
                  <div className="flex items-center space-x-1">
                    <button 
                      onClick={() => advanceSimulationTopic(-1)}
                      disabled={currentTopicIndex === 0}
                      className="p-1.5 rounded-md hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 transition-colors"
                      title="Previous Topic"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={toggleSimulationTimerStatus}
                      className="p-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white transition-colors"
                    >
                      {timerIsActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                    </button>
                    <button 
                      onClick={resetCurrentTopicTimer}
                      className="p-1.5 rounded-md hover:bg-zinc-800 text-zinc-300 transition-colors"
                      title="Reset Timer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => advanceSimulationTopic(1)}
                      className="p-1.5 rounded-md hover:bg-zinc-800 text-zinc-300 transition-colors"
                      title="Next Topic / Finish"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="w-full md:w-auto shrink-0 flex flex-col items-center md:items-end justify-center">
                  <button 
                    onClick={stopSimulation}
                    className="text-xs font-semibold px-3 py-1.5 border border-zinc-700 rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors cursor-pointer"
                  >
                    Exit Simulation
                  </button>
                  <span className="text-[10px] text-zinc-500 font-mono mt-1">Topic {currentTopicIndex + 1} of {agenda.topics.length}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Agenda Title and Header Banner block */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 md:p-8 space-y-4 shadow-sm" id="agenda-masthead">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-800 tracking-wide font-mono">
                {agenda.suggestedFormat}
              </span>
              <div className="group relative flex items-center text-xs text-zinc-500 font-mono font-medium space-x-2 bg-zinc-50 px-3 py-1.5 rounded-md cursor-help">
                <Clock className="w-4 h-4 text-zinc-400" />
                <span>Total Duration: <strong>{agenda.totalDurationMinutes} minutes</strong></span>
                {/* Interactive Tooltip explanation */}
                <span className="opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 p-3 rounded-xl text-[11px] text-zinc-200 bg-zinc-950 border border-zinc-800 shadow-xl leading-relaxed text-left font-sans normal-case tracking-normal z-50">
                  <strong className="text-white block mb-0.5">⏱️ Cumulative Duration</strong>
                  This is the total sum of all individual slot durations. Compiling or shifting any single topic's minutes will live-recalculate the entire schedule budget.
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900" id="meeting-title-rendered">
                {agenda.meetingTitle}
              </h2>
              <p className="text-zinc-600 text-xs md:text-sm leading-relaxed max-w-3xl font-sans" id="meeting-desc-rendered">
                {agenda.meetingDescription}
              </p>
            </div>

            {/* Utility action board buttons */}
            <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="group relative flex items-center space-x-2 cursor-help">
                <span className="text-zinc-400 font-semibold uppercase tracking-wider font-mono text-[10px]">Start Offset :</span>
                <span className="bg-zinc-100 px-2 py-1 rounded font-mono text-zinc-700 font-semibold">{startTime}</span>
                {/* Interactive Tooltip explanation */}
                <span className="opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 absolute bottom-full mb-2 left-0 w-64 p-3 rounded-xl text-[11px] text-zinc-200 bg-zinc-950 border border-zinc-800 shadow-xl leading-relaxed text-left font-sans normal-case tracking-normal z-50">
                  <strong className="text-white block mb-0.5">📅 Calendar Epoch Offset</strong>
                  The meeting's planned anchor start time. Modifying this offset will automatically ripple and shift the wall-clock timestamps for every individual topic slot sequentially.
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button 
                  onClick={copyAgendaMarkdown}
                  className="inline-flex items-center space-x-1.5 text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer"
                  title="Copy formatted Markdown grid to clipboard"
                  id="copy-markdown-btn"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Markdown</span>
                </button>
                <button 
                  onClick={downloadMarkdownFile}
                  className="inline-flex items-center space-x-1.5 text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer"
                  title="Download full blueprint markdown file"
                  id="download-markdown-btn"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .md</span>
                </button>
                <button 
                  onClick={downloadPDFFile}
                  className="inline-flex items-center space-x-1.5 text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer"
                  title="Download beautiful high-end formal PDF version of this agenda"
                  id="download-pdf-btn"
                >
                  <FileText className="w-3.5 h-3.5 text-rose-500" />
                  <span>Download PDF</span>
                </button>
                <button 
                  onClick={shareAgendaLink}
                  className="inline-flex items-center space-x-1.5 text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer"
                  title="Share agenda blueprint or copy direct link to clipboard"
                  id="share-agenda-btn"
                >
                  <Share2 className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Share Agenda</span>
                </button>
                {!isSimulating && (
                  <>
                    <button 
                      onClick={runRiskAssessment}
                      disabled={isAssessing}
                      className="inline-flex items-center space-x-1.5 text-zinc-650 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 disabled:opacity-50 px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer"
                      title="Assess potential pacing and time-management risk spots with Gemini"
                      id="trigger-risk-assessment-btn"
                    >
                      {isAssessing ? (
                        <>
                          <svg className="animate-spin h-3 w-3 text-zinc-500 mr-0.5" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          <span>Auditing...</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                          <span>Assess Pacing Risks</span>
                        </>
                      )}
                    </button>
                    <button 
                      onClick={startSimulation}
                      className="inline-flex items-center space-x-1.5 bg-zinc-950 text-white hover:bg-zinc-900 px-3.5 py-2 rounded-lg font-semibold transition-all cursor-pointer shadow-sm"
                      title="Begin practice presenter simulation run"
                      id="trigger-simulation-btn"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Practice Run</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Risk assessment report card block */}
          {isAssessing && (
            <div className="bg-white border-2 border-dashed border-zinc-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-3 animate-pulse" id="risk-assessment-loading-card">
              <AlertCircle className="w-8 h-8 text-amber-500 animate-bounce" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-zinc-900">Evaluating Time-Budget Violations</h4>
                <p className="text-xs text-zinc-500">Gemini is scrubbing the timeline, calculating presenter minutes share, and flagging potential bottlenecks...</p>
              </div>
            </div>
          )}

          {assessmentError && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start space-x-2.5" id="risk-assessment-error-card">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div className="space-y-1">
                <p className="font-semibold">Assessment Interrupted</p>
                <p>{assessmentError}</p>
              </div>
            </div>
          )}

          {riskAssessment && (
            <div className="bg-white border border-rose-100 rounded-2xl overflow-hidden shadow-sm" id="risk-assessment-report-section">
              <div className="bg-zinc-950 w-full text-zinc-100 p-5 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-bold tracking-tight">AI Agenda Risk Assessment</h3>
                  </div>
                  <p className="text-[10px] text-zinc-400 font-mono">Operations & Facilitation Audit Report</p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] text-zinc-450 font-semibold uppercase tracking-wider font-mono mr-1">Overall Risk Level:</span>
                  <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                    riskAssessment.overallRiskScore.toLowerCase() === "high" 
                      ? "bg-red-500/20 text-red-300 border-red-500/30" 
                      : riskAssessment.overallRiskScore.toLowerCase() === "medium"
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                      : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                  }`}>
                    {riskAssessment.overallRiskScore}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="text-xs text-zinc-600 leading-relaxed italic bg-zinc-50 px-4 py-3.5 rounded-xl border border-zinc-100">
                  &ldquo;{riskAssessment.summary}&rdquo;
                </div>

                {/* Specific Risks Checklist list */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono">Found Conflicts & Optimizations ({riskAssessment.risks.length})</h4>
                  <div className="divide-y divide-zinc-150">
                    {riskAssessment.risks.map((risk, idx) => {
                      const badgeColors = {
                        critical: "bg-red-50 text-red-700 border-red-200",
                        medium: "bg-amber-50 text-amber-700 border-amber-200",
                        low: "bg-zinc-100 text-zinc-700 border-zinc-200"
                      };
                      const sStyle = badgeColors[risk.severity.toLowerCase() as keyof typeof badgeColors] || badgeColors.low;

                      return (
                        <div key={idx} className="py-4 first:pt-0 last:pb-0 font-sans flex items-start space-x-3.5">
                          <span className={`text-[9px] font-mono font-bold uppercase tracking-wider shrink-0 px-2 py-0.5 border rounded ${sStyle}`}>
                            {risk.severity}
                          </span>
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h5 className="text-xs font-bold text-zinc-900 leading-none">{risk.topicTitle}</h5>
                              <span className="text-[10px] text-zinc-400 shrink-0 font-mono">({risk.conflictType})</span>
                            </div>
                            <p className="text-xs text-zinc-500 font-normal leading-relaxed">
                              {risk.description}
                            </p>
                            <div className="bg-amber-50/40 border border-amber-100/60 rounded-xl p-3 mt-2 flex items-start space-x-2">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <p className="text-xs text-zinc-700 font-normal leading-relaxed">
                                <strong className="font-semibold text-zinc-900">Coaching mitigation:</strong> {risk.suggestion}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Practical tips block */}
                {riskAssessment.tips && riskAssessment.tips.length > 0 && (
                  <div className="bg-zinc-50 border border-zinc-200/60 rounded-2xl p-5 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-800 font-mono flex items-center space-x-2">
                      <Sparkles className="w-3.5 h-3.5 text-zinc-650" />
                      <span>Agile Facilitation Best Practices</span>
                    </h4>
                    <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {riskAssessment.tips.map((tip, idx) => (
                        <li key={idx} className="bg-white p-3.5 rounded-xl border border-zinc-100 text-xs text-zinc-600 leading-relaxed">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Stakeholder Directory Grid Card */}
          <div className="space-y-3" id="stakeholder-directory-section">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono flex items-center space-x-2">
                <Users className="w-3.5 h-3.5" />
                <span>Required Participants ({agenda.stakeholders.length})</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {agenda.stakeholders.map((person, idx) => {
                const colors = [
                  "bg-amber-100 text-amber-800 border-amber-200",
                  "bg-rose-100 text-rose-800 border-rose-200",
                  "bg-emerald-100 text-emerald-800 border-emerald-200",
                  "bg-sky-100 text-sky-800 border-sky-200",
                  "bg-violet-100 text-violet-800 border-violet-200",
                  "bg-indigo-100 text-indigo-800 border-indigo-200"
                ];
                const bgStyle = colors[idx % colors.length];
                
                // Get initials
                const initials = person.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
                const presentationMins = presenterMeetingShare[person.name] || 0;

                return (
                  <div key={idx} className="bg-white border border-zinc-200 rounded-xl p-4 flex items-start space-x-3.5 hover:shadow-sm hover:border-zinc-300 transition-all">
                    <div className={`w-9 h-9 rounded-full font-mono flex items-center justify-center font-bold text-xs shrink-0 border uppercase tracking-wider ${bgStyle}`}>
                      {initials}
                    </div>
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2.5">
                        <h4 className="text-xs font-bold text-zinc-950 truncate leading-none">{person.name}</h4>
                        {presentationMins > 0 ? (
                          <span className="shrink-0 text-[10px] font-mono font-medium bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded">
                            {presentationMins} min led
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-mono bg-zinc-50 text-zinc-400 px-1.5 py-0.5 rounded">
                            Listener
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-mono text-zinc-500 leading-none">{person.role}</p>
                      <p className="text-xs text-zinc-500 leading-relaxed font-sans font-normal border-t border-zinc-50 pt-1.5">
                        {person.involvement}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Agenda Timeline view */}
          <div className="space-y-4" id="agenda-timeline-section">
            
            {/* Timeline Filter and Search bars */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono flex items-center space-x-2">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Meeting roadmap timeline</span>
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search query box */}
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-zinc-400" />
                  <input 
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search topics..."
                    className="text-xs border border-zinc-200 rounded-lg pl-8 pr-3 py-1.5 w-40 focus:outline-none focus:ring-1 focus:ring-zinc-950 bg-white"
                  />
                </div>

                {/* Presenter lead filters */}
                <div className="flex items-center space-x-1.5">
                  <Filter className="w-3.5 h-3.5 text-zinc-400" />
                  <select 
                    value={selectedPresenterFilter}
                    onChange={(e) => setSelectedPresenterFilter(e.target.value)}
                    className="text-xs border border-zinc-200 rounded-lg px-2 py-1.5 bg-white font-medium text-zinc-700 focus:outline-none"
                  >
                    <option value="all">All Presenters</option>
                    {agenda.stakeholders.map((s, idx) => (
                      <option key={idx} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Vertical timeline stack */}
            {filteredTimeline.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center" id="empty-timeline-info">
                <p className="text-sm text-zinc-500">No meeting sessions match your active query filters.</p>
                <button 
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedPresenterFilter("all");
                  }}
                  className="mt-2.5 text-xs text-zinc-950 font-semibold underline hover:text-zinc-800"
                >
                  Reset active filters
                </button>
              </div>
            ) : (
              <div className="relative border-l border-zinc-300 ml-4 pl-6 space-y-5" id="timeline-node-holder">
                {filteredTimeline.map((item, index) => {
                  const isExpanded = expandedTopicId === item.id;
                  const isActiveSim = isSimulating && index === currentTopicIndex;

                  return (
                    <div key={item.id} className="relative animate-fade-in group" id={`timeline-topic-${item.id}`}>
                      {/* Interactive circular timeline anchor dot */}
                      <span className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full border-2 bg-white flex items-center justify-center transition-all ${
                        isActiveSim 
                          ? "border-amber-500 scale-125 ring-4 ring-amber-100" 
                          : "border-zinc-900 group-hover:border-zinc-950 group-hover:bg-zinc-100"
                      }`} />

                      {/* Header slot with durations, clock, presenter title */}
                      <div className="flex flex-col space-y-2.5">
                        
                        {/* Compact metadata track */}
                        <div className="flex flex-wrap items-center space-x-2.5 text-[11px] font-mono text-zinc-500">
                          <span className={`font-semibold bg-zinc-100 px-2 py-0.5 rounded text-zinc-800 ${isActiveSim ? 'bg-amber-100 text-amber-900' : ''}`}>
                            {item.startClock} - {item.endClock}
                          </span>
                          <span>•</span>
                          <span className="font-semibold">{item.durationMinutes} minutes</span>
                          <span>•</span>
                          <span className="bg-zinc-100/50 text-zinc-600 px-1.5 rounded truncate max-w-[120px]" title={item.presenter}>
                            Lead: {item.presenter}
                          </span>
                        </div>

                        {/* Title and expansion toggler card */}
                        <div 
                          onClick={() => setExpandedTopicId(isExpanded ? null : item.id)}
                          className={`bg-white border rounded-xl p-4.5 cursor-pointer text-left transition-all ${
                            isActiveSim 
                              ? "border-amber-400 shadow-md ring-2 ring-amber-500/10" 
                              : "border-zinc-200 hover:border-zinc-400 hover:shadow-sm"
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <h4 className="text-sm font-semibold text-zinc-900 leading-tight">
                                {item.title}
                              </h4>
                              <p className="text-xs text-zinc-500 font-normal leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                            <div className="p-1 rounded text-zinc-400 group-hover:text-zinc-650 shrink-0 ml-4 pointer-events-none">
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                          </div>

                          {/* Collapsible detail content: tasks breakdown Checklist & Materials blueprint */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.25 }}
                                className="overflow-hidden border-t border-zinc-100 mt-3 pt-3 space-y-4 cursor-default"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {item.breakdown && item.breakdown.length > 0 && (
                                  <div className="space-y-2">
                                    <h5 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono">
                                      Chronological Talking Points & Agenda Breakdown
                                    </h5>
                                    <div className="grid grid-cols-1 gap-2">
                                      {item.breakdown.map((point, pIdx) => (
                                        <div key={pIdx} className="flex items-start space-x-2.5 text-xs text-zinc-600 font-medium">
                                          <span className="text-zinc-950 font-mono mt-0.5 shrink-0 bg-zinc-100 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold">
                                            {pIdx + 1}
                                          </span>
                                          <span className="leading-relaxed">{point}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {item.requiredMaterials && item.requiredMaterials.length > 0 && (
                                  <div className="space-y-1.5 border-t border-zinc-50 pt-3">
                                    <h5 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono">
                                      Prerequisite Assets & Materials
                                    </h5>
                                    <div className="flex flex-wrap gap-2">
                                      {item.requiredMaterials.map((mat, mIdx) => (
                                        <div key={mIdx} className="inline-flex items-center space-x-1 bg-zinc-50 text-zinc-600 font-mono text-[10px] border border-zinc-100 rounded px-2 py-0.5">
                                          <FileCode className="w-3 h-3 text-zinc-400" />
                                          <span>{mat}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>

        </main>

      </div>

    </div>
  );
}
