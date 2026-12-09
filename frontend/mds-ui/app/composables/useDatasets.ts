import type { MaybeRefOrGetter, Ref } from 'vue'
import { computed, toValue } from 'vue'
import { keepPreviousData } from '@tanstack/vue-query'
import { useI18n } from '#imports'
import {
  SearchResourceType,
  useGetSearch,
  useGetSearchCount,
  useGetVocabulariesByIdentifier,
  type GetSearchCountParams,
  type GetSearchParams,
  type CatalogSearchSort,
  type LocalizedStringModel,
} from '~~/api-client/generated/iop-core'
import type { FacetGroup } from '~/composables/useFacets'
import { organizationLabel } from '~/model/organizations'
import { localize } from '~/utils/getCurrentTranslation'
import { isUnexpectedError } from '~/utils/apiErrors'

// In the order of the original opendata.swiss filters
export const datasetFacets = ['catalogues', 'categories', 'format', 'keywords', 'license', 'organization', 'publisher'] as const
const KEYWORD_MIN_COUNT = 1

const keywordId = (keyword: LocalizedStringModel) => `${keyword.language}:${keyword.text}`

// All public datasets of iop-core are shown, not only those of the opendata.swiss catalog.
const OPEN_DATASETS = {
  types: [SearchResourceType.Dataset],
  accessRights: ['PUBLIC'],
}

/**
 * The I14Y themes, which iop-core uses for the themes of all its resources (codes such as 117).
 */
const THEMES_VOCABULARY = 'Concept_DATASET_THEME'

const EU_DATA_THEMES_VOCABULARY = 'VOCAB_EU_DATA_THEME'

interface DatasetSearchQueryParams {
  q: Ref<string>
  /** Zero-based, like the old portal's search. */
  page: Ref<number>
  limit: Ref<number>
  sort: Ref<CatalogSearchSort | undefined>
}

interface UseSearchParams {
  queryParams: DatasetSearchQueryParams
  selectedFacets: Record<string, Ref<string[]>>
}

/**
 * Returns the iop-core dataset search.
 * The members are named like the search of the old portal, which the dataset search page was built on.
 * A single dataset is loaded with the generated useGetDatasetsByIdentifier.
 */
