import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Student, Kelas, CardSettings, PrintStudent } from '../types';
import Swal from 'sweetalert2';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL !== undefined ? import.meta.env.VITE_API_BASE_URL : '/api/v1');
const ASSET_BASE_URL = (import.meta.env.VITE_ASSET_BASE_URL !== undefined ? import.meta.env.VITE_ASSET_BASE_URL : ''); // For images served by backend

// Helper to create a deep copy (still useful for local manipulations before sending to API)
const deepCopy = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

// Helper to convert "DD Month YYYY" (Indonesian) to "YYYY-MM-DD"
const convertIndonesianDateToISO = (dateString: string): string => {
  if (!dateString || !dateString.includes(' ')) return dateString;
  const parts = dateString.split(' ');
  if (parts.length !== 3) return dateString; 

  const day = parts[0].padStart(2, '0');
  const year = parts[2];
  let month = '';

  switch (parts[1].toLowerCase()) {
    case 'januari': month = '01'; break;
    case 'februari': month = '02'; break;
    case 'maret': month = '03'; break;
    case 'april': month = '04'; break;
    case 'mei': month = '05'; break;
    case 'juni': month = '06'; break;
    case 'juli': month = '07'; break;
    case 'agustus': month = '08'; break;
    case 'september': month = '09'; break;
    case 'oktober': month = '10'; break;
    case 'november': month = '11'; break;
    case 'desember': month = '12'; break;
    default: return dateString; 
  }
  return `${year}-${month}-${day}`;
};


interface UserProfile {
  id: number;
  username: string;
}

interface StudentSuggestion {
  nis: string;
  nama: string;
}

interface GlobalContextType {
  currentUser: UserProfile | null;
  isAuthenticated: boolean;
  login: (user: string, pass: string) => Promise<boolean>;
  logout: () => void;
  students: Student[];
  addStudent: (student: Omit<Student, 'id' | 'fotoUrl'>) => Promise<Student | null>;
  updateStudent: (student: Student) => Promise<Student | null>;
  deleteStudent: (id: string) => Promise<boolean>;
  searchStudentPublic: (query: string) => Promise<PrintStudent | null>;
  getStudentSuggestionsPublic: (query: string) => Promise<StudentSuggestion[] | null>;
  findStudentByNisInternal: (nis: string) => Student | undefined; // For admin pages, uses local state
  importStudents: (file: File) => Promise<any>; // Placeholder for actual implementation
  downloadImportTemplate: () => Promise<void>;

  classes: Kelas[];
  addClass: (kelas: Omit<Kelas, 'id'>) => Promise<Kelas | null>;
  updateClass: (kelas: Kelas) => Promise<Kelas | null>;
  deleteClass: (id: string) => Promise<boolean>;
  getClassNameById: (id: string) => string;

  cardSettings: CardSettings | null;
  updateCardSettings: (settings: CardSettings) => Promise<CardSettings | null>;
  uploadCardBackground: (side: 'front' | 'back', imageBase64: string) => Promise<string | null>;
  
  uploadStudentPhoto: (nis: string, photoBase64: string) => Promise<{ studentId: string, nis: string, fotoUrl: string } | null>;
  deleteStudentPhoto: (nis: string) => Promise<boolean>;
  getResolvedStudentPhotoUrl: (student: Student | PrintStudent) => string | undefined;

  isLoading: boolean;
  isInitialLoading: boolean;
  fetchInitialData: () => Promise<void>;
  getToken: () => string | null;
  exportBackupJSON: () => Promise<any>;
  restoreBackupJSON: (payload: any, mode?: 'replace' | 'merge') => Promise<any>;
}

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

