/** Stand einer Aufgabe zu Beginn des Lerntags, an dem sie zuletzt geübt wurde. */
export interface DayStart {
  /** Lerntag als YYYY-MM-DD. */
  day: string;
  stage: number;
  /** An diesem Tag zum ersten Mal geübt. */
  isNew: boolean;
}

export function getDayStart(prev: DayStart | undefined, day: string, stage: number, isNew: boolean): DayStart {
  return prev?.day === day ? prev : { day, stage, isNew };
}

/**
 * Eine Aufgabe steigt oder fällt höchstens eine Stufe pro Lerntag. Sonst wäre sie nach einer langen Übungsrunde
 * schon auf Stufe 5 und käme erst nach Wochen wieder. Liegt in allen drei Trainern als gleiche Kopie.
 */
export function getNextStage(stage: number, start: DayStart, isCorrect: boolean): number {
  return isCorrect
    ? Math.min(5, stage + 1, Math.max(stage, start.stage + 1))
    : Math.max(0, stage - 1, Math.min(stage, start.stage - 1));
}
