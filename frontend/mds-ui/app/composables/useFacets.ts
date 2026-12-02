import type { ComputedRef, MaybeRefOrGetter, WritableComputedRef } from 'vue'
import { computed } from 'vue'
import type { LocationQuery } from 'vue-router'
import { useI18n, useRoute, useRouter } from '#imports'
/**
 * A filter of a search page: the values found in the results, and how many results have each value.
 */
export interface FacetGroup {
  id: string
  title: string
  items: FacetItem[]
}

export interface FacetItem {
  id: string
  title: string | undefined
  count: number
}

function facetValues(query: LocationQuery, facet: string): string[] {
  const value = query[facet] ?? []
  // A query parameter without a value (?format) is null.
  return (Array.isArray(value) ? value : [value]).filter((item): item is string => item !== null)
}

function sameValues(a: string[], b: string[]) {
  const set = new Set(a)
  return a.length === b.length && b.every(value => set.has(value))
}

function firstPage(query: LocationQuery): LocationQuery {
  return query.page && query.page !== '1' ? { ...query, page: '1' } : query
}

/**
 * The selected filters of a search page, read from the URL query: back, forward and links change them like a click does.
 * Setting a facet, or resetting all, changes the URL with one navigation and goes back to the first page.
 */
export function useFacets<F extends string>(facets: readonly F[]) {
  const route = useRoute()
  const router = useRouter()

  const facetRefs = Object.fromEntries(
    facets.map(facet => [facet, computed({
      get: () => facetValues(route.query, facet),
      set: (values: string[]) => {
        if (sameValues(facetValues(route.query, facet), values)) {
          return
        }
        router.push({ query: firstPage({ ...route.query, [facet]: values }) })
      },
    })]),
  ) as Record<F, WritableComputedRef<string[]>>

  function resetAllFacets() {
    const query = Object.fromEntries(Object.entries(route.query).filter(([key]) => !(facets as readonly string[]).includes(key)))
    router.push({ query: firstPage(query) })
  }

  return { resetAllFacets, facetRefs }
}

interface UseActiveFacetsArgs {
  facets: readonly string[]
  getAvailableFacetsLocalized: (locale?: MaybeRefOrGetter<string>) => ComputedRef<FacetGroup[]>
}

export function useActiveFacets({ facets, getAvailableFacetsLocalized }: UseActiveFacetsArgs) {
  const { locale } = useI18n()

  const availableFacets = getAvailableFacetsLocalized(locale)

  return computed<FacetGroup[]>(() => {
    return availableFacets.value.filter(f => facets.includes(f.id)).sort((a, b) => a.title.localeCompare(b.title))
  })
}
