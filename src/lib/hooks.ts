import { useCallback, useEffect, useState } from 'react'
import type { Assessment, Profile } from '../analysis/types'
import { db, emptyProfile } from './db'

export function useAssessments() {
  const [items, setItems] = useState<Assessment[] | null>(null)
  const reload = useCallback(() => {
    db.listAssessments().then(setItems).catch(() => setItems([]))
  }, [])
  useEffect(reload, [reload])
  return { items, reload }
}

export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null)
  useEffect(() => {
    db.getProfile().then((p) => setProfile({ ...emptyProfile, ...(p ?? {}) })).catch(() => setProfile(emptyProfile))
  }, [])
  const save = async (p: Profile) => {
    await db.saveProfile(p)
    setProfile(p)
  }
  return { profile, save }
}

export const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
