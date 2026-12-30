"use client"

import { useEffect } from "react"
import { trackStory } from "./track.ts"

/** Put this once on the story page: it shows nothing and counts the view on the Koows Stats page. */
export function StoryViews({ storyId }: { storyId: number }) {
  useEffect(() => trackStory(storyId), [storyId])
  return null
}
