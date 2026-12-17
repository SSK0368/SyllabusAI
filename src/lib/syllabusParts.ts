import type { CourseSyllabus, SyllabusPart } from '../types/syllabus';

/**
 * Deterministically splits a verified CourseSyllabus into ordered Syllabus Parts
 * plus a Full Syllabus scope, strictly preserving unit, topic, and subtopic order.
 */
export function buildSyllabusParts(course: CourseSyllabus): SyllabusPart[] {
  const parts: SyllabusPart[] = [];
  let partNum = 1;

  for (const unit of course.units) {
    // If a single-unit syllabus has many topics (>= 8), split sequentially into balanced halves
    if (course.units.length === 1 && unit.topics.length >= 8) {
      const mid = Math.ceil(unit.topics.length / 2);
      const slices = [unit.topics.slice(0, mid), unit.topics.slice(mid)];
      slices.forEach((slice, sliceIdx) => {
        parts.push({
          id: `${unit.id}::part-${sliceIdx + 1}`,
          partNumber: partNum,
          label: `Part ${partNum}`,
          title: `${unit.title} (${sliceIdx === 0 ? 'Section A' : 'Section B'})`,
          unitIds: [unit.id],
          topics: slice.map((t) => ({
            unitId: unit.id,
            unitTitle: unit.title,
            topicId: t.id,
            title: t.title,
            subtopics: t.subtopics,
          })),
        });
        partNum += 1;
      });
      continue;
    }

    parts.push({
      id: unit.id,
      partNumber: partNum,
      label: `Part ${partNum}`,
      title: unit.title,
      unitIds: [unit.id],
      topics: unit.topics.map((t) => ({
        unitId: unit.id,
        unitTitle: unit.title,
        topicId: t.id,
        title: t.title,
        subtopics: t.subtopics,
      })),
    });
    partNum += 1;
  }

  // Append Full Syllabus scope when there are 2+ parts so students can study part-by-part or full course
  if (parts.length > 1) {
    const allTopics = course.units.flatMap((u) =>
      u.topics.map((t) => ({
        unitId: u.id,
        unitTitle: u.title,
        topicId: t.id,
        title: t.title,
        subtopics: t.subtopics,
      }))
    );

    parts.push({
      id: 'all',
      partNumber: 0,
      label: 'Full Syllabus',
      title: `${course.subjectName} — Complete Verified Syllabus (${parts.length} Parts)`,
      unitIds: course.units.map((u) => u.id),
      topics: allTopics,
      isFullSyllabus: true,
    });
  }

  return parts;
}
