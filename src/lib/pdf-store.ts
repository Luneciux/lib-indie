/** PDFs guardados só neste aparelho, no banco do navegador (IndexedDB). Nada vai para o servidor. */
export type StoredPdf = { bookId: string; file: Blob; name: string; page: number; pages: number; openedAt: number };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("estante", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("pdfs", { keyPath: "bookId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("pdfs", mode);
      const request = work(transaction.objectStore("pdfs"));
      // Só vale quando a transação termina: o aparelho pode ficar sem espaço no fim.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const getPdf = (bookId: string) => run<StoredPdf | undefined>("readonly", (s) => s.get(bookId));
export const listPdfs = () => run<StoredPdf[]>("readonly", (s) => s.getAll());
export const deletePdf = (bookId: string) => run("readwrite", (s) => s.delete(bookId));

export async function savePdf(bookId: string, file: File) {
  // Pede ao navegador para não apagar o arquivo quando faltar espaço.
  await navigator.storage?.persist?.().catch(() => false);
  await run("readwrite", (s) => s.put({ bookId, file, name: file.name, page: 1, pages: 0, openedAt: Date.now() }));
}

export async function saveProgress(bookId: string, page: number, pages: number) {
  const pdf = await getPdf(bookId);
  if (pdf) await run("readwrite", (s) => s.put({ ...pdf, page, pages, openedAt: Date.now() }));
}
