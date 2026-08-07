
import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useGlobal } from './contexts/GlobalContext';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import AdminDashboardPage from './pages/admin/DashboardPage';
import AdminManageClassesPage from './pages/admin/ClassesPage';
import AdminManageStudentsPage from './pages/admin/StudentsPage';
import AdminUploadPhotosPage from './pages/admin/PhotosPage';
import AdminAiPhotoGeneratorPage from './pages/admin/AiPhotoGeneratorPage'; // Import new page
import AdminCardSettingsPage from './pages/admin/CardSettingsEditorPage';
import AdminBackupRestorePage from './pages/admin/BackupRestorePage';
import AdminPrintSelectionPage from './pages/admin/PrintSelectionPage';
import AdminPrintLabelsPage from './pages/admin/PrintLabelsPage'; 
import PublicStudentCardLookupPage from './pages/public/StudentCardLookupPage';
import PrintPage from './pages/PrintPage';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react'; 

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isInitialLoading } = useGlobal();
  const location = useLocation();

  if (isInitialLoading && !isAuthenticated) { 
    return (
      <div className="flex justify-center items-center h-screen bg-slate-100">
        <Loader2 className="h-12 w-12 animate-spin text-sky-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
};

const AdminLayout: React.FC<{ children: React.ReactNode; sidebarPinned: boolean; }> = ({ children, sidebarPinned }) => {
  return (
    <motion.div
      id="admin-layout-root-container" 
      className="flex min-h-screen bg-slate-100"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <motion.main
        key="admin-main-content"
        id="admin-layout-main-content-area" 
        initial={false} 
        animate={{ marginLeft: sidebarPinned ? '260px' : '80px' }}
        transition={{ duration: 0.3, type: "spring", stiffness: 300, damping: 30 }}
        className="flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6 lg:p-8"
      >
        {children}
      </motion.main>
    </motion.div>
  );
};


const App: React.FC = () => {
  const { isAuthenticated, isInitialLoading, fetchInitialData } = useGlobal();
  const location = useLocation();
  const [isSidebarPinned, setIsSidebarPinned] = useState(() => {
    const savedState = localStorage.getItem('sidebarPinned');
    if (savedState) {
      try {
        return JSON.parse(savedState);
      } catch (e) { console.error("Failed to parse sidebarPinned from localStorage", e); }
    }
    return false; 
  });

  useEffect(() => {
    localStorage.setItem('sidebarPinned', JSON.stringify(isSidebarPinned));
  }, [isSidebarPinned]);

  const toggleSidebarPin = () => setIsSidebarPinned(!isSidebarPinned);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const showSidebar = isAuthenticated && isAdminRoute;
  
  useEffect(() => {
    if (isAuthenticated || location.pathname === '/cetak-kartu' || location.pathname === '/print-preview') { 
      fetchInitialData();
    }
  }, [isAuthenticated, fetchInitialData, location.pathname]);


  const pageVariants = {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20 },
  };
  const pageTransition = {
    type: "tween" as const,
    ease: "easeInOut" as const, 
    duration: 0.3
  };

  if (isInitialLoading && !location.pathname.startsWith('/login') && !location.pathname.startsWith('/cetak-kartu') && !location.pathname.startsWith('/print-preview')) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-slate-100">
        <div className="dot-wave-loader-container mb-4">
          <div className="dot-wave"></div>
          <div className="dot-wave"></div>
          <div className="dot-wave"></div>
        </div>
        <p className="text-xl text-gray-700">Memuat data...</p>
      </div>
    );
  }


  return (
    <>
      {showSidebar && <Sidebar isPinned={isSidebarPinned} togglePin={toggleSidebarPin} />}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              isAuthenticated ? (
                <Navigate to="/admin/dashboard" replace />
              ) : (
                <Navigate to="/cetak-kartu" replace />
              )
            }
          />

          <Route path="/login" element={
            <motion.div initial="initial" animate="animate" exit="exit" variants={pageVariants} transition={pageTransition}>
              <LoginPage />
            </motion.div>
          } />
          <Route path="/cetak-kartu" element={
            <motion.div initial="initial" animate="animate" exit="exit" variants={pageVariants} transition={pageTransition}>
              <PublicStudentCardLookupPage />
            </motion.div>
          } />
          
          <Route path="/print-preview" element={<PrintPage />} /> 
          
          <Route path="/admin/*" element={
            <ProtectedRoute>
              <AdminLayout sidebarPinned={isSidebarPinned}>
                <Routes>
                  <Route path="dashboard" element={<AdminDashboardPage />} />
                  <Route path="master/kelas" element={<AdminManageClassesPage />} />
                  <Route path="master/siswa" element={<AdminManageStudentsPage />} />
                  <Route path="master/foto" element={<AdminUploadPhotosPage />} />
                  <Route path="master/ai-foto" element={<AdminAiPhotoGeneratorPage />} /> 
                  <Route path="pengaturan" element={<AdminCardSettingsPage />} />
                  <Route path="backup-restore" element={<AdminBackupRestorePage />} />
                  <Route path="cetak" element={<AdminPrintSelectionPage />} />
                  <Route path="cetak-label" element={<AdminPrintLabelsPage />} /> 
                  <Route path="*" element={<Navigate to="dashboard" replace />} />
                </Routes>
              </AdminLayout>
            </ProtectedRoute>
          } />
        </Routes>
      </AnimatePresence>
    </>
  );
};

export default App;
