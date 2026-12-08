/**
 * Small typography: short words are glued to the next one with a no-break space, so articles and
 * prepositions never hang at the end of a line, and the last two words of a paragraph stay together
 * so a line never ends with a single word alone. The list of short words follows the page's language.
 */
const NBSP = ' ';
const WORDS: Record<string, string> = {
  en: 'a|an|the|of|to|in|on|at|by|and|or|for|with|is|it|as|its|no|not|be|we|i|but|so|up|if|from|into|than',
  uk: 'в|у|і|й|з|із|зі|на|до|по|за|від|що|не|та|а|о|об|к|як|чи|ні|ще|же|без|для|при|під|над|про|це|ми|ви|він|її|їх',
  ru: 'в|во|у|и|й|с|со|к|ко|на|до|по|за|от|что|не|ни|а|о|об|как|но|же|ли|бы|без|для|при|под|над|про|из|это|мы|вы|он|её|их',
};
const TAGS = 'p, li, h1, h2, h3, h4, blockquote, figcaption, [class*="__line"], [class*="__text"], [class*="__body"], [class*="__blurb"], [class*="__lead"]';

const lang = (document.documentElement.lang || 'en').slice(0, 2);
// word edges by hand: \b does not see Cyrillic letters
const SHORT = new RegExp(`(^|[\\s(“"«„])(${WORDS[lang] ?? WORDS.en})\\s+`, 'gi');
const fix = (s: string) => s.replace(SHORT, (_m, pre: string, w: string) => `${pre}${w}${NBSP}`);

export function initTypography(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(TAGS).forEach((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    nodes.forEach((n) => {
      if (n.parentElement?.closest('script, style, code')) return;
      n.data = fix(n.data);
    });
    // glue the last two words of the element
    const last = nodes.filter((n) => n.data.trim()).pop();
    if (last && el.textContent && el.textContent.trim().split(/\s+/).length > 3) last.data = last.data.replace(/\s+(\S+\s*)$/, `${NBSP}$1`);
  });
}
