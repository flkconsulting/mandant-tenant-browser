/** Warteschlange: eingereihte Aufgaben laufen nacheinander, nie gleichzeitig. Ein Fehler geht an den Aufrufer und hält die Kette nicht an. */
export function nacheinander(): <T>(aufgabe: () => Promise<T>) => Promise<T> {
  let ende: Promise<unknown> = Promise.resolve();
  return <T>(aufgabe: () => Promise<T>): Promise<T> => {
    const lauf = ende.then(aufgabe);
    ende = lauf.catch(() => undefined);
    return lauf;
  };
}
