import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CourseSyllabus, TopicNode, UnitNode } from '../types/syllabus';

interface VerificationPageProps {
  draftCourse: CourseSyllabus;
  onBack: () => void;
  onConfirm: (verifiedCourse: CourseSyllabus) => void;
  onAddAnotherSyllabus?: () => void;
}

export const VerificationPage: React.FC<VerificationPageProps> = ({
  draftCourse,
  onBack,
  onConfirm,
  onAddAnotherSyllabus,
}) => {
  const [course, setCourse] = useState<CourseSyllabus>(draftCourse);
  const [dragState, setDragState] = useState<{ unitId: string; topicIndex: number } | null>(null);

  const updateSubject = (subjectName: string) => {
    setCourse((prev) => ({ ...prev, subjectName }));
  };

  const updateUnitTitle = (unitId: string, title: string) => {
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) => (u.id === unitId ? { ...u, title } : u)),
    }));
  };

  const moveUnit = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= course.units.length) return;
    setCourse((prev) => {
      const nextUnits = [...prev.units];
      const [item] = nextUnits.splice(index, 1);
      nextUnits.splice(target, 0, item);
      return { ...prev, units: nextUnits };
    });
  };

  const deleteUnit = (unitId: string) => {
    if (course.units.length <= 1) return;
    setCourse((prev) => ({
      ...prev,
      units: prev.units.filter((u) => u.id !== unitId),
    }));
  };

  const addUnit = () => {
    const num = course.units.length + 1;
    const newUnit: UnitNode = {
      id: `${course.id}-u-${Date.now()}`,
      title: `Unit ${num}: New Module`,
      topics: [
        {
          id: `${course.id}-t-${Date.now()}`,
          title: 'New Topic',
          subtopics: [],
          completed: false,
        },
      ],
    };
    setCourse((prev) => ({ ...prev, units: [...prev.units, newUnit] }));
  };

  const updateTopicTitle = (unitId: string, topicId: string, title: string) => {
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) =>
        u.id === unitId
          ? {
              ...u,
              topics: u.topics.map((t) => (t.id === topicId ? { ...t, title } : t)),
            }
          : u
      ),
    }));
  };

  const moveTopic = (unitId: string, topicIndex: number, direction: -1 | 1) => {
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) => {
        if (u.id !== unitId) return u;
        const target = topicIndex + direction;
        if (target < 0 || target >= u.topics.length) return u;
        const nextTopics = [...u.topics];
        const [item] = nextTopics.splice(topicIndex, 1);
        nextTopics.splice(target, 0, item);
        return { ...u, topics: nextTopics };
      }),
    }));
  };

  const reorderTopicDrop = (unitId: string, targetIndex: number) => {
    if (!dragState || dragState.unitId !== unitId || dragState.topicIndex === targetIndex) {
      setDragState(null);
      return;
    }
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) => {
        if (u.id !== unitId) return u;
        const nextTopics = [...u.topics];
        const [moved] = nextTopics.splice(dragState.topicIndex, 1);
        nextTopics.splice(targetIndex, 0, moved);
        return { ...u, topics: nextTopics };
      }),
    }));
    setDragState(null);
  };

  const addTopic = (unitId: string) => {
    const newTopic: TopicNode = {
      id: `${unitId}-t-${Date.now()}`,
      title: 'New Topic',
      subtopics: [],
      completed: false,
    };
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) =>
        u.id === unitId ? { ...u, topics: [...u.topics, newTopic] } : u
      ),
    }));
  };

  const deleteTopic = (unitId: string, topicId: string) => {
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) => {
        if (u.id !== unitId || u.topics.length <= 1) return u;
        return { ...u, topics: u.topics.filter((t) => t.id !== topicId) };
      }),
    }));
  };

  const updateSubtopicsText = (unitId: string, topicId: string, rawCommaOrLines: string) => {
    const subtopics = rawCommaOrLines
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setCourse((prev) => ({
      ...prev,
      units: prev.units.map((u) =>
        u.id === unitId
          ? {
              ...u,
              topics: u.topics.map((t) => (t.id === topicId ? { ...t, subtopics } : t)),
            }
          : u
      ),
    }));
  };

  const totalTopics = course.units.reduce((acc, u) => acc + u.topics.length, 0);

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden bg-[#eaedf2] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      <div
        aria-hidden="true"
        className="ml-tech-grid pointer-events-none fixed inset-0 z-0 opacity-60"
      />
      <div
        aria-hidden="true"
        className="light-workspace-spotlight pointer-events-none fixed inset-0 z-0 opacity-100 transition-opacity duration-300 dark:opacity-0"
      />
      <header className="sticky top-0 z-20 border-b border-slate-300/75 bg-[#f5f6f9]/90 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090b]/90">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs sm:px-2.5 sm:text-sm font-medium text-slate-600 transition-colors hover:bg-[#e5e8f0] dark:text-zinc-300 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Setup
            </button>
            <span className="truncate font-display text-base sm:text-lg font-bold tracking-tight">
              Verify Syllabus Structure
            </span>
          </div>

          <button
            type="button"
            onClick={() => onConfirm({ ...course, updatedAt: Date.now() })}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:px-5 sm:py-2.5 sm:text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            Confirm &amp; Start Learning
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl px-4 py-6 pb-20 sm:px-6 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="min-w-0 space-y-6"
        >
          {/* Course Summary Edit */}
          <div className="min-w-0 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-4 sm:p-6 dark:border-zinc-800 dark:bg-[#111115]/95">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="verify-subject"
                  className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-1.5"
                >
                  Subject Title
                </label>
                <input
                  id="verify-subject"
                  type="text"
                  value={course.subjectName}
                  onChange={(e) => updateSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2] px-4 py-2.5 font-display text-xl font-bold text-slate-900 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none dark:border-zinc-800 dark:bg-[#09090b] dark:text-white"
                />
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400 tabular-nums shrink-0 pb-2">
                <span>{course.units.length} units</span>
                <span aria-hidden="true">·</span>
                <span>{totalTopics} topics</span>
                <span aria-hidden="true">·</span>
                <span>{course.videoLanguage} videos</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-zinc-400">
              Drag topics by the grip handle or use arrow buttons to reorder. Rename anything to match your lecture notes.
            </p>
          </div>

          {/* Units Tree */}
          <div className="space-y-4">
            {course.units.map((unit, unitIndex) => (
              <div
                key={unit.id}
                className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-5 dark:border-zinc-800 dark:bg-[#111115]/95"
              >
                {/* Unit Header */}
                <div className="flex min-w-0 items-center gap-2 pb-4 border-b border-slate-300/55 dark:border-zinc-800">
                  <input
                    type="text"
                    value={unit.title}
                    onChange={(e) => updateUnitTitle(unit.id, e.target.value)}
                    aria-label={`Unit ${unitIndex + 1} title`}
                    className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 font-display text-base font-semibold text-slate-900 hover:border-slate-300/80 focus:border-indigo-500 focus:bg-[#e8ebf2] focus:outline-none dark:text-white dark:hover:border-zinc-700 dark:focus:bg-[#09090b]"
                  />

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={unitIndex === 0}
                      onClick={() => moveUnit(unitIndex, -1)}
                      aria-label="Move unit up"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={unitIndex === course.units.length - 1}
                      onClick={() => moveUnit(unitIndex, 1)}
                      aria-label="Move unit down"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={course.units.length <= 1}
                      onClick={() => deleteUnit(unit.id)}
                      aria-label="Delete unit"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Topics List */}
                <div className="mt-3 space-y-2.5">
                  {unit.topics.map((topic, topicIndex) => (
                    <div
                      key={topic.id}
                      draggable
                      onDragStart={() => setDragState({ unitId: unit.id, topicIndex })}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => reorderTopicDrop(unit.id, topicIndex)}
                      className="flex items-start gap-2 rounded-xl border border-slate-300/70 bg-[#e8ebf2]/75 p-3 transition-colors hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#0d0d10] dark:hover:border-indigo-700"
                    >
                      <div
                        title="Drag to reorder"
                        className="mt-1.5 cursor-grab text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      >
                        <GripVertical className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <input
                          type="text"
                          value={topic.title}
                          onChange={(e) => updateTopicTitle(unit.id, topic.id, e.target.value)}
                          aria-label={`Topic ${topicIndex + 1} title`}
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-800 hover:border-slate-300/80 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none dark:text-slate-100 dark:hover:border-slate-700 dark:focus:bg-slate-900"
                        />
                        <input
                          type="text"
                          defaultValue={topic.subtopics.join(', ')}
                          onBlur={(e) =>
                            updateSubtopicsText(unit.id, topic.id, e.target.value)
                          }
                          placeholder="Subtopics (comma separated, optional)"
                          aria-label={`Subtopics for ${topic.title}`}
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs text-slate-500 placeholder:text-slate-400 hover:border-slate-300/80 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:text-slate-700 focus:outline-none dark:text-slate-400 dark:hover:border-slate-700 dark:focus:bg-slate-900 dark:focus:text-slate-200"
                        />
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                        <button
                          type="button"
                          disabled={topicIndex === 0}
                          onClick={() => moveTopic(unit.id, topicIndex, -1)}
                          aria-label="Move topic up"
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={topicIndex === unit.topics.length - 1}
                          onClick={() => moveTopic(unit.id, topicIndex, 1)}
                          aria-label="Move topic down"
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={unit.topics.length <= 1}
                          onClick={() => deleteTopic(unit.id, topic.id)}
                          aria-label="Delete topic"
                          className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => addTopic(unit.id)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Topic to Unit
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4 pt-2">
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={addUnit}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add New Unit
              </button>
              {onAddAnotherSyllabus && (
                <button
                  type="button"
                  onClick={onAddAnotherSyllabus}
                  className="inline-flex items-center gap-1.5 px-1 text-xs font-semibold text-indigo-600 transition-colors hover:underline dark:text-indigo-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Another Syllabus / Module Instead
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onConfirm({ ...course, updatedAt: Date.now() })}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 cursor-pointer"
            >
              Confirm &amp; Start Learning
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
