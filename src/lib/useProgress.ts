import { useCallback, useEffect, useState } from 'react'
import { getAllLessonCompletions, onProgressChanged, type LessonCompletion } from './db'

/**
 * Load all lesson completions into a Map, with a refresh function.
 * Refreshes automatically when progress changes anywhere (a lesson
 * finishing, a review, an import, or a sync download replacing local
 * progress) so progress bars stay current without a remount.
 */
export function useCompletions() {
  const [completions, setCompletions] = useState<Map<string, LessonCompletion>>(new Map())

  const refresh = useCallback(async () => {
    const rows = await getAllLessonCompletions()
    setCompletions(new Map(rows.map((r) => [r.lessonId, r])))
  }, [])

  useEffect(() => {
    void refresh()
    return onProgressChanged(() => {
      void refresh()
    })
  }, [refresh])

  return { completions, refresh }
}
