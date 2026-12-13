import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import Layout from "./components/Layout"
import { ReportProvider } from "./context/ReportProvider"
import PatientPage from "./pages/PatientPage"
import ResultPage from "./pages/ResultPage"
import ReviewPage from "./pages/ReviewPage"
import UploadPage from "./pages/UploadPage"

export default function App() {
  return (
    <BrowserRouter>
      <ReportProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<UploadPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route path="/patient" element={<PatientPage />} />
            <Route path="/result" element={<ResultPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </ReportProvider>
    </BrowserRouter>
  )
}
