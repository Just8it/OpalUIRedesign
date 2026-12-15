import { localeTag } from '../i18n/core.ts';
import { t } from '../i18n/messages/course.ts';
import { CATEGORY_LABEL, type EntryCategory } from './find/types.ts';

const fold = (s: string) =>
    s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
// Only category containers are transparent. Topic folders remain whole units.
const container = (s: string) =>
    /^(aufgabe|aufgaben|aufgabenstellung|aufgabenstellungen|loesung|loesungen|musterloesung|musterloesungen|uebung|uebungen|rechenuebungen|folien|skript|skripte|vorlesung|vorlesungen|vorlesungsunterlagen|lecture|slides|solution|solutions|exercise|exercises)$/i.test(
        fold(s).trim(),
    );

export function topicFolder(path: string[]): number {
    return path.findIndex((p) => !container(p));
}

/** The course overview and Goodtype share the same lecturer and topic labels. */
export function materialTitle(
    title: string,
    category?: EntryCategory,
    number?: number,
    folderPath: string[] = [],
): string {
    if (!category || category === 'other' || category === 'video') return title;
    const folder = folderPath[topicFolder(folderPath)];
    const topic = folder && !/^(?:kapitel|chapters?)$/i.test(folder) ? folder : undefined;
    const extra = topic && /^zusatzaufgaben?$/i.test(topic);
    const label = extra && category === 'exercise' ? t('extraExercise') : CATEGORY_LABEL[category];
    const name = (topic && !extra ? topic : title)
        .replace(/\.pdf$/i, '')
        .replace(/_/g, ' ')
        .trim();
    if (
        /^(vorlesung|lecture|übung|uebung|exercise|lösung|loesung|solution|prüfung|exam|kapitel|chapter)\s*\d+\s*[:–-]/i.test(
            name,
        )
    )
        return name;
    if (topic && !extra) {
        if (/^(vorlesung|übung|uebung|lecture|exercise|chapter|kapitel)\b/i.test(name)) return name;
        return label + ' – ' + name;
    }
    const numbered = number !== undefined && Number.isInteger(number) && number >= 0 && number <= 9999;
    const base = numbered
        ? t('numberedUnit', {
              title: label,
              number: number < 1000 ? String(number) : number.toLocaleString(localeTag()),
          })
        : label;
    if (numbered && category !== 'lecture') return base;
    if (
        /^(vorlesung|vorlesungsfolien|übung|uebung|lecture|exercise|lösung|loesung|solution|prüfung|exam)\b/i.test(
            name,
        ) &&
        !/^(?:vorlesung|lecture)\s*\d+$/i.test(name)
    )
        return name;
    const detail = name.replace(
        /^(?:(?:vl|v|lecture|vorlesung|kapitel|chapter|slides?)\s*[-.]?\s*)?\d+\s*[-.:–]?\s*/i,
        '',
    );
    return detail && !/^(folien|slides?|skript)$/i.test(detail) ? base + ' – ' + detail : base;
}
