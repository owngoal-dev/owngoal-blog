// Code colors from FlowDown's MarkdownView (MarkdownTheme.Syntax), as Shiki themes.
const PALETTE = {
  light: {
    text: '#171717',
    comment: '#84919E',
    keyword: '#B96BCB',
    string: '#51A556',
    number: '#CF752D',
    type: '#04A3AA',
    attribute: '#5591DD',
    meta: '#B3880F',
    variable: '#DB6468',
  },
  dark: {
    text: '#F5F5F5',
    comment: '#A5AFBA',
    keyword: '#D094DD',
    string: '#7BC27E',
    number: '#E49B68',
    type: '#53C1C7',
    attribute: '#82B1ED',
    meta: '#CEA856',
    variable: '#F08E8E',
  },
};

const SCOPES = {
  comment: ['comment', 'punctuation.definition.comment'],
  keyword: ['keyword', 'storage'],
  string: ['string'],
  number: ['constant.numeric', 'constant.language', 'keyword.other.unit'],
  type: ['storage.type.built-in', 'support.type', 'entity.name.type', 'entity.name.class'],
  attribute: ['entity.other.attribute-name'],
  meta: ['meta.preprocessor keyword', 'keyword.control.directive', 'punctuation.definition.directive'],
  variable: ['variable.language'],
  text: ['keyword.operator'],
};

function createTheme(type) {
  const colors = PALETTE[type];
  return {
    name: `flowdown-${type}`,
    type,
    fg: colors.text,
    bg: '#00000000',
    settings: Object.entries(SCOPES).map(([token, scope]) => ({
      scope,
      settings: { foreground: colors[token] },
    })),
  };
}

export const CODE_THEMES = {
  light: createTheme('light'),
  dark: createTheme('dark'),
};
