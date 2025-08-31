// src/app/dashboard/e-file/page.js
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, doc, deleteDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { PlusIcon, DeleteIcon } from '@/components/Icons';

export default function EFilePage() {
    const { userData } = useAuth();
    const [files, setFiles] = useState([]); // Daftar file dari Firestore
    const [selectedFile, setSelectedFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);

    // Fetch files from Firestore in real-time
    useEffect(() => {
        const q = query(collection(db, "files"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const filesData = [];
            querySnapshot.forEach((doc) => {
                filesData.push({ id: doc.id, ...doc.data() });
            });
            setFiles(filesData);
        });

        return () => unsubscribe();
    }, []);

    const handleFileChange = (e) => {
        setSelectedFile(e.target.files[0]);
    };

    const handleUpload = async () => {
        if (!selectedFile) return;
        setIsUploading(true);
        const storage = getStorage();
        // Buat nama file yang unik untuk menghindari penimpaan
        const fileName = `${new Date().getTime()}_${selectedFile.name}`;
        const storageRef = ref(storage, `efiles/${fileName}`);

        try {
            // 1. Upload file ke Firebase Storage
            await uploadBytes(storageRef, selectedFile);

            // 2. Dapatkan URL download
            const downloadURL = await getDownloadURL(storageRef);

            // 3. Simpan metadata file ke Firestore
            await addDoc(collection(db, "files"), {
                name: selectedFile.name,
                url: downloadURL,
                storagePath: storageRef.fullPath, // Simpan path untuk penghapusan
                createdAt: serverTimestamp(),
                uploaderUid: userData.id,
            });

            setSelectedFile(null);
            // Reset input file (cara umum)
            document.querySelector('input[type="file"]').value = '';
            alert('File berhasil diunggah!');
        } catch (error) {
            console.error("Error uploading file: ", error);
            alert('Gagal mengunggah file.');
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (fileId, storagePath) => {
        if (!window.confirm('Apakah Anda yakin ingin menghapus file ini? Aksi ini tidak dapat dibatalkan.')) {
            return;
        }

        try {
            // 1. Hapus file dari Firebase Storage
            const storage = getStorage();
            const fileRef = ref(storage, storagePath);
            await deleteObject(fileRef);

            // 2. Hapus dokumen dari Firestore
            await deleteDoc(doc(db, "files", fileId));

            alert('File berhasil dihapus.');
        } catch (error) {
            console.error("Error deleting file: ", error);
            alert('Gagal menghapus file.');
        }
    };

    if (!userData) {
        return <div className="p-8 dark:text-white">Memuat...</div>;
    }

    return (
        <div className="dark:text-white">
            <h1 className="text-3xl font-bold">E-File / Arsip Digital</h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
                Kelola dan arsipkan dokumen digital penting di sini.
            </p>

            {/* Form Upload */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md mb-8">
                <h2 className="text-xl font-semibold mb-4">Unggah Dokumen Baru</h2>
                <div className="flex items-center space-x-4">
                    <input
                        type="file"
                        onChange={handleFileChange}
                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                    <button
                        onClick={handleUpload}
                        disabled={!selectedFile || isUploading}
                        className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                    >
                        <PlusIcon className="mr-2" />
                        {isUploading ? 'Mengunggah...' : 'Unggah'}
                    </button>
                </div>
            </div>

            {/* Daftar File */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h2 className="text-xl font-semibold mb-4">Arsip Dokumen</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-6 py-3">Nama File</th>
                                <th scope="col" className="px-6 py-3">Tanggal Unggah</th>
                                <th scope="col" className="px-6 py-3">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {files.map((file) => (
                                <tr key={file.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700">
                                    <th scope="row" className="px-6 py-4 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                                        {file.name}
                                    </th>
                                    <td className="px-6 py-4">
                                        {file.createdAt?.toDate().toLocaleDateString('id-ID')}
                                    </td>
                                    <td className="px-6 py-4 flex items-center space-x-2">
                                        <a href={file.url} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 dark:text-blue-500 hover:underline">Unduh</a>
                                        <button onClick={() => handleDelete(file.id, file.storagePath)} className="text-red-600 dark:text-red-500">
                                            <DeleteIcon />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                 {files.length === 0 && (
                    <p className="text-center text-gray-500 dark:text-gray-400 mt-4">
                        Belum ada dokumen yang diarsipkan.
                    </p>
                )}
            </div>
        </div>
    );
}
