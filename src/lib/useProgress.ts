import { useCallback, useEffect, useState } from 'react'
import { getAllLessonCompletions, type LessonCompletion } from './db'

/** Load all lesson completions into a Map, with a refresh function. */
export function useCompletions() {
  const [completions, setCompletions] = useState<Map<string, LessonCompletion>>(new Map())

  const refresh = useCallback(async () => {
    const rows = await getAllLessonCompletions()
    setCompletions(new Map(rows.map((r) => [r.lessonId, r])))
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { completions, refresh }
}
