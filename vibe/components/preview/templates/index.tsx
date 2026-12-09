"use client";

import type { PreviewView, ProjectType, ResolvedDesign } from "@/lib/types";
import { getBrief } from "@/lib/design-brief";
import { LandingTemplate } from "./landing";
import { DashboardTemplate } from "./dashboard";
import { ToolTemplate } from "./tool";
import { ContentTemplate } from "./content";
import { CommerceTemplate } from "./commerce";
import { PortfolioTemplate } from "./portfolio";
import { SpecimenTemplate } from "./specimen";

const TEMPLATES: Record<ProjectType, (props: { lang: ResolvedDesign }) => React.ReactElement> = {
  landing: LandingTemplate,
  dashboard: DashboardTemplate,
  tool: ToolTemplate,
  content: ContentTemplate,
  commerce: CommerceTemplate,
  portfolio: PortfolioTemplate,
};

/** Renders the layout for the brief's project type, or the component specimen. */
export function PreviewTemplate({ lang, view = "page" }: { lang: ResolvedDesign; view?: PreviewView }) {
  if (view === "specimen") return <SpecimenTemplate lang={lang} />;
  const Template = TEMPLATES[getBrief(lang).projectType] ?? LandingTemplate;
  return <Template lang={lang} />;
}
