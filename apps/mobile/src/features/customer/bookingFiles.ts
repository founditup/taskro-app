// Durable browser storage for booking files; blob URLs alone do not survive reloads.
export async function bookingFile(id: string, file?: File): Promise<File | undefined> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('customer-booking-files', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('files');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error('Unable to save recording on this browser. Allow local storage and try again.'));
    });
    try {
        return await new Promise<File | undefined>((resolve, reject) => {
            const tx = db.transaction('files', file ? 'readwrite' : 'readonly');
            const request = file ? tx.objectStore('files').put(file, id) : tx.objectStore('files').get(id);
            tx.oncomplete = () => resolve(file ?? request.result as File | undefined);
            tx.onerror = tx.onabort = () => reject(new Error('Unable to save or restore your recording. Check browser storage space.'));
        });
    } finally { db.close(); }
}
export async function deleteBookingFile(id: string) {
    const request = indexedDB.open('customer-booking-files', 1);
    request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('files')) { db.close(); return; }
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(id);
        tx.oncomplete = tx.onabort = () => db.close();
    };
}
