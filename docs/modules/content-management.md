# Content management module

The admin Content Studio is implemented in `apps/admin/components/content-studio.tsx`. Customer home content is consumed under `apps/mobile/src/features/content`. The editor/preview/publication workflow is a product surface; an image in local preview is not proof it is published or visible to the customer.

When changing content handling, trace the complete path: selected asset, upload validation, storage path and permissions, saved content record, publication state, client read, and carousel rendering. Preserve meaningful alternative text, legible foreground contrast, and mobile crop behavior. Do not put body text or important call-to-action information exclusively inside an image.

Use the actual supported editor fields and rendering behavior. Raw HTML execution, arbitrary third-party scripts, and speculative rich-text features should not be assumed from a WYSIWYG toolbar. Verify what the customer renderer accepts and how it sanitizes content before adding new content types.

A CMS acceptance pass should save a test campaign in an isolated environment, reopen the editor, confirm preview/publication state, and check the customer view at multiple screen widths. Also verify unpublished and invalid assets fail predictably and that only authorized roles can edit or publish the records.