export function useDatasetsSearch() {
  /**
   * Search datasets with GET /api/Search. The facets and the number of results come from GET /api/Search/count.
   */
  function useSearch({ queryParams, selectedFacets }: UseSearchParams) {
    const { t, locale } = useI18n()

    const countParams = computed<GetSearchCountParams>(() => ({
      ...OPEN_DATASETS,
      language: locale.value,
      query: queryParams.q.value || undefined,
      dcatCatalogs: selectedFacets.catalogues?.value,
      themes: selectedFacets.categories?.value,
      tenants: selectedFacets.organization?.value,
      publishers: selectedFacets.publisher?.value,
      formats: selectedFacets.format?.value,
      licenses: selectedFacets.license?.value,
      keywords: selectedFacets.keywords?.value,
    }))

    const searchParams = computed<GetSearchParams>(() => ({
      ...countParams.value,
      sort: queryParams.sort.value,
      page: queryParams.page.value + 1,
      pageSize: queryParams.limit.value,
    }))

    const searchQuery = useGetSearch(searchParams, { query: { placeholderData: keepPreviousData } })
    const countQuery = useGetSearchCount(countParams, { query: { placeholderData: keepPreviousData } })

    const query = {
      suspense: () => Promise.all([searchQuery.suspense(), countQuery.suspense()]),
      error: computed(() => searchQuery.error.value ?? countQuery.error.value),
    }

    const getSearchResultsEnhanced = computed(() => searchQuery.data.value ?? [])

    const getSearchResultsCount = computed(() => countQuery.data.value?.totalDocCount ?? 0)

    const getSearchResultsPagesCount = computed(() => Math.ceil(getSearchResultsCount.value / queryParams.limit.value))

    function getAvailableFacetsLocalized(lang?: MaybeRefOrGetter<string>) {
      return computed<FacetGroup[]>(() => {
        const language = toValue(lang) ?? locale.value
        const counts = countQuery.data.value
        const selectedKeywords = selectedFacets.keywords?.value ?? []

        return [
          {
            id: 'catalogues',
            title: t('message.dataset_search.catalogues'),
            items: (counts?.dcatCatalogs ?? []).map(item => ({ id: item.value.id ?? '', title: localize(item.value.title, language), count: item.count ?? 0 })),
          },
          {
            id: 'categories',
            title: t('message.dataset_detail.categories'),
            items: (counts?.themes ?? [])
              .filter(item => item.value.vocabularyIdentifier === EU_DATA_THEMES_VOCABULARY)
              .map(item => ({ id: item.searchKey ?? item.value.code ?? '', title: localize(item.value.name, language), count: item.count ?? 0 })),
          },
          {
            id: 'format',
            title: t('message.dataset_search.formats'),
            items: (counts?.formats ?? []).map(item => ({ id: item.value.code ?? '', title: localize(item.value.name, language) || item.value.code || '', count: item.count ?? 0 })),
          },
          {
            id: 'keywords',
            title: t('message.dataset_detail.keywords'),
            // iop-core counts each keyword per language, in lower case, and takes a selection back as "{language}:{text}".
            // Only the keywords of the current language are listed. A selected keyword stays in the list, so that the
            // filter still shows it as selected and doesn't drop it.
            items: (counts?.keywords ?? [])
              .filter(({ value, count }) => value.text && (
                (value.language === language && (count ?? 0) >= KEYWORD_MIN_COUNT) || selectedKeywords.includes(keywordId(value))))
              .map(item => ({ id: keywordId(item.value), title: item.value.text ?? '', count: item.count ?? 0 })),
          },
          {
            id: 'license',
            title: t('message.dataset_search.licenses'),
            items: (counts?.licenses ?? []).map(item => ({ id: item.value.code ?? '', title: localize(item.value.name, language) || item.value.code || '', count: item.count ?? 0 })),
          },
          {
            id: 'organization',
            title: t('message.dataset_search.tenant'),
            items: (counts?.tenants ?? []).map(item => ({ id: item.value.identifier ?? '', title: organizationLabel(item.value, language), count: item.count ?? 0 })),
          },
          {
            id: 'publisher',
            title: t('message.dataset_detail.publisher'),
            // A publisher without identifier is selected by the search key iop-core gives it.
            items: (counts?.publishers ?? [])
              .map(item => ({ id: item.searchKey ?? item.value.identifier ?? '', title: localize(item.value.name, language) || item.value.identifier || '', count: item.count ?? 0 }))
              .filter(item => item.id),
          },
        ]
      })
    }

    return {
      query,
      isSearchPending: searchQuery.isFetching,
      isSearchUnavailable: computed(() => isUnexpectedError(query.error.value)),
      getSearchResultsEnhanced,
      getSearchResultsCount,
      getSearchResultsPagesCount,
      getAvailableFacetsLocalized,
    }
  }

  return { useSearch }
}

/**
 * Returns the number of datasets per organization identifier.
 */
export function useDatasetCountByOrganization() {
  const query = useGetSearchCount(OPEN_DATASETS)

  const counts = computed<Record<string, number>>(() => Object.fromEntries(
    (query.data.value?.tenants ?? []).map(item => [item.value.identifier ?? '', item.count ?? 0]),
  ))

  return { query, counts }
}

/**
 * Returns the I14Y themes from GET /api/Vocabularies/{identifier}.
 */
export function useThemes() {
  const query = useGetVocabulariesByIdentifier(THEMES_VOCABULARY)

  const themes = computed(() => query.data.value?.entries ?? [])

  return { query, themes }
}
