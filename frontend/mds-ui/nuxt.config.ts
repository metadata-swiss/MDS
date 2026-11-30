import { resolve } from 'node:path'

// iop-core used by the generated client (api-client/). Override at runtime with NUXT_PUBLIC_IOP_CORE_URL.
const iopCoreUrl = process.env.NUXT_PUBLIC_IOP_CORE_URL || 'https://core.i14y.d.c.bfs.admin.ch'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/content',
    '@nuxtjs/i18n',
    '@nuxt/image',
    '@nuxt/icon',
    './app/modules/cms-assets-sync',
  ],
  plugins: [],
  pages: {
    enabled: true,
  },
  components: {
    global: true,
    dirs: ['~/components/content'],
  },
  devtools: { enabled: true },
  css: [
    '~/assets/main.css',
  ],
  vue: {
    compilerOptions: {
      isCustomElement: tag => tag.startsWith('swiper-'),
    },
  },
  content: {
    experimental: { nativeSqlite: true },
    build: {
      transformers: [
        '~~/src/transformers/publication-date.ts',
      ],
      markdown: {
        toc: {
          depth: 3,
          searchDepth: 3,
        },
      },
    },
  },
  mdc: {
    components: {
      map: {
        a: 'OdsProseA',
        h2: 'OdsProseH2',
        h3: 'OdsProseH3',
        h4: 'OdsProseH4',
      },
    },
  },
  runtimeConfig: {
    public: {
      iopCoreUrl,
      // The login button of the top header opens the I14Y input portal. Override at runtime with NUXT_PUBLIC_LOGIN_URL.
      loginUrl: 'https://input.i14y.d.c.bfs.admin.ch',
      // Base URL of the IRIs of I14Y resources, for example of organizations (app/utils/iri.ts). Override at runtime
      // with NUXT_PUBLIC_IRI_URL; production is https://register.ld.admin.ch/i14y.
      iriUrl: 'https://iri.i14y.d.c.bfs.admin.ch',
      // Service behind the data preview of tabular distributions. Empty: no preview. Set NUXT_PUBLIC_DATA_PREVIEW_URL.
      dataPreviewUrl: '',
      matomo: {
        url: '',
        siteId: '',
      },
    },
  },
  compatibilityDate: '2025-07-15',
  nitro: {
    // Decap CMS admin (src/admin) is temporarily disabled. To re-enable, restore its dependencies and
    // devProxy: { '/admin/': 'http://localhost:5173/admin/' }
    typescript: {
      tsConfig: {
        compilerOptions: {
          skipLibCheck: true,
        },
      },
    },
    compressPublicAssets: { gzip: true, brotli: true },
    prerender: {
      // Nuxt Content prerenders each collection's database (sql_dump.txt) as a public file, which the static file
      // handler serves before any middleware. Without it, the server serves the dump from a route, so that
      // server/middleware/block-nuxt-content.ts can refuse requests from outside.
      ignore: ['/__nuxt_content/'],
    },
  },
  cmsAssets: {
    contentPath: resolve(import.meta.dirname, 'content/assets'),
    buildPath: resolve(import.meta.dirname, 'public/cms'),
  },
  eslint: {
    config: {
      stylistic: true,
    },
  },
  i18n: {
    defaultLocale: 'de',
    strategy: 'prefix',
    locales: [
      { code: 'de', name: 'Deutsch', file: 'de.json' },
      { code: 'en', name: 'English', file: 'en.json' },
      { code: 'fr', name: 'Français', file: 'fr.json' },
      { code: 'it', name: 'Italiano', file: 'it.json' },
    ],
    experimental: {
      localeDetector: 'localeDetector.ts',
      httpCacheDuration: 86400,
    },
  },
  icon: {
    mode: 'svg',
    customCollections: [
      {
        prefix: 'ods',
        dir: './app/assets/icons',
        normalizeIconName: false,
      },
    ],
    clientBundle: {
      icons: ['ods:Spinner', 'ods:InfoCircle', 'ods:CheckmarkCircle', 'ods:Warning', 'ods:WarningCircle', 'ods:HelpCircle'],
    },
  },
  image: {
    ipx: {
      maxAge: 86400,
    },
  },
})
