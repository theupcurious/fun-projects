// Lazy Univer bootstrap. Import this module dynamically so the landing page never pays for it.
import { createUniver, LocaleType, mergeLocales } from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import sheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US';
import '@univerjs/preset-sheets-core/lib/index.css';

export function createCaseUniver(container) {
  const { univer, univerAPI } = createUniver({
    locale: LocaleType.EN_US,
    locales: { [LocaleType.EN_US]: mergeLocales(sheetsCoreEnUS) },
    presets: [UniverSheetsCorePreset({ container, header: true, toolbar: true, footer: { sheetBar: true, statisticBar: true, menus: false, zoomSlider: false } })],
  });
  return { univer, univerAPI };
}
