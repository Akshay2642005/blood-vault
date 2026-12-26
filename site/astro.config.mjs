import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://blood-vault.pages.dev',
  output: 'static',
  compressHTML: false,
  integrations: [
    sitemap(),
    starlight({
      title: 'Vault',
      description: 'A local-first secrets manager written in Blood. One SQLite file. No network, no sync, no telemetry.',
      logo: { src: './src/assets/mark.svg', alt: 'Vault blood-drop keyhole mark' },
      favicon: '/favicon.svg',
      customCss: ['./src/styles/starlight.css'],
      lastUpdated: false,
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/Akshay2642005/blood-vault' },
      ],
      editLink: {
        baseUrl: 'https://github.com/Akshay2642005/blood-vault/edit/main/site/',
      },
      components: {
        Header: './src/components/starlight/Header.astro',
        PageFrame: './src/components/starlight/PageFrame.astro',
        TwoColumnContent: './src/components/starlight/TwoColumnContent.astro',
      },
      sidebar: [
        { label: 'Overview', slug: 'docs' },
        {
          label: 'Start',
          items: [
            { label: 'Installation', slug: 'docs/start/installation' },
            { label: 'Quick start', slug: 'docs/start/quickstart' },
            { label: 'Your first vault', slug: 'docs/start/first-vault' },
          ],
        },
        {
          label: 'Guides',
          items: [
            { label: 'Projects & secrets', slug: 'docs/guides/projects-and-secrets' },
            { label: 'Import & export', slug: 'docs/guides/import-export' },
            { label: 'Run a command', slug: 'docs/guides/run' },
            { label: 'Unlock, lock & Keychain', slug: 'docs/guides/unlock-and-keychain' },
            { label: 'Backup & restore', slug: 'docs/guides/backup-and-restore' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { label: 'Command reference', slug: 'docs/reference/commands' },
            { label: 'Configuration', slug: 'docs/reference/configuration' },
            { label: 'Environment & exit codes', slug: 'docs/reference/environment' },
          ],
        },
        {
          label: 'Internals',
          items: [
            { label: 'Architecture', slug: 'docs/internals/architecture' },
            { label: 'Security model', slug: 'docs/internals/security' },
            { label: 'Compatibility', slug: 'docs/internals/compatibility' },
            { label: 'Testing', slug: 'docs/internals/testing' },
          ],
        },
        {
          label: 'More',
          items: [
            { label: 'Upgrading from Go Vault', slug: 'docs/upgrading' },
            { label: 'FAQ', slug: 'docs/faq' },
          ],
        },
      ],
    }),
  ],
});