const parseCardSettingsJSONFields = (settings: CardSettings | null): CardSettings | null => {
    if (!settings) return null;

    let newSettings = { ...settings }; // Create a shallow copy to modify

    const ensureParsed = (obj: any, key: string, isArray = false) => {
        if (obj && typeof obj[key] === 'string') {
            try {
                const parsed = JSON.parse(obj[key]);
                if (isArray) {
                    obj[key] = Array.isArray(parsed) ? parsed : [];
                } else if (typeof parsed === 'object' && parsed !== null) {
                    obj[key] = parsed;
                } else {
                    // Parsed to a non-object/array, which is unexpected for these config fields.
                    console.warn(`Parsed cardSettings.${key} was not an ${isArray ? 'array' : 'object'}, falling back. Original string: ${obj[key]}`);
                    obj[key] = isArray ? [] : {}; // Fallback to prevent 'in' operator error
                }
            } catch (e) {
                console.error(`Error parsing cardSettings.${key} from string:`, e, `Original string: ${obj[key]}`);
                obj[key] = isArray ? [] : {}; // Fallback if JSON string is malformed
            }
        } else if (obj && isArray && !Array.isArray(obj[key])) {
             // If it's not a string but also not an array (and should be), make it an empty array
            if (obj[key] !== undefined && obj[key] !== null) { // only if it has some non-array value
              console.warn(`cardSettings.${key} expected an array but received type ${typeof obj[key]}. Falling back to empty array.`);
            }
            obj[key] = [];
        } else if (obj && !isArray && (typeof obj[key] !== 'object' || obj[key] === null)) {
            // If it's not a string but also not an object (and should be), make it an empty object
            // This handles cases like `null` or other primitive types if API unexpectedly sends them.
             if (obj[key] !== undefined) { // only if it has some non-object value
                console.warn(`cardSettings.${key} expected an object but received type ${typeof obj[key]}. Falling back to empty object.`);
             }
            obj[key] = {};
        }
    };

    ensureParsed(newSettings, 'fields', true);
    ensureParsed(newSettings, 'labelConfig');
    ensureParsed(newSettings, 'dataConfig');
    ensureParsed(newSettings, 'colonConfig');
    
    // Ensure styles within configs are objects, if configs themselves are objects now
    const ensureStyleObject = (configObject: any) => {
        if (configObject && typeof configObject === 'object' && configObject !== null) {
            if (typeof configObject.style !== 'object' || configObject.style === null) {
                 console.warn(`Style property in config was not an object, defaulting. Config:`, configObject);
                configObject.style = { fontFamily: 'Arial', fontSize: 10, color: '#000000', fontWeight: 'normal' }; // Provide a default style
            }
        }
    };

    ensureStyleObject(newSettings.labelConfig);
    ensureStyleObject(newSettings.dataConfig);
    // colonConfig does not have its own style property according to types, it inherits from dataConfig.

    return newSettings;
};


