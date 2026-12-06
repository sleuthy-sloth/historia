import { Link } from 'react-router-dom'
import { allLessons } from '../lib/content'
import type { Concept } from '../lib/types'
import { useCompletions } from '../lib/useProgress'

export interface IdeaCard {
  concept: Concept
  lessonId: string
  lessonTitle: string
  civId: string
  civName: string
  civColor: string
}

export interface IdeaLessonGroup {
  civId: string
  civName: string
  civColor: string
  lessonId: string
  lessonTitle: string
  cards: IdeaCard[]
}

export interface IdeaCivGroup {
  civId: string
  civName: string
  civColor: string
  lessons: IdeaLessonGroup[]
}

/**
 * Collect the key ideas from completed lessons, grouped by civilization
 * then lesson (lesson title as the group header), in path order.
 *
 * Pure over the set of completed lesson ids, so it is unit-testable
 * without IndexedDB. Lessons that no longer resolve (a removed pack)
 * are skipped quietly.
 *
 * This is a browsable collection, not a quiz — deliberately distinct
 * from Review, which is spaced-repetition recall of due concepts. There
 * is no scoring, no ordering by performance, and no due dates here:
 * just the ideas, to flip back through.
 */
export function groupKeyIdeas(completedLessonIds: Iterable<string>): IdeaCivGroup[] {
  const completed = new Set(completedLessonIds)
  const civGroups: IdeaCivGroup[] = []
  const byCiv = new Map<string, IdeaCivGroup>()
  for (const { civ, lesson } of allLessons()) {
    if (!completed.has(lesson.id)) continue
    let civGroup = byCiv.get(civ.id)
    if (!civGroup) {
      civGroup = { civId: civ.id, civName: civ.name, civColor: civ.color, lessons: [] }
      byCiv.set(civ.id, civGroup)
      civGroups.push(civGroup)
    }
    civGroup.lessons.push({
      civId: civ.id,
      civName: civ.name,
      civColor: civ.color,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      cards: lesson.concepts.map((concept) => ({
        concept,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        civId: civ.id,
        civName: civ.name,
        civColor: civ.color,
      })),
    })
  }
  return civGroups
}

/** Total number of ideas collected from completed lessons. */
export function countKeyIdeas(completedLessonIds: Iterable<string>): number {
  return groupKeyIdeas(completedLessonIds).reduce(
    (n, g) => n + g.lessons.reduce((m, l) => m + l.cards.length, 0),
    0,
  )
}

/**
 * Key ideas — the big ideas from lessons already finished, collected as
 * cards to flip back through. No quiz, no scores: a quiet shelf of what
 * the learner has already met.
 */
export default function KeyIdeas() {
  const { completions } = useCompletions()
  const groups = groupKeyIdeas(completions.keys())
  const total = groups.reduce(
    (n, g) => n + g.lessons.reduce((m, l) => m + l.cards.length, 0),
    0,
  )

  return (
    <div>
      <Link to="/" className="text-sm font-medium text-ink-soft hover:text-rust">
        ← Back home
      </Link>
      <header className="mt-2">
        <h1 className="font-serif text-4xl font-bold text-ink">Key ideas</h1>
        <p className="mt-1 text-lg leading-relaxed text-ink-soft">
          The big ideas from the lessons you&rsquo;ve finished, collected in one place to flip back
          through whenever you like.
        </p>
        {total > 0 && (
          <p className="mt-1 text-sm font-medium text-ink-soft">
            {total} {total === 1 ? 'idea' : 'ideas'} so far
          </p>
        )}
      </header>

      {total === 0 ? (
        <div className="card mt-6 px-5 py-6">
          <p className="font-serif text-2xl font-bold text-ink">Nothing collected yet.</p>
          <p className="mt-2 text-lg leading-relaxed text-ink-soft">
            Finish a lesson and its key ideas will gather here — a quiet shelf of the things
            you&rsquo;ve already met, ready whenever you want to look back.
          </p>
          <Link to="/" className="btn-primary mt-4">
            Choose a civilization →
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {groups.map((civGroup) => (
            <section key={civGroup.civId} aria-label={`${civGroup.civName} ideas`}>
              <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-ink">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: civGroup.civColor }}
                  aria-hidden="true"
                />
                {civGroup.civName}
              </h2>
              {civGroup.lessons.map((lessonGroup) => (
                <div key={lessonGroup.lessonId} className="mt-4">
                  <h3 className="font-serif text-lg font-bold text-ink-soft">{lessonGroup.lessonTitle}</h3>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {lessonGroup.cards.map((card) => (
                      <article key={card.concept.id} className="card px-5 py-4">
                        <p className="font-serif text-lg font-bold leading-snug text-ink">
                          {card.concept.prompt}
                        </p>
                        <p className="mt-2 text-base leading-relaxed text-ink-soft">{card.concept.answer}</p>
                        <Link
                          to={`/lesson/${card.civId}/${card.lessonId}`}
                          className="mt-3 inline-block text-sm font-medium text-rust hover:text-rust-dark"
                        >
                          Revisit the lesson →
                        </Link>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      <p className="mt-8 text-sm leading-relaxed text-ink-faint">
        This is your collection to browse. If you&rsquo;d like a quick recall check of the ideas
        due today, that lives on the{' '}
        <Link to="/review" className="font-medium text-rust hover:text-rust-dark">
          Review
        </Link>{' '}
        page.
      </p>
    </div>
  )
}
