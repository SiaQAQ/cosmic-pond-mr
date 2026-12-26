import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, it, expect } from 'vitest'
import { BAIT_IDS, FISH_CATALOG_SUMMARY, POND_WORLD_IDS, type FishSpeciesDef } from '../src/types/contracts'

const catalog: readonly FishSpeciesDef[] = FISH_CATALOG_SUMMARY
describe('M0 frozen catalog', () => {
  it('matches the manifest and original contract prefix', () => {
    const hash = 'eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f'
    const content = readFileSync('src/types/contracts.ts')
    expect(createHash('sha256').update(content).digest('hex')).toBe(hash)
    expect(readFileSync('docs/M0_FREEZE_MANIFEST.md', 'utf8')).toContain(hash)
    expect(content.toString().startsWith(readFileSync('docs/04_frozen_contracts_draft.ts','utf8').trimEnd())).toBe(true)
  })
  it('has 36 unique species with usable traits', () => {
    expect(catalog).toHaveLength(36)
    expect(new Set(catalog.map(f => f.id)).size).toBe(36)
    expect(new Set(catalog.map(f => f.nameZh)).size).toBe(36)
    for (const f of catalog) {
      expect([...BAIT_IDS, 'any']).toContain(f.preferredBait)
      expect(f.fightStrength).toBeGreaterThanOrEqual(.3)
      expect(f.fightStrength).toBeLessThanOrEqual(1.8)
      expect(f.baseWeightKg).toBeGreaterThan(0)
      expect(f.coinReward).toBeGreaterThan(0)
      for (const color of [f.primaryColorHex, f.accentColorHex]) expect(color).toMatch(/^#[A-F0-9]{6}$/)
    }
  })
  it.each(POND_WORLD_IDS)('%s follows 2+2+1 and key-part rules', id => {
    const rows = catalog.filter(f => f.pond === id)
    expect(rows.map(f => f.rarity)).toEqual(['common','common','rare','rare','legendary'])
    const index = POND_WORLD_IDS.indexOf(id)
    expect(rows.flatMap(f => f.grantsKeyPart ?? [])).toEqual(index < 5 ? [index+1] : [])
  })
  it('keeps all six interstellar props', () => {
    expect(catalog.filter(f => f.pond === 'any' && f.rarity === 'cosmic_oddity').map(f => f.id))
      .toEqual(['pink_toaster','lonely_sock','rubber_carp','tiny_ufo_mug','expired_ticket','mini_angler_toy'])
  })
})