export const GlobalProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('authToken'));
  
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Kelas[]>([]);
  const [cardSettings, setCardSettings] = useState<CardSettings | null>(null);
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);

  const apiFetch = useCallback(async (endpoint: string, options: RequestInit = {}, suppressGlobalLoader = false) => {
    if (!suppressGlobalLoader) {
      setIsLoading(true);
    }
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };
    if (token) {
      (headers as any)['Authorization'] = `Bearer ${token}`;
    }

    // For FormData, let the browser set the Content-Type
    if (options.body instanceof FormData) {
      delete (headers as any)['Content-Type'];
    }


    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
      if (response.status === 401 && endpoint !== '/auth/login') { 
        logout(); 
        throw new Error('Unauthorized');
      }
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: response.statusText }));
        console.error("API Error Data:", errorData);
        
        let errorMessage = errorData.message || `Error ${response.status}: ${response.statusText}`;

        if (errorMessage === 'secretOrPrivateKey must have a value') {
            Swal.fire({
                title: 'Masalah Konfigurasi Server',
                html: `<p class="mb-2">Terjadi kesalahan kritis pada sistem autentikasi server.</p>
                       <p class="text-sm text-left mb-1"><strong>Detail Teknis:</strong> <code>secretOrPrivateKey must have a value</code></p>
                       <p class="text-sm text-left">Ini biasanya berarti bahwa kunci rahasia (JWT_SECRET) untuk menandatangani token autentikasi tidak diatur dengan benar di server.</p>
                       <p class="text-sm text-left mt-3"><strong>Tindakan yang Diperlukan:</strong><br/>Hubungi administrator server atau tim teknis untuk memeriksa dan mengatur variabel lingkungan <code>JWT_SECRET</code> pada backend aplikasi.</p>`,
                icon: 'error',
                confirmButtonText: 'OK'
            });
        } else if (response.status === 207 && errorData.errors && errorData.errors.length > 0) { // Handle specific multi-status for import
             let errorHtml = `Berhasil impor ${errorData.importedCount} siswa.<br/>Namun, terdapat error pada ${errorData.errors.length} baris:<br/><ul class="text-left text-sm max-h-40 overflow-y-auto pl-5 list-disc">`;
             errorData.errors.slice(0, 10).forEach((err: {row: number, nis: string, message: string}) => { // Show max 10 errors in Swal
                 errorHtml += `<li>Baris ${err.row} (NIS: ${err.nis}): ${err.message}</li>`;
             });
             errorHtml += "</ul>";
             if (errorData.errors.length > 10) errorHtml += `<p class="text-sm mt-2">Dan ${errorData.errors.length - 10} error lainnya...</p>`;
             
             Swal.fire({
                 title: 'Hasil Impor (Sebagian Gagal)',
                 html: errorHtml,
                 icon: 'warning',
                 confirmButtonText: 'OK'
             });
        } else if (errorData.errors && typeof errorData.errors === 'object') { // Handle validation errors from backend
            const validationMessages = Object.entries(errorData.errors)
              .map(([field, msg]) => `<strong>${field.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</strong>: ${msg as string}`)
              .join('<br/>');
            Swal.fire('Error Validasi', `<p class="mb-2">${errorMessage}</p><div class="text-left text-sm">${validationMessages}</div>`, 'error');
        } else if (response.status !== 207) { // Don't show generic Swal for 207 or if JWT error handled
            Swal.fire('API Error', errorMessage, 'error');
        }
        
        throw new Error(errorMessage || `Error ${response.status}`);
      }
      if (response.status === 204 || response.headers.get("content-length") === "0" ) {
        return null; 
      }
      return await response.json();
    } catch (error: any) {
      console.error('API Fetch Error:', error.message);
      if (error.message !== 'Unauthorized' && !Swal.isVisible()) { 
         // Swal.fire('Network Error', `Could not connect to the server: ${error.message}`, 'error');
      }
      throw error; 
    } finally {
      if (!suppressGlobalLoader) {
        setIsLoading(false);
      }
    }
  }, [token]);


  const login = async (usernameInput: string, passwordInput: string): Promise<boolean> => {
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: usernameInput, password: passwordInput }),
      });
      if (data && data.token && data.user) {
        setToken(data.token);
        setCurrentUser(data.user);
        setIsAuthenticated(true);
        localStorage.setItem('authToken', data.token);
        localStorage.setItem('currentUser', JSON.stringify(data.user)); 
        return true;
      }
      return false;
    } catch (error) {
      return false;
    }
  };

  const logout = useCallback(() => {
    setToken(null);
    setCurrentUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    setStudents([]);
    setClasses([]);
    setCardSettings(null);
    Swal.fire({icon:'success', title:'Logout Berhasil', timer:1000, showConfirmButton:false, toast: true, position: 'top-end'});
  }, []); 


  useEffect(() => {
    const storedToken = localStorage.getItem('authToken');
    const storedUser = localStorage.getItem('currentUser');
    if (storedToken && storedUser) {
      try {
        const userProfile: UserProfile = JSON.parse(storedUser);
        setToken(storedToken);
        setCurrentUser(userProfile);
        setIsAuthenticated(true);
      } catch (e) {
        console.error("Error parsing stored user", e);
        logout(); 
      }
    } else {
      setIsInitialLoading(false); 
    }
  }, [logout]);


  const fetchInitialData = useCallback(async () => {
    if (!isAuthenticated && !token) { 
        setIsInitialLoading(false);
        try {
            let settingsData = await apiFetch('/card-settings');
            if (settingsData) {
                settingsData = parseCardSettingsJSONFields(settingsData);
                setCardSettings(settingsData);
            }
        } catch (error) {
            console.error('Failed to fetch public card settings:', error);
        }
        return;
    }
    setIsInitialLoading(true);
    try {
      const [studentsResponse, classesData, settingsDataFromApi] = await Promise.all([
        apiFetch('/students?limit=10000'), // Fetch all for admin simplicity
        apiFetch('/classes'),
        apiFetch('/card-settings')
      ]);
      if (studentsResponse && studentsResponse.students) setStudents(studentsResponse.students || []);
      if (classesData) setClasses(classesData || []);
      
      let processedSettings = settingsDataFromApi;
      if (processedSettings) {
        processedSettings = parseCardSettingsJSONFields(processedSettings);
        setCardSettings(processedSettings);
      }

    } catch (error) {
      console.error('Failed to fetch initial data:', error);
    } finally {
      setIsInitialLoading(false);
    }
  }, [apiFetch, isAuthenticated, token]);

  useEffect(() => {
    fetchInitialData();
  }, [isAuthenticated, fetchInitialData]);


  // Student Operations
  const addStudent = async (studentData: Omit<Student, 'id' | 'fotoUrl'>): Promise<Student | null> => {
    try {
      const newStudent = await apiFetch('/students', { method: 'POST', body: JSON.stringify(studentData) });
      if (newStudent) {
        setStudents(prev => [...prev, newStudent].sort((a,b)=>a.nama.localeCompare(b.nama)));
        return newStudent;
      }
      return null;
    } catch (error) { return null; }
  };

  const updateStudent = async (studentData: Student): Promise<Student | null> => {
    try {
      const updatedStudent = await apiFetch(`/students/${studentData.id}`, { method: 'PUT', body: JSON.stringify(studentData) });
      if (updatedStudent) {
        setStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s).sort((a,b)=>a.nama.localeCompare(b.nama)));
        return updatedStudent;
      }
      return null;
    } catch (error) { return null; }
  };

  const deleteStudent = async (id: string): Promise<boolean> => {
    try {
      await apiFetch(`/students/${id}`, { method: 'DELETE' });
      setStudents(prev => prev.filter(s => s.id !== id));
      return true;
    } catch (error) { return false; }
  };

  const searchStudentPublic = async (query: string): Promise<PrintStudent | null> => {
    try {
        const student = await apiFetch(`/students/public/search?q=${encodeURIComponent(query)}`);
        return student;
    } catch (error) {
        return null;
    }
  };
  
  const getStudentSuggestionsPublic = async (query: string): Promise<StudentSuggestion[] | null> => {
    if (query.length < 3) return [];
    try {
        const suggestions = await apiFetch(`/students/public/suggestions?q=${encodeURIComponent(query)}`, {}, true);
        return suggestions;
    } catch (error) {
        console.error("Failed to fetch student suggestions:", error);
        return null;
    }
  };

  const findStudentByNisInternal = (nis: string): Student | undefined => {
    return students.find(s => s.nis === nis);
  };

  const importStudents = async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('fileImportSiswa', file);
    try {
        const result = await apiFetch('/students/import', {
            method: 'POST',
            body: formData,
        });
        await fetchInitialData(); // Refresh student list (API might return updated list too)
        if (result && result.message && result.errors && result.errors.length === 0) { // All success
             Swal.fire('Import Berhasil', result.message, 'success');
        } else if (!result || (result && result.errors && result.errors.length > 0)) {
            // Error Swal is handled by apiFetch for 207 status
        }
        return result;
    } catch (error) {
        // Generic error if apiFetch itself throws before processing response (e.g. network)
        if (!Swal.isVisible()) {
            Swal.fire('Import Gagal', 'Terjadi kesalahan saat mengimpor data siswa.', 'error');
        }
        return null;
    }
  };

  const downloadImportTemplate = async (): Promise<void> => {
    setIsLoading(true);
    try {
        const response = await fetch(`${API_BASE_URL}/students/template`, {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ message: `Server error ${response.status}`}));
          throw new Error(errorData.message || 'Gagal mengunduh template');
        }
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "template_import_siswa.xlsx"; // Changed to .xlsx
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    } catch (error: any) {
        Swal.fire('Error', `Gagal mengunduh template: ${error.message}`, 'error');
    } finally {
        setIsLoading(false);
    }
  };


  // Class Operations
  const addClass = async (kelasData: Omit<Kelas, 'id'>): Promise<Kelas | null> => {
    try {
      const newClass = await apiFetch('/classes', { method: 'POST', body: JSON.stringify(kelasData) });
      if (newClass) {
        setClasses(prev => [...prev, newClass].sort((a,b)=>a.nama.localeCompare(b.nama)));
        return newClass;
      }
      return null;
    } catch (error) { return null; }
  };

  const updateClass = async (kelasData: Kelas): Promise<Kelas | null> => {
    try {
      const updatedClass = await apiFetch(`/classes/${kelasData.id}`, { method: 'PUT', body: JSON.stringify(kelasData) });
      if (updatedClass) {
        setClasses(prev => prev.map(k => k.id === updatedClass.id ? updatedClass : k).sort((a,b)=>a.nama.localeCompare(b.nama)));
        return updatedClass;
      }
      return null;
    } catch (error) { return null; }
  };

  const deleteClass = async (id: string): Promise<boolean> => {
    try {
      await apiFetch(`/classes/${id}`, { method: 'DELETE' });
      setClasses(prev => prev.filter(k => k.id !== id));
      setStudents(prev => prev.map(s => s.kelasId === id ? {...s, kelasId: ''} : s ));
      return true;
    } catch (error) { return false; }
  };

  const getClassNameById = useCallback((id: string) => {
    const foundClass = classes.find(c => c.id === id);
    return foundClass ? foundClass.nama : 'N/A';
  }, [classes]);

  // Card Settings Operations
  const updateCardSettings = async (settingsData: CardSettings): Promise<CardSettings | null> => {
    try {
      let updatedSettings = await apiFetch('/card-settings', { method: 'PUT', body: JSON.stringify(settingsData) });
      if (updatedSettings) {
        updatedSettings = parseCardSettingsJSONFields(updatedSettings);
        setCardSettings(updatedSettings);
        return updatedSettings;
      }
      return null;
    } catch (error) { return null; }
  };

  const uploadCardBackground = async (side: 'front' | 'back', imageBase64: string): Promise<string | null> => {
    try {
        const response = await apiFetch(`/card-settings/upload-background/${side}`, {
            method: 'POST',
            body: JSON.stringify({ imageBase64 })
        });
        if (response && response.imageUrl && response.settings) {
            let processedSettings = parseCardSettingsJSONFields(response.settings);
            setCardSettings(processedSettings); 
            return `${ASSET_BASE_URL}/${response.imageUrl.replace(/^\//, '')}`; 
        }
        return null;
    } catch (error) {
        return null;
    }
  };

  // Photo Operations
  const uploadStudentPhoto = async (nis: string, photoBase64: string): Promise<{ studentId: string, nis: string, fotoUrl: string } | null> => {
    try {
      const response = await apiFetch(`/photos/${nis}`, { method: 'POST', body: JSON.stringify({ photoBase64 }) });
       if (response && response.fotoUrl) {
        setStudents(prev => prev.map(s => s.nis === nis ? { ...s, fotoUrl: response.fotoUrl } : s));
        return response; 
      }
      return null;
    } catch (error) { return null; }
  };

  const deleteStudentPhoto = async (nis: string): Promise<boolean> => {
    try {
      await apiFetch(`/photos/${nis}`, { method: 'DELETE' });
      setStudents(prev => prev.map(s => s.nis === nis ? { ...s, fotoUrl: undefined } : s));
      return true;
    } catch (error) { return false; }
  };
  
  const getResolvedStudentPhotoUrl = useCallback((student: Student | PrintStudent): string | undefined => {
    if (!student) return undefined;
    if (student.fotoUrl) {
        return student.fotoUrl.startsWith('http') || student.fotoUrl.startsWith('data:') 
               ? student.fotoUrl 
               : `${ASSET_BASE_URL}/${student.fotoUrl.replace(/^\//, '')}`; 
    }
    if ((student as PrintStudent).actualFotoUrl) {
      return (student as PrintStudent).actualFotoUrl;
    }
    return undefined;
  }, []);

  const getToken = () => token;

  const exportBackupJSON = async (): Promise<any> => {
    try {
      const response = await apiFetch('/backup/export', { method: 'GET' });
      return response;
    } catch (error) {
      return null;
    }
  };

  const restoreBackupJSON = async (payload: any, mode: 'replace' | 'merge' = 'replace'): Promise<any> => {
    try {
      const response = await apiFetch('/backup/restore', {
        method: 'POST',
        body: JSON.stringify({ ...payload, mode })
      });
      await fetchInitialData();
      return response;
    } catch (error) {
      return null;
    }
  };

  return (
    <GlobalContext.Provider value={{ 
      currentUser, isAuthenticated, login, logout, 
      students, addStudent, updateStudent, deleteStudent, searchStudentPublic, getStudentSuggestionsPublic, findStudentByNisInternal, importStudents, downloadImportTemplate,
      classes, addClass, updateClass, deleteClass, getClassNameById,
      cardSettings, updateCardSettings, uploadCardBackground,
      uploadStudentPhoto, deleteStudentPhoto, getResolvedStudentPhotoUrl,
      isLoading, isInitialLoading, fetchInitialData, getToken,
      exportBackupJSON, restoreBackupJSON,
    }}>
      {children}
    </GlobalContext.Provider>
  );
};

export const useGlobal = () => {
  const context = useContext(GlobalContext);
  if (context === undefined) {
    throw new Error('useGlobal must be used within a GlobalProvider');
  }
  return context;
};