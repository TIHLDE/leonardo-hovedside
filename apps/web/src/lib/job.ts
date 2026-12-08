import type { components } from "@leonardo/sdk";
import { formatLongDate } from "./date";

type Job = components["schemas"]["JobListItem"];
type JobClass = Job["classStart"];

const JOB_TYPE_LABELS: Record<Job["jobType"], string> = {
    full_time: "Fulltid",
    part_time: "Deltid",
    summer_job: "Sommerjobb",
    other: "Annet",
};

const CLASS_LABELS: Record<JobClass, string> = {
    first: "1.",
    second: "2.",
    third: "3.",
    fourth: "4.",
    fifth: "5.",
    alumni: "alumni",
};

export function jobTypeLabel(type: Job["jobType"]) {
    return JOB_TYPE_LABELS[type];
}

export function jobClassRange(start: JobClass, end: JobClass) {
    if (start === "first" && end === "alumni") return "Alle";
    if (start === end) {
        return start === "alumni" ? "Alumni" : `${CLASS_LABELS[start]} klasse`;
    }
    if (end === "alumni") return `${CLASS_LABELS[start]} klasse og alumni`;
    return `${CLASS_LABELS[start]}–${CLASS_LABELS[end]} klasse`;
}

export function jobDeadline(
    job: Pick<Job, "deadline" | "isContinuouslyHiring">,
) {
    if (job.isContinuouslyHiring) return "Fortløpende";
    if (!job.deadline) return "Ikke oppgitt";
    return formatLongDate(job.deadline);
}
