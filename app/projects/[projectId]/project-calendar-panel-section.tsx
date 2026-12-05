import { CalendarDays } from "lucide-react";

import {
  PROJECT_SECTION_CARD_CLASS,
  PROJECT_SECTION_CONTENT_CLASS,
  PROJECT_SECTION_HEADER_CLASS,
} from "@/components/project-dashboard/project-section-chrome";
import { ProjectCalendarPanel } from "@/components/project-calendar-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface ProjectCalendarPanelSectionProps {
  projectId: string;
  actorUserId: string;
}

export function ProjectCalendarPanelSection({
  projectId,
  actorUserId,
}: ProjectCalendarPanelSectionProps) {
  return <ProjectCalendarPanel projectId={projectId} actorUserId={actorUserId} />;
}

export function ProjectCalendarPanelSkeleton() {
  return (
    <Card className={PROJECT_SECTION_CARD_CLASS}>
      <CardHeader className={PROJECT_SECTION_HEADER_CLASS}>
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarDays className="h-4 w-4" />
          My calendar
        </CardTitle>
      </CardHeader>
      <CardContent className={`space-y-3 ${PROJECT_SECTION_CONTENT_CLASS}`}>
        <Skeleton className="h-10 w-44 rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </CardContent>
    </Card>
  );
}
