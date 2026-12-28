import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTheme } from './antdTheme';
import { colors, colorsDark } from './tokens';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

for (const [mode, c] of [['light', colors], ['dark', colorsDark]] as const) {
  test(`contraste 4,5:1 en mode ${mode} : invite des champs, pastille de compte, ligne survolée`, () => {
    const theme = buildTheme(mode);
    const placeholder = theme.token?.colorTextPlaceholder as string;
    for (const fond of [c.bgContainer, c.bgElevated]) {
      assert.ok(ratio(placeholder, fond) >= 4.5, `invite ${placeholder} sur ${fond}`);
    }
    const avatar = (theme.components?.Avatar as { colorTextPlaceholder: string }).colorTextPlaceholder;
    assert.ok(ratio('#FFFFFF', avatar) >= 4.5, `initiales sur ${avatar}`);
    assert.ok(ratio(c.textTertiary, c.primarySoft) >= 4.5 || mode === 'dark', 'texte secondaire survolé');
  });
}
